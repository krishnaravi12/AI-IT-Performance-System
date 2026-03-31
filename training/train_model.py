import os

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import MinMaxScaler


FEATURE_COLUMNS = [
    "cpu_utilization",
    "memory_usage",
    "disk_io",
    "network_io",
]
STATUS_NORMAL = "NORMAL"
STATUS_WARNING = "WARNING"
STATUS_DEGRADED = "DEGRADED"

MODEL_DIR = os.path.join("..", "models")


def load_dataset() -> pd.DataFrame:
    df = pd.read_csv("../data/dataset.csv")

    print("Dataset loaded successfully!")
    print(df.head())
    print(df.info())

    if "timestamp" in df.columns:
        df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce")
        if df["timestamp"].isnull().sum() > 0:
            print("Missing timestamps found. Applying forward fill.")
            df["timestamp"] = df["timestamp"].ffill()
    else:
        print("No timestamp column found. Generating synthetic timestamp.")
        df["timestamp"] = pd.date_range(start="2024-01-01", periods=len(df), freq="D")

    required_columns = [
        "cpu_utilization",
        "memory_usage",
        "disk_io",
        "network_latency",
    ]
    missing_columns = [column for column in required_columns if column not in df.columns]
    if missing_columns:
        raise ValueError(f"Dataset missing required columns: {missing_columns}")

    df = df.sort_values("timestamp").reset_index(drop=True)

    base_columns = [
        "cpu_utilization",
        "memory_usage",
        "disk_io",
        "network_latency",
    ]
    df = df[["timestamp"] + base_columns]
    df = df[
        [
            "timestamp",
            "cpu_utilization",
            "memory_usage",
            "disk_io",
            "network_latency",
        ]
    ]
    df.rename(columns={"network_latency": "network_io"}, inplace=True)

    print("Selected columns:")
    print(df.head())
    print("\nMissing value count per column:")
    print(df.isnull().sum())

    df[FEATURE_COLUMNS] = df[FEATURE_COLUMNS].fillna(df[FEATURE_COLUMNS].median())

    print("\nAfter filling missing values:")
    print(df.isnull().sum())

    return df


def smooth_metrics(df: pd.DataFrame, window: int = 10) -> pd.DataFrame:
    for column in FEATURE_COLUMNS:
        df[column] = df[column].rolling(window).mean().bfill()
    return df


def summarize_trend(df: pd.DataFrame, column: str) -> tuple[float, str, str]:
    time_index = np.arange(len(df))
    slope, _ = np.polyfit(time_index, df[column], 1)

    if slope > 0.05:
        return float(slope), "Increasing", "High"
    if slope > 0.01:
        return float(slope), "Increasing", "Moderate"
    return float(slope), "Stable", "Low"


def summarize_weekly_pattern(df: pd.DataFrame, column: str) -> pd.Series:
    day_order = [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
    ]
    df["day_of_week"] = pd.Categorical(
        df["timestamp"].dt.day_name(),
        categories=day_order,
        ordered=True,
    )
    return df.groupby("day_of_week", observed=True)[column].mean()


def summarize_drift(df: pd.DataFrame, column: str) -> tuple[float, float, float, bool]:
    split_index = int(len(df) * 0.5)
    early_data = df.iloc[:split_index]
    recent_data = df.iloc[split_index:]

    early_mean = early_data[column].mean()
    recent_mean = recent_data[column].mean()
    drift_value = recent_mean - early_mean

    return (
        float(early_mean),
        float(recent_mean),
        float(drift_value),
        bool(abs(drift_value) > 5),
    )


def compute_health_score(df: pd.DataFrame) -> pd.DataFrame:
    cpu_h = (100 - df["cpu_utilization"]).clip(lower=0)
    mem_h = (100 - df["memory_usage"]).clip(lower=0)
    disk_scaled = (df["disk_io"] / 10000 * 100).clip(upper=100)
    net_scaled = (df["network_io"] / 10000 * 100).clip(upper=100)
    disk_h = (100 - disk_scaled).clip(lower=0)
    net_h = (100 - net_scaled).clip(lower=0)

    df["health_score"] = (
        cpu_h * 0.30 +
        mem_h * 0.40 +
        disk_h * 0.10 +
        net_h * 0.20
    )

    def health_status(score: float) -> str:
        if score >= 75:
            return STATUS_NORMAL
        if score >= 50:
            return STATUS_WARNING
        return STATUS_DEGRADED

    df["health_status"] = df["health_score"].apply(health_status)
    return df


