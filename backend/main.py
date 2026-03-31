from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import pandas as pd
import numpy as np
import joblib
from sklearn.preprocessing import MinMaxScaler
from sklearn.linear_model import LinearRegression
from fastapi.responses import FileResponse
from fpdf import FPDF
import tempfile
import os
import psutil
import time
import threading
import collections
from io import StringIO
import requests
import math

PROMETHEUS_URL = "http://localhost:9090/api/v1/query_range"

app = FastAPI()

# ---------------- CORS ----------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------- LOAD MODELS ----------------
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "..", "models")

model         = joblib.load(os.path.join(MODEL_PATH, "degradation_model.pkl"))
scaler        = joblib.load(os.path.join(MODEL_PATH, "scaler.pkl"))
anomaly_model = joblib.load(os.path.join(MODEL_PATH, "anomaly_model.pkl"))
FEATURE_COLUMNS = joblib.load(os.path.join(MODEL_PATH, "features.pkl"))

STATUS_NORMAL   = "NORMAL"
STATUS_WARNING  = "WARNING"
STATUS_DEGRADED = "DEGRADED"

FORECAST_NORMAL   = "NORMAL"
FORECAST_WARNING  = "WARNING"
FORECAST_DEGRADED = "DEGRADED"

_STATUS_RANK = {
    STATUS_NORMAL: 0,
    STATUS_WARNING: 1,
    STATUS_DEGRADED: 2,
}

# ----------- GLOBAL TELEMETRY HISTORY -----------
TELEMETRY_HISTORY = collections.deque(maxlen=3600)
TELEMETRY_LOCK    = threading.Lock()

# Hysteresis state — prevents rapid flipping between states.
_smooth_health          = None
_status_candidate       = None
_status_candidate_count = 0
_current_status         = STATUS_NORMAL
_forecast_candidate       = None
_forecast_candidate_count = 0
_current_forecast         = FORECAST_NORMAL

REQUIRED_CONFIRMATIONS = 5
EMA_ALPHA              = 0.2


def health_to_status(score):
    if score >= 75:
        return STATUS_NORMAL
    if score >= 50:
        return STATUS_WARNING
    return STATUS_DEGRADED


def choose_worse_status(a, b):
    """Return the higher-severity status between two values."""
    return a if _STATUS_RANK.get(a, -1) >= _STATUS_RANK.get(b, -1) else b


def _background_collector():
    """Runs in a daemon thread — collects one sample per second forever."""
    psutil.cpu_percent(interval=None)

    prev_disk_bytes = None
    prev_net_bytes  = None
    prev_time = time.monotonic()

    while True:
        try:
            now     = time.monotonic()
            elapsed = now - prev_time
            prev_time = now

            # --- Disk IO: KB/s ---
            disk_counters = psutil.disk_io_counters()
            current_disk_bytes = (
                (disk_counters.read_bytes + disk_counters.write_bytes) if disk_counters else 0.0
            )
            if prev_disk_bytes is not None and elapsed > 0:
                disk_rate_kbs = max(0.0, (current_disk_bytes - prev_disk_bytes) / elapsed / 1000.0)
            else:
                disk_rate_kbs = 0.0
            prev_disk_bytes = current_disk_bytes

            # --- Network IO: KB/s (sent + recv) ---
            net_counters     = psutil.net_io_counters()
            current_net_bytes = (net_counters.bytes_sent + net_counters.bytes_recv) if net_counters else 0.0
            if prev_net_bytes is not None and elapsed > 0:
                network_io_kbs = max(0.0, (current_net_bytes - prev_net_bytes) / elapsed / 1000.0)
            else:
                network_io_kbs = 0.0
            prev_net_bytes = current_net_bytes

            sample = {
                "timestamp":       pd.Timestamp.utcnow().isoformat(),
                "cpu_utilization": psutil.cpu_percent(interval=None),
                "memory_usage":    psutil.virtual_memory().percent,
                "disk_io":         round(disk_rate_kbs, 2),
                "network_io":      round(network_io_kbs, 2),
            }

            with TELEMETRY_LOCK:
                TELEMETRY_HISTORY.append(sample)
        except Exception:
            pass
        time.sleep(1)


_collector_thread = threading.Thread(target=_background_collector, daemon=True)
_collector_thread.start()


def choose_prometheus_step(duration_seconds):
    if duration_seconds <= 3600:
        return "15s"
    if duration_seconds <= 86400:
        return "1m"
    if duration_seconds <= 172800:
        return "5m"
    if duration_seconds <= 604800:
        return "15m"
    return "1h"


