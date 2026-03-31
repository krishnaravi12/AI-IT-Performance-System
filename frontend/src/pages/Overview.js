import SummaryCards from "../components/SummaryCards";
import Gauge from "../components/Gauge";
import { useEffect, useState } from "react";
import { getLiveData, downloadReport } from "../api";

function ActionIcon({ kind, size = 16 }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.8",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };

  if (kind === "live") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="3" />
        <path d="M2 12a10 10 0 0 1 20 0" />
        <path d="M5 12a7 7 0 0 1 14 0" />
      </svg>
    );
  }

  if (kind === "history") {
    return (
      <svg {...common}>
        <path d="M3 12a9 9 0 1 0 3-6.7" />
        <path d="M3 4v4h4" />
        <path d="M12 7v5l3 2" />
      </svg>
    );
  }

  if (kind === "refresh") {
    return (
      <svg {...common}>
        <path d="M21 12a9 9 0 0 1-15.5 6.4" />
        <path d="M3 12A9 9 0 0 1 18.5 5.6" />
        <path d="M21 3v5h-5" />
        <path d="M3 21v-5h5" />
      </svg>
    );
  }

  if (kind === "download") {
    return (
      <svg {...common}>
        <path d="M12 3v11" />
        <path d="m8 10 4 4 4-4" />
        <path d="M4 20h16" />
      </svg>
    );
  }

  if (kind === "warning") {
    return (
      <svg {...common}>
        <path d="M12 3 2.5 20h19L12 3Z" />
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
      </svg>
    );
  }

  return null;
}

function Overview({ data, setData, range: timeRange }) {
  const displayStatus = data?.smoothed_status || data?.status;
  const displayForecast = data?.smoothed_forecast_risk || data?.forecast_risk;
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchData = async (r) => {
    try {
      setRefreshing(true);
      const res = await getLiveData(r);
      setError(null);
      setData(res.data);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      console.error("Error fetching live data:", err);
      setError(err.message || "API call failed");
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (data) setLastUpdated(new Date().toLocaleTimeString());
  }, [data]);

  const handleDownload = async () => {
    try {
      const res = await downloadReport(timeRange);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "system_report.pdf");
      document.body.appendChild(link);
      link.click();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRefresh = () => fetchData(timeRange);

  const getStatusColor = () => {
    if (!data) return "#000";
    if (displayForecast === "DEGRADED" || displayStatus === "DEGRADED") {
      return "red";
    }
    if (displayForecast === "WARNING") return "orange";
    return "green";
  };

  if (!data || Object.keys(data).length === 0) {
    return (
      <div style={{ padding: "24px" }}>
        <p style={{ color: "#fbbf24", fontSize: "16px" }}>
          Collecting live data... (takes ~15 seconds initial)
        </p>
        {error && (
          <p
            style={{
              color: "#ef4444",
              fontSize: "14px",
              marginTop: "12px",
              background: "rgba(239,68,68,0.1)",
              padding: "12px",
              borderRadius: "8px",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
              <ActionIcon kind="warning" />
              API Error: {error}
            </span>
            <br />
            <span style={{ opacity: 0.7 }}>
              Check that backend is running on localhost:8000
            </span>
          </p>
        )}
      </div>
    );
  }

  return (
    <div style={{ padding: "0 24px", maxWidth: "1200px", margin: "0 auto" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "16px",
          margin: "24px 0",
          justifyContent: "space-between",
          flexWrap: "wrap",
        }}
      >
        <div>
          <h2 style={{ fontSize: "28px", color: "#0f172a", margin: "0 0 4px 0" }}>
            System Overview
          </h2>
          <span style={{ color: "#475569", fontSize: "14px" }}>
            {lastUpdated ? `Last updated: ${lastUpdated}` : "Fetching data..."}
          </span>
          <p style={{ color: "#64748b", margin: "4px 0 0 0", fontSize: "13px" }}>
            Mode:{" "}
            <b
              style={{
                color: timeRange === "live" ? "#22d3ee" : "#10b981",
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <ActionIcon kind={timeRange === "live" ? "live" : "history"} />
              {timeRange === "live" ? "Real-time Monitoring" : "Historical Analysis"}
            </b>
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          {timeRange !== "live" && (
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              style={{
                padding: "10px 16px",
                backgroundColor: refreshing ? "#374151" : "#059669",
                color: "#fff",
                border: "none",
                borderRadius: "6px",
                cursor: refreshing ? "not-allowed" : "pointer",
                transition: "background-color 0.2s",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                <ActionIcon kind="refresh" />
                {refreshing ? "Refreshing..." : "Refresh Now"}
              </span>
            </button>
          )}

          <button
            onClick={handleDownload}
            style={{
              padding: "10px 16px",
              backgroundColor: "#2563eb",
              color: "#fff",
              border: "none",
              borderRadius: "6px",
              cursor: "pointer",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
              <ActionIcon kind="download" />
              Download PDF Report
            </span>
          </button>
        </div>
      </div>

      <div
        className="card"
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          background: "rgba(23, 51, 101, 0.96)",
          color: "#eff6ff",
        }}
      >
        <h3
          style={{
            width: "100%",
            marginBottom: "24px",
            paddingBottom: "16px",
            borderBottom: "1px solid rgba(255,255,255,0.2)",
          }}
        >
          Overall Health
        </h3>
        <Gauge value={data.health_score} />
      </div>

      <SummaryCards data={data} />

      <div className="card" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        <h3
          style={{
            margin: "0",
            paddingBottom: "16px",
            borderBottom: "1px solid rgba(255,255,255,0.2)",
          }}
        >
          System Summary
        </h3>

        <p
          style={{
            fontSize: "16px",
            lineHeight: "1.6",
            color: "#eff6ff",
            margin: "0",
            background: "rgba(23, 51, 101, 0.96)",
            padding: "16px",
            borderRadius: "8px",
            borderLeft: `4px solid ${getStatusColor()}`,
          }}
        >
          System is currently <b style={{ color: getStatusColor(), fontWeight: 700 }}>{displayStatus}</b> with a
          health score of <b style={{ color: getStatusColor(), fontWeight: 700 }}>{data.health_score}</b>. Forecast
          indicates{" "}
          <b
            style={{
              fontWeight: 700,
              color:
                displayForecast === "DEGRADED"
                  ? "#ef4444"
                  : displayForecast === "WARNING"
                    ? "#f59e0b"
                    : "#10b981",
            }}
          >
            {displayForecast}
          </b>{" "}
          risk.
        </p>
      </div>
    </div>
  );
}

export default Overview;