def forecast_risk(health_series: pd.Series) -> str:
    if len(health_series) < 10:
        return STATUS_NORMAL

    X = np.arange(len(health_series)).reshape(-1, 1)
    y = health_series.values

    model = LinearRegression()
    model.fit(X, y)

    future_X = np.arange(len(health_series), len(health_series) + 10).reshape(-1, 1)
    future_pred = model.predict(future_X)
    min_future = float(min(future_pred))

    if min_future < 50:
        return STATUS_DEGRADED
    if min_future < 75:
        return STATUS_WARNING
    return STATUS_NORMAL


df = load_dataset()
df = compute_health_score(df)

X = df[FEATURE_COLUMNS].copy()
y = df["health_status"]

print("Features shape:", X.shape)
print("Target shape:", y.shape)

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, shuffle=False
)

print("Training set size:", X_train.shape)
print("Testing set size:", X_test.shape)

scaler = MinMaxScaler()
X_train_scaled = scaler.fit_transform(X_train)
X_test_scaled = scaler.transform(X_test)

print("\n--- TREND INSIGHTS ---")
for column, label in [
    ("cpu_utilization", "CPU"),
    ("memory_usage", "Memory"),
    ("disk_io", "Disk I/O"),
    ("network_io", "Network I/O"),
]:
    slope, trend, severity = summarize_trend(df, column)
    print(f"{label} Trend Slope: {slope:.4f}")
    print(f"{label} Trend: {trend}")
    print(f"{label} Severity: {severity}")

print("\n--- WEEKLY PATTERNS ---")
for column, label in [
    ("cpu_utilization", "CPU"),
    ("memory_usage", "Memory"),
    ("disk_io", "Disk"),
    ("network_io", "Network"),
]:
    weekly_pattern = summarize_weekly_pattern(df, column)
    print(f"{label} Weekly Pattern:")
    print(weekly_pattern)
    print(f"{label} Seasonal Pattern Detected:", bool(weekly_pattern.max() - weekly_pattern.min() > 10))

print("\n--- DRIFT DETECTION ---")
for column, label in [
    ("cpu_utilization", "CPU"),
    ("memory_usage", "Memory"),
    ("disk_io", "Disk"),
    ("network_io", "Network"),
]:
    early_mean, recent_mean, drift_value, drift_detected = summarize_drift(df, column)
    print(f"{label} Early Mean:", early_mean)
    print(f"{label} Recent Mean:", recent_mean)
    print(f"{label} Drift Value:", drift_value)
    print(f"{label} Drift Detected:", drift_detected)

# Match backend preprocessing: window=3, min_periods=1 avoids NaNs on small batches.
anomaly_features = df[FEATURE_COLUMNS].rolling(window=3, min_periods=1).mean()
anomaly_features_scaled = scaler.transform(anomaly_features)

# Slightly relax anomaly density so the model is less brittle on normal variance.
iso_forest = IsolationForest(
    n_estimators=200,
    contamination=0.05,
    random_state=42,
)
iso_forest.fit(anomaly_features_scaled)

# Use the model's built-in anomaly decision so detection is consistent.
scores        = iso_forest.decision_function(anomaly_features_scaled)
anomaly_preds = iso_forest.predict(anomaly_features_scaled)
anomaly_mask  = anomaly_preds == -1

df["anomaly_label"] = np.where(anomaly_mask, -1, 1)
anomalies    = df[df["anomaly_label"] == -1]
anomaly_count = len(anomalies)

# ✅ Debug prints
print(f"\n[TRAIN DEBUG] Model offset (threshold): {iso_forest.offset_:.4f}")
print("[ANOMALY DEBUG] Sample raw data:")
print(df[FEATURE_COLUMNS].head())
print("[ANOMALY DEBUG] Sample scaled data:")
print(np.round(anomaly_features_scaled[:5], 3))
print(f"[ANOMALY DEBUG] Final anomalies: {int(np.sum(anomaly_mask))}")
print("\nTotal anomalies detected:", anomaly_count)
print(f"Anomaly %: {(anomaly_count / len(df)) * 100:.2f}%")