def fetch_prometheus_series(metric, duration_seconds=3600, step=None):
    """Fetch Prometheus points as timestamp/value pairs."""
    if step is None:
        step = choose_prometheus_step(duration_seconds)
    params = {
        "query": metric,
        "start": time.time() - duration_seconds,
        "end":   time.time(),
        "step":  step
    }
    try:
        response = requests.get(PROMETHEUS_URL, params=params)
        data     = response.json()
        values   = []
        for r in data["data"]["result"]:
            for v in r["values"]:
                values.append((pd.to_datetime(float(v[0]), unit="s", utc=True), float(v[1])))
        return values
    except Exception:
        return []


def get_history_df(duration="1h", min_samples=10):
    """Return a DataFrame of telemetry for the requested duration."""

    if duration == "live":
        waited = 0
        while waited < 15:
            with TELEMETRY_LOCK:
                snapshot = list(TELEMETRY_HISTORY)
            if len(snapshot) >= min_samples:
                return pd.DataFrame(snapshot[-50:])
            time.sleep(1)
            waited += 1
        with TELEMETRY_LOCK:
            snapshot = list(TELEMETRY_HISTORY)
        if not snapshot:
            raise HTTPException(status_code=503, detail="No telemetry data yet. Please wait a moment.")
        return pd.DataFrame(snapshot[-50:])

    duration_map = {
        "1h": 3600,
        "1d": 86400,
        "2d": 172800,
        "7d": 604800,
        "30d": 2592000,
    }
    duration_seconds = duration_map.get(duration, 3600)

    cpu_series = fetch_prometheus_series('100 - (avg(rate(windows_cpu_time_total{mode="idle"}[1m])) * 100)', duration_seconds)
    memory_series = fetch_prometheus_series('100 - ((windows_memory_available_bytes / windows_memory_physical_total_bytes) * 100)', duration_seconds)
    disk_series = fetch_prometheus_series('sum(rate(windows_logical_disk_read_bytes_total[1m]) + rate(windows_logical_disk_write_bytes_total[1m])) / 1000', duration_seconds)
    network_series = fetch_prometheus_series('rate(windows_net_bytes_total[1m]) / 1000', duration_seconds)

    cpu = [value for _, value in cpu_series]
    memory = [value for _, value in memory_series]
    disk = [value for _, value in disk_series]
    network = [value for _, value in network_series]

    min_len = min(len(cpu), len(memory), len(disk), len(network))

    if min_len >= min_samples:
        timestamps = [ts.isoformat() for ts, _ in cpu_series[-min_len:]]
        return pd.DataFrame({
            "timestamp":       timestamps,
            "cpu_utilization": cpu[-min_len:],
            "memory_usage":    memory[-min_len:],
            "disk_io":         disk[-min_len:],
            "network_io":      network[-min_len:],
        })

    # Fall back to psutil buffer
    waited = 0
    while waited < 15:
        with TELEMETRY_LOCK:
            snapshot = list(TELEMETRY_HISTORY)
        if len(snapshot) >= min_samples:
            return pd.DataFrame(snapshot)
        time.sleep(1)
        waited += 1
    with TELEMETRY_LOCK:
        snapshot = list(TELEMETRY_HISTORY)
    if not snapshot:
        raise HTTPException(status_code=503, detail="No telemetry data available yet. Please wait a moment.")
    return pd.DataFrame(snapshot)


# ---------------- TREND FUNCTION ----------------
def trend_analysis(df, column):
    window = 7
    df[f"{column}_ma"]  = df[column].rolling(window).mean().bfill()
    df[f"{column}_ema"] = df[column].ewm(span=window, adjust=False).mean()
    time_index = np.arange(len(df))
    slope, _   = np.polyfit(time_index, df[column], 1)

    if slope > 0.05:
        trend, severity = "Increasing", "High"
    elif slope > 0.01:
        trend, severity = "Increasing", "Moderate"
    else:
        trend, severity = "Stable", "Low"

    return float(slope), trend, severity


# ---------------- WEEKLY PATTERN ----------------
def weekly_pattern(df, column):
    df = df.copy()
    if "timestamp" in df.columns:
        timestamps = pd.to_datetime(df["timestamp"], errors="coerce")
        timestamps = timestamps.ffill().bfill()
        df["day_of_week"] = timestamps.dt.day_name()
    else:
        df["day_of_week"] = pd.date_range(end=pd.Timestamp.now(), periods=len(df), freq="min").day_name()
    weekly = df.groupby("day_of_week")[column].mean()
    order  = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    weekly = weekly.reindex(order).fillna(0)
    return {k: float(v) if np.isfinite(v) else 0.0 for k, v in weekly.to_dict().items()}


# ---------------- DRIFT ----------------
def drift_detection(df, column):
    split       = len(df) // 2
    early_mean  = df[column].iloc[:split].mean()
    recent_mean = df[column].iloc[split:].mean()
    drift_value = recent_mean - early_mean
    drift       = abs(drift_value) > 5
    return {
        "early_mean":     float(early_mean),
        "recent_mean":    float(recent_mean),
        "drift_value":    float(drift_value),
        "drift_detected": bool(drift)
    }


# ---------------- HEALTH SCORE ----------------
def compute_health(df, log_latest=True):
    disk_col    = df["disk_io"].clip(upper=10000) / 10000 * 100
    network_col = df["network_io"].clip(upper=10000) / 10000 * 100

    row_cpu_h  = (100 - df["cpu_utilization"]).clip(lower=0)
    row_mem_h  = (100 - df["memory_usage"]).clip(lower=0)
    row_disk_h = (100 - disk_col).clip(lower=0)
    row_net_h  = (100 - network_col).clip(lower=0)

    df["health_score"] = (
        row_cpu_h  * 0.30 +
        row_mem_h  * 0.40 +
        row_disk_h * 0.10 +
        row_net_h  * 0.20
    )

    scaled_df = pd.DataFrame({
        "cpu_utilization": df["cpu_utilization"] / 100,
        "memory_usage":    df["memory_usage"]    / 100,
        "disk_io":         disk_col              / 100,
        "network_io":      network_col           / 100,
    })

    if log_latest and len(df) > 0:
        latest_row = df.iloc[-1]
        print(
            "  Final Health:      "
            f"{latest_row['health_score']:.2f}  "
            f"(cpu={latest_row['cpu_utilization']:.1f}, "
            f"mem={latest_row['memory_usage']:.1f}, "
            f"disk={latest_row['disk_io']:.1f}, "
            f"net={latest_row['network_io']:.1f})"
        )

    return df["health_score"], scaled_df


def classify_forecast_risk(health_series):
    if len(health_series) == 0:
        return FORECAST_NORMAL

    min_future = float(np.min(health_series))
    if min_future < 50:
        return FORECAST_DEGRADED
    elif min_future < 75:
        return FORECAST_WARNING
    return FORECAST_NORMAL


def forecast_feature_trajectory(df, steps=10):
    """Forecast each feature independently with linear regression."""
    if len(df) < 10:
        future_df = df[FEATURE_COLUMNS].tail(1).copy()
        future_df = pd.concat([future_df] * steps, ignore_index=True)
        future_health, _ = compute_health(future_df.copy(), log_latest=False)
        return future_df, future_health

    X = np.arange(len(df)).reshape(-1, 1)
    future_X = np.arange(len(df), len(df) + steps).reshape(-1, 1)

    future_values = {}
    for col in FEATURE_COLUMNS:
        lr = LinearRegression()
        lr.fit(X, df[col].values)
        preds = lr.predict(future_X)
        future_values[col] = np.clip(preds, 0, None)

    future_df = pd.DataFrame(future_values)
    future_health, _ = compute_health(future_df.copy(), log_latest=False)
    return future_df, future_health


def sanitize_for_json(value):
    if isinstance(value, dict):
        return {k: sanitize_for_json(v) for k, v in value.items()}
    if isinstance(value, list):
        return [sanitize_for_json(v) for v in value]
    if isinstance(value, tuple):
        return [sanitize_for_json(v) for v in value]
    if isinstance(value, (np.floating, float)):
        return float(value) if math.isfinite(float(value)) else 0.0
    if isinstance(value, (np.integer, int)):
        return int(value)
    if isinstance(value, (np.bool_, bool)):
        return bool(value)
    return value


# ================= CORE PROCESSING =================