corr_features = df[FEATURE_COLUMNS]
correlation_matrix = corr_features.corr()
print("\nCorrelation Matrix:")
print(correlation_matrix)

print(df[["timestamp", "health_score", "health_status"]].head())

overall_health_score = float(df["health_score"].mean())
print("Overall System Health Score:", overall_health_score)

if overall_health_score >= 75:
    overall_status = STATUS_NORMAL
elif overall_health_score >= 50:
    overall_status = STATUS_WARNING
else:
    overall_status = STATUS_DEGRADED

print("Overall System Health Status:", overall_status)

clf = LogisticRegression(
    max_iter=1000,
    class_weight="balanced",
)
clf.fit(X_train_scaled, y_train)
y_pred = clf.predict(X_test_scaled)

print("Accuracy:", accuracy_score(y_test, y_pred))
print("\nConfusion Matrix:")
print(confusion_matrix(y_test, y_pred))
print("\nClassification Report:")
print(classification_report(y_test, y_pred))

latest_data = X.iloc[[-1]]
latest_data_scaled = scaler.transform(latest_data)
current_prediction = clf.predict(latest_data_scaled)[0]
class_probabilities = clf.predict_proba(latest_data_scaled)[0]
confidence = class_probabilities.max()
latest_health = float(df["health_score"].iloc[-1])
system_status = current_prediction

print("Predicted System Status:", system_status)
print("Confidence:", round(confidence * 100, 2), "%")
print("Class probabilities:", dict(zip(clf.classes_, np.round(class_probabilities * 100, 2))))

health_forecast = forecast_risk(df["health_score"])
print("Health Forecast:", health_forecast)

predicted_class_index = list(clf.classes_).index(current_prediction)
coefficients = clf.coef_[predicted_class_index]
importance = np.abs(coefficients)
importance = importance / importance.sum()

for name, val in zip(FEATURE_COLUMNS, importance):
    print(name, "contribution:", round(val * 100, 2), "%")

latest_values = df.iloc[-1]

print("Latest System Metrics:")
print(latest_values[FEATURE_COLUMNS + ["health_score"]])

top_features = sorted(
    zip(FEATURE_COLUMNS, importance),
    key=lambda item: item[1],
    reverse=True,
)

print("\nXAI Explanation:")
for feature, value in top_features[:2]:
    metric_value = latest_values[feature]
    print(
        f"{feature} is an important feature in the model "
        f"({round(value * 100, 2)}% influence). "
        f"Current value: {round(metric_value, 2)}."
    )

print("\nRecommendations:")
for feature, _ in top_features[:2]:
    if feature == "cpu_utilization":
        print("- Optimize CPU-intensive workloads or scale compute resources.")
    elif feature == "memory_usage":
        print("- Check for memory leaks and increase memory allocation if needed.")
    elif feature == "disk_io":
        print("- Optimize disk operations and consider faster storage.")
    elif feature == "network_io":
        print("- Investigate network throughput bottlenecks and improve bandwidth.")

print("\n================ FINAL SYSTEM ANALYSIS ================")
print("Anomalies detected:", anomaly_count)
print("Health Score:", round(latest_health, 2))
print("Predicted Status:", system_status)
print("Confidence:", round(confidence * 100, 2), "%")
print("Health Forecast:", health_forecast)

print("\nTop Contributing Metrics:")
for feature, _ in top_features[:2]:
    print("-", feature)

os.makedirs(MODEL_DIR, exist_ok=True)
joblib.dump(clf, os.path.join(MODEL_DIR, "degradation_model.pkl"))
joblib.dump(scaler, os.path.join(MODEL_DIR, "scaler.pkl"))
joblib.dump(iso_forest, os.path.join(MODEL_DIR, "anomaly_model.pkl"))
joblib.dump(FEATURE_COLUMNS, os.path.join(MODEL_DIR, "features.pkl"))

print("Models saved successfully in models folder.")