def process_telemetry(file_obj):
    df = pd.read_csv(file_obj)

    # Backward compatibility with older dataset schema.
    if "network_io" not in df.columns and "network_latency" in df.columns:
        df = df.rename(columns={"network_latency": "network_io"})

    # Guarantee a timestamp column so downstream code always gets a Series.
    if "timestamp" not in df.columns:
        df["timestamp"] = pd.date_range(
            end=pd.Timestamp.now(),
            periods=len(df),
            freq="min"
        ).astype(str)

    missing = [c for c in FEATURE_COLUMNS if c not in df.columns]
    if missing:
        raise HTTPException(status_code=400, detail=f"Missing columns: {missing}")

    timestamps = pd.to_datetime(df["timestamp"], errors="coerce")
    timestamps = timestamps.ffill().bfill()

    df = df[FEATURE_COLUMNS].copy()
    df = df.replace([np.inf, -np.inf], np.nan)
    df[FEATURE_COLUMNS] = df[FEATURE_COLUMNS].interpolate(method="linear")
    df[FEATURE_COLUMNS] = df[FEATURE_COLUMNS].fillna(df[FEATURE_COLUMNS].median())
    df["timestamp"] = timestamps.reset_index(drop=True)

    # ---------------- TREND ANALYSIS ----------------
    trend_results = {}
    for col in FEATURE_COLUMNS:
        slope, trend, severity = trend_analysis(df, col)
        trend_results[col] = {"slope": float(slope), "trend": trend, "severity": severity}

    # ---------------- WEEKLY PATTERN ----------------
    weekly_results = {}
    for col in FEATURE_COLUMNS:
        weekly_results[col] = weekly_pattern(df, col)

    # ---------------- DRIFT ----------------
    drift_results = {}
    for col in FEATURE_COLUMNS:
        drift_results[col] = drift_detection(df, col)

    # ---------------- ANOMALY DETECTION ----------------
    # rolling(3, min_periods=1) matches training preprocessing exactly.
    X_anomaly_raw = df[FEATURE_COLUMNS].rolling(window=3, min_periods=1).mean().values

    # Safety clamp — prevents extreme outliers from destabilising the scaler
    X_anomaly_raw = np.clip(X_anomaly_raw, 0, 10000)

    # Scale with the SAME scaler fitted at training time
    # ---------------- HYBRID ANOMALY DETECTION ----------------
    X = df[FEATURE_COLUMNS].values

    # STEP 1: Isolation Forest prediction
    X_anomaly = scaler.transform(
        df[FEATURE_COLUMNS].rolling(window=3, min_periods=1).mean()
    )
    X_anomaly = np.nan_to_num(X_anomaly)

    print(f"  [ANOMALY DEBUG] Rows: {len(df)} | Scaled min: {X_anomaly.min():.4f} | max: {X_anomaly.max():.4f}")

    preds = anomaly_model.predict(X_anomaly)
    raw_anomaly_count = np.sum(preds == -1)
    raw_anomaly_rate = raw_anomaly_count / len(preds)

    print(f"  [ANOMALY] Model raw predictions: {raw_anomaly_count} anomalies ({raw_anomaly_rate:.2%})")

    # STEP 2: Spike detection
    diff = np.abs(np.diff(X, axis=0, prepend=X[0:1]))
    percent_change = diff / (np.maximum(X, 50)) * 100
    abs_change = np.max(diff, axis=1)

    spike_threshold = 80
    spike_mask = np.max(percent_change, axis=1) > spike_threshold

    # Ignore tiny values that create noisy percentage changes.
    spike_mask = spike_mask & (np.max(X, axis=1) > 10)

    print(f"  [SPIKE] Threshold: {spike_threshold}% | Spikes: {np.sum(spike_mask)}")

    # STEP 3: FINAL DECISION (HYBRID)
    model_mask = preds == -1
    anomaly_mask = model_mask & spike_mask & (abs_change > 20)

    # Avoid continuous runs of anomaly points; keep the first spike in a cluster.
    for i in range(1, len(anomaly_mask)):
        if anomaly_mask[i] and anomaly_mask[i - 1]:
            anomaly_mask[i] = False

    # Remove last-point noise that tends to create end-of-series clusters.
    if len(anomaly_mask) > 5 and np.sum(anomaly_mask[-5:]) > 3:
        anomaly_mask[-5:] = False

    # Limit anomalies to avoid flooding the UI.
    max_allowed = int(0.05 * len(anomaly_mask))
    if np.sum(anomaly_mask) > max_allowed:
        anomaly_indices_temp = np.where(anomaly_mask)[0]
        anomaly_mask[:] = False
        anomaly_mask[anomaly_indices_temp[-max_allowed:]] = True

    anomaly_count = int(np.sum(anomaly_mask))
    total_rows = len(df)
    anomaly_rate = round((anomaly_count / total_rows) * 100, 2) if total_rows > 0 else 0.0
    anomaly_rate = min(anomaly_rate, 100.0)

    print(f"  [ANOMALY] Final detected: {anomaly_count} / {total_rows} ({anomaly_rate}%)")

    if anomaly_rate < 5:
        anomaly_status = "LOW"
    elif anomaly_rate < 15:
        anomaly_status = "MODERATE"
    else:
        anomaly_status = "HIGH"

    anomaly_indices = np.where(anomaly_mask)[0].tolist()
    print(f"  [ANOMALY] status={anomaly_status} | rate={anomaly_rate}%")

    metric_label_map = {
        "cpu_utilization": "CPU",
        "memory_usage": "Memory",
        "disk_io": "Disk",
        "network_io": "Network",
    }
    risk_scores = {}
    risk_counts = {}
    for idx, feature in enumerate(FEATURE_COLUMNS):
        feature_mask = anomaly_mask & (percent_change[:, idx] > spike_threshold)
        feature_count = int(np.sum(feature_mask))
        feature_values = X[:, idx]
        if feature_count > 0:
            vals = feature_values[feature_mask]
            max_val = np.max(vals)
            if max_val == 0:
                normalized_values = vals
            else:
                normalized_values = vals / max_val
            feature_severity = float(np.mean(normalized_values))
        else:
            feature_severity = 0.0
        metric_name = metric_label_map[feature]

        risk_counts[metric_name] = feature_count
        risk_scores[metric_name] = round(
            feature_count * 0.7 + feature_severity * 100 * 0.3,
            2
        )

    # ---------------- HEALTH SCORE ----------------
    df["health_score"], scaled_df = compute_health(df)
    latest_health = float(df["health_score"].iloc[-1])
    health_series = df["health_score"]
    forecast_df, future_health_series = forecast_feature_trajectory(df)
    forecast = classify_forecast_risk(future_health_series.values)
    worst_future_idx = int(np.argmin(future_health_series.values))
    forecast_point = forecast_df.iloc[[worst_future_idx]][FEATURE_COLUMNS]
    forecast_health = float(future_health_series.iloc[worst_future_idx])

    # ---------------- CLASSIFICATION ----------------
    latest   = df.iloc[[-1]][FEATURE_COLUMNS]
    X_scaled = scaler.transform(latest)
    pred = model.predict(X_scaled)[0]
    class_probabilities = model.predict_proba(X_scaled)[0]
    conf = float(np.max(class_probabilities))
    model_prediction = str(pred)
    health_based_status = health_to_status(latest_health)
    # Keep model prediction, but never report a "better" status than health score implies.
    status = choose_worse_status(model_prediction, health_based_status)
    class_probabilities_map = {
        str(label): round(float(prob * 100), 2)
        for label, prob in zip(model.classes_, class_probabilities)
    }

    # ---------------- FORECAST-ALIGNED XAI USING MODEL ----------------
    forecast_prediction = str(model.predict(scaler.transform(forecast_point))[0])
    forecast_class_index = list(model.classes_).index(forecast_prediction)
    coefficients = model.coef_[forecast_class_index]
    importance = np.abs(coefficients)
    forecast_scaled = scaler.transform(forecast_point)[0]
    normalized_values = np.abs(forecast_scaled)
    dynamic_importance = importance * normalized_values
    dynamic_importance = dynamic_importance / (np.sum(dynamic_importance) + 1e-6)

    contributions = {
        FEATURE_COLUMNS[i]: float(dynamic_importance[i])
        for i in range(len(FEATURE_COLUMNS))
    }
    top_metrics   = sorted(contributions, key=contributions.get, reverse=True)[:2]
    top_metric_names = [metric_label_map[m] for m in top_metrics]
    sorted_scores = sorted(risk_scores.items(), key=lambda item: item[1], reverse=True)
    top_risk_score = sorted_scores[0][0] if sorted_scores else "N/A"
    top_risk_score_value = float(sorted_scores[0][1]) if sorted_scores else 0.0
    print("Top Risks:", top_metrics)
    print(
        "  Forecast XAI point: "
        f"health={forecast_health:.2f}, "
        f"cpu={float(forecast_point['cpu_utilization'].iloc[0]):.2f}, "
        f"mem={float(forecast_point['memory_usage'].iloc[0]):.2f}, "
        f"disk={float(forecast_point['disk_io'].iloc[0]):.2f}, "
        f"net={float(forecast_point['network_io'].iloc[0]):.2f}"
    )

    # ---------------- RECOMMENDATIONS ----------------
    recommendations = []
    for feature in top_metrics:
        if feature == "cpu_utilization":
            recommendations.append("CPU usage is high. Optimize CPU intensive workloads or scale compute resources.")
        elif feature == "memory_usage":
            recommendations.append("Memory usage is high. Check memory leaks or increase RAM allocation.")
        elif feature == "disk_io":
            recommendations.append("Disk I/O is heavy. Optimize storage operations or upgrade disk speed.")
        elif feature == "network_io":
            recommendations.append("Network I/O is heavy. Investigate throughput bottlenecks or increase bandwidth.")

    # ---------------- CORRELATION ----------------
    correlation_matrix = df[FEATURE_COLUMNS].corr().replace([np.inf, -np.inf], 0).fillna(0).to_dict()

    # ---------------- TIME SERIES ----------------
    window = 7
    for col in FEATURE_COLUMNS:
        df[f"{col}_ma"]  = df[col].rolling(window).mean().bfill()
        df[f"{col}_ema"] = df[col].ewm(span=window).mean()

    time_series = df[
        ["timestamp"] +
        FEATURE_COLUMNS +
        [f"{c}_ma"  for c in FEATURE_COLUMNS] +
        [f"{c}_ema" for c in FEATURE_COLUMNS]
    ].to_dict(orient="list")
    time_series["timestamp"] = [
        pd.to_datetime(ts).isoformat() if pd.notnull(ts) else None for ts in time_series["timestamp"]
    ]
    for key in time_series:
        if key == "timestamp":
            continue
        time_series[key] = [float(x) if np.isfinite(x) else 0 for x in time_series[key]]

    df = df.replace([np.inf, -np.inf], 0).fillna(0)

    result = {
        "trend_analysis":     trend_results,
        "weekly_pattern":     weekly_results,
        "drift_detection":    drift_results,
        "anomalies_detected": anomaly_count,
        "anomaly_count":      anomaly_count,
        "anomaly_rate":       anomaly_rate,
        "anomaly_status":     anomaly_status,
        "top_risk":           ", ".join(top_metric_names) if top_metric_names else "N/A",
        "top_risks":          top_metrics,
        "top_risk_score":     top_risk_score,
        "top_risk_score_value": top_risk_score_value,
        "risk_scores":        risk_scores,
        "risk_counts":        risk_counts,
        "health_score":       round(latest_health, 2),
        "status":             status,
        "health_based_status": health_based_status,
        "model_prediction":   model_prediction,
        "class_probabilities": class_probabilities_map,
        "confidence":         round(float(conf * 100), 2),
        "forecast_risk":      forecast,
        "forecast_health":    round(forecast_health, 2),
        "xai_contributions":  contributions,
        "top_metrics":        top_metric_names,
        "recommendations":    recommendations,
        "time_series":        time_series,
        "correlation_matrix": correlation_matrix,
        "anomaly_indices":    anomaly_indices,
        "anomaly_flags":      [bool(x) for x in anomaly_mask.tolist()],
        "health_series":      [float(x) if np.isfinite(x) else 0 for x in health_series.tolist()]
    }
    return sanitize_for_json(result)


# ================= ROUTES =================

@app.post("/analyze")
async def analyze(file: UploadFile = File(...)):
    return sanitize_for_json(process_telemetry(file.file))


def build_pdf_report(data):
    pdf = FPDF()
    pdf.add_page()

    # Title
    pdf.set_font("Arial", 'B', 20)
    pdf.set_text_color(30, 41, 59)
    pdf.cell(0, 15, "AI/IT Performance & Health Report", ln=True, align='C')
    pdf.ln(10)

    # 1. Executive Summary
    pdf.set_font("Arial", 'B', 14)
    pdf.set_fill_color(241, 245, 249)
    pdf.cell(0, 10, "  1. Executive Summary", ln=True, fill=True)
    pdf.ln(4)

    pdf.set_font("Arial", '', 12)
    pdf.set_text_color(71, 85, 105)
    pdf.cell(50, 8, "System Status:", ln=False)
    if data['status'] == STATUS_DEGRADED:
        pdf.set_text_color(239, 68, 68)
    else:
        pdf.set_text_color(16, 185, 129)
    pdf.cell(0, 8, f"{data['status']}", ln=True)

    pdf.set_text_color(71, 85, 105)
    pdf.cell(50, 8, "Health Score:", ln=False)
    pdf.set_text_color(0, 0, 0)
    pdf.cell(0, 8, f"{data['health_score']}/100", ln=True)

    pdf.set_text_color(71, 85, 105)
    pdf.cell(50, 8, "Forecast Risk:", ln=False)
    if data['forecast_risk'] == FORECAST_DEGRADED:
        pdf.set_text_color(239, 68, 68)
    elif data['forecast_risk'] == FORECAST_WARNING:
        pdf.set_text_color(245, 158, 11)
    else:
        pdf.set_text_color(16, 185, 129)
    pdf.cell(0, 8, f"{data['forecast_risk']}", ln=True)

    pdf.set_text_color(71, 85, 105)
    pdf.cell(50, 8, "Anomaly Rate:", ln=False)
    if data.get('anomaly_status') == 'HIGH':
        pdf.set_text_color(239, 68, 68)
    elif data.get('anomaly_status') == 'MODERATE':
        pdf.set_text_color(245, 158, 11)
    else:
        pdf.set_text_color(16, 185, 129)
    pdf.cell(0, 8, f"{data.get('anomaly_rate', 0)}%  [{data.get('anomaly_status', 'LOW')}]", ln=True)
    pdf.ln(10)

    # 2. Key Drivers
    pdf.set_font("Arial", 'B', 14)
    pdf.set_text_color(30, 41, 59)
    pdf.cell(0, 10, "  2. Key Drivers of Degradation (XAI)", ln=True, fill=True)
    pdf.ln(4)
    pdf.set_font("Arial", '', 12)
    pdf.set_text_color(71, 85, 105)
    drivers = " and ".join([m.replace('_', ' ').title() for m in data['top_metrics']])
    pdf.multi_cell(0, 8, f"The AI model predicted degradation primarily due to {drivers}.")
    pdf.ln(8)

    # 3. Recommendations
    pdf.set_font("Arial", 'B', 14)
    pdf.set_text_color(30, 41, 59)
    pdf.cell(0, 10, "  3. Actionable Recommendations", ln=True, fill=True)
    pdf.ln(4)
    pdf.set_font("Arial", '', 12)
    for i, rec in enumerate(data['recommendations']):
        if isinstance(rec, dict):
            pdf.set_text_color(139, 92, 246)
            pdf.set_font("Arial", 'B', 12)
            pdf.cell(0, 8, f"{i + 1}. {rec['metric']}:", ln=True)
            pdf.set_text_color(239, 68, 68)
            pdf.set_font("Arial", 'I', 11)
            pdf.multi_cell(0, 6, f"Issue: {rec['issue']}")
            pdf.set_text_color(71, 85, 105)
            pdf.set_font("Arial", '', 11)
            pdf.multi_cell(0, 6, f"Action: {rec['action']}")
            pdf.ln(4)
        else:
            pdf.set_text_color(71, 85, 105)
            pdf.multi_cell(0, 8, f"{i + 1}. {rec}")
    pdf.ln(8)

    # 4. Detailed Resource Analytics
    pdf.set_font("Arial", 'B', 14)
    pdf.set_fill_color(241, 245, 249)
    pdf.set_text_color(30, 41, 59)
    pdf.cell(0, 10, "  4. Detailed Resource Analytics", ln=True, fill=True)
    pdf.ln(4)

    metrics_map = {
        "cpu_utilization": "CPU Utilization",
        "memory_usage":    "Memory Usage",
        "disk_io":         "Disk I/O",
        "network_io":      "Network I/O"
    }

    pdf.set_font("Arial", '', 11)
    for col, name in metrics_map.items():
        pdf.set_text_color(15, 23, 42)
        pdf.set_font("Arial", 'B', 12)
        pdf.cell(0, 8, f"{name}", ln=True)

        trend_info = data['trend_analysis'][col]
        pdf.set_font("Arial", '', 11)

        pdf.set_text_color(71, 85, 105)
        pdf.cell(40, 6, "Trend:", ln=False)
        pdf.set_text_color(0, 0, 0)
        pdf.cell(0, 6, f"{trend_info['trend']} (Slope: {trend_info['slope']:.4f})", ln=True)

        pdf.set_text_color(71, 85, 105)
        pdf.cell(40, 6, "Severity:", ln=False)
        if trend_info['severity'] == "High":
            pdf.set_text_color(239, 68, 68)
        elif trend_info['severity'] == "Moderate":
            pdf.set_text_color(245, 158, 11)
        else:
            pdf.set_text_color(16, 185, 129)
        pdf.cell(0, 6, f"{trend_info['severity']}", ln=True)

        pdf.set_text_color(71, 85, 105)
        pdf.cell(40, 6, "Data Drift:", ln=False)
        drift_info = data['drift_detection'][col]
        if drift_info['drift_detected']:
            pdf.set_text_color(239, 68, 68)
            pdf.cell(0, 6, f"Detected (Score: {drift_info['drift_value']:.2f})", ln=True)
        else:
            pdf.set_text_color(16, 185, 129)
            pdf.cell(0, 6, "Stable (Not detected)", ln=True)
        pdf.ln(4)

    pdf.ln(6)

    # Save PDF
    temp_file = tempfile.NamedTemporaryFile(delete=False, suffix=".pdf")
    pdf.output(temp_file.name)

    return FileResponse(
        temp_file.name,
        media_type="application/pdf",
        filename="system_report.pdf",
        background=None
    )


@app.post("/report")
async def generate_report(file: UploadFile = File(...)):
    data = process_telemetry(file.file)
    return build_pdf_report(data)


# ----------- LIVE API -----------

@app.get("/live")
def live_analysis(range: str = "1h"):
    """Non-blocking live analysis. Applies EMA + hysteresis."""
    global _smooth_health
    global _status_candidate, _status_candidate_count, _current_status
    global _forecast_candidate, _forecast_candidate_count, _current_forecast

    df = get_history_df(duration=range, min_samples=10)

    print("\n" + "="*55)
    print(f"  [DEBUG] /live?range={range}")
    print(f"  CPU:     {df['cpu_utilization'].mean():.2f} %")
    print(f"  Memory:  {df['memory_usage'].mean():.2f} %")
    print(f"  Disk:    {df['disk_io'].mean():.2f} KB/s")
    print(f"  Network: {df['network_io'].mean():.2f} KB/s")
    print(f"  Rows in window: {len(df)}")
    print("="*55)

    buffer = StringIO()
    df.to_csv(buffer, index=False)
    buffer.seek(0)

    result = process_telemetry(buffer)

    # ---- EMA on health_score ----
    raw_health = result["health_score"]
    if _smooth_health is None:
        _smooth_health = raw_health
    else:
        _smooth_health = EMA_ALPHA * raw_health + (1 - EMA_ALPHA) * _smooth_health
    result["health_score"] = round(_smooth_health, 2)

    # ---- Hysteresis on status ----
    raw_status = result["status"]
    if raw_status == _current_status:
        _status_candidate       = None
        _status_candidate_count = 0
    else:
        if raw_status == _status_candidate:
            _status_candidate_count += 1
        else:
            _status_candidate       = raw_status
            _status_candidate_count = 1
        if _status_candidate_count >= REQUIRED_CONFIRMATIONS:
            _current_status         = _status_candidate
            _status_candidate       = None
            _status_candidate_count = 0
    result["status"] = _current_status
    result["raw_status"] = raw_status
    result["smoothed_status"] = _current_status

    # ---- Hysteresis on forecast_risk ----
    raw_forecast = result["forecast_risk"]
    if raw_forecast == _current_forecast:
        _forecast_candidate       = None
        _forecast_candidate_count = 0
    else:
        if raw_forecast == _forecast_candidate:
            _forecast_candidate_count += 1
        else:
            _forecast_candidate       = raw_forecast
            _forecast_candidate_count = 1
        if _forecast_candidate_count >= REQUIRED_CONFIRMATIONS:
            _current_forecast         = _forecast_candidate
            _forecast_candidate       = None
            _forecast_candidate_count = 0
    result["raw_forecast_risk"] = raw_forecast
    result["smoothed_forecast_risk"] = _current_forecast
    result["forecast_risk"] = _current_forecast

    return sanitize_for_json(result)


@app.get("/report")
def generate_report_live(range: str = "1h"):
    """Generate a PDF report from the current live history."""
    df = get_history_df(duration=range, min_samples=10)
    buffer = StringIO()
    df.to_csv(buffer, index=False)
    buffer.seek(0)
    data = process_telemetry(buffer)
    return build_pdf_report(data)
