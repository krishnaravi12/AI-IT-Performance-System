function SummaryCards({ data }) {
  const displayStatus = data.smoothed_status || data.status;
  const displayForecast = data.smoothed_forecast_risk || data.forecast_risk;
  const formatMetric = (metric) => {
    if (!metric) return "N/A";
    return metric
      .replace(/_/g, " ")
      .replace(/\b\w/g, (char) => char.toUpperCase());
  };

  const getStatusColor = (status) => {
    if (status === "WARNING") return "#f59e0b";
    if (status === "DEGRADED") return "#ef4444";
    return "#10b981";
  };

  const getRiskColor = (risk) => {
    if (risk === "DEGRADED") return "#ef4444";
    if (risk === "WARNING") return "#f59e0b";
    return "#10b981";
  };

  const anomalyCount = data.anomaly_count ?? data.anomalies_detected ?? 0;
  const anomalyRate = data.anomaly_rate ?? 0;
  const topImpactedMetric = Array.isArray(data.top_metrics) && data.top_metrics.length > 0
    ? data.top_metrics.map(formatMetric).join(", ")
    : formatMetric(data.top_risk_score || data.top_risk);
  const baseCardStyle = {
    margin: "0",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    padding: "24px 18px",
    minHeight: "132px",
    borderRadius: "16px",
    boxShadow: "0 12px 24px -18px rgba(15, 23, 42, 0.32)",
    border: "1px solid rgba(148, 163, 184, 0.28)",
  };
  const labelStyle = {
    color: "#334155",
    fontSize: "12px",
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "1px",
    marginBottom: "12px",
    textAlign: "center",
  };
  const valueStyle = {
    color: "#0f172a",
    fontSize: "26px",
    fontWeight: 700,
    lineHeight: 1.1,
    textAlign: "center",
  };
  const noteStyle = {
    color: "#475569",
    fontSize: "12px",
    marginTop: "8px",
    textAlign: "center",
  };
  const cardThemes = {
    status: {
      background: "linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)",
      borderColor: "rgba(59, 130, 246, 0.35)",
    },
    confidence: {
      background: "linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%)",
      borderColor: "rgba(34, 197, 94, 0.3)",
    },
    forecast: {
      background: "linear-gradient(135deg, #cffafe 0%, #bae6fd 100%)",
      borderColor: "rgba(14, 165, 233, 0.32)",
    },
    anomalies: {
      background: "linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)",
      borderColor: "rgba(245, 158, 11, 0.35)",
    },
    impact: {
      background: "linear-gradient(135deg, #ede9fe 0%, #ddd6fe 100%)",
      borderColor: "rgba(139, 92, 246, 0.32)",
    },
  };
  const badgeStyle = (color, bg, border) => ({
    fontSize: "18px",
    fontWeight: 700,
    color,
    background: bg,
    padding: "8px 14px",
    borderRadius: "14px",
    border: `1px solid ${border}`,
  });

  return (
    <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', margin: '0 0 24px 0' }}>

      <div className="card" style={{ ...baseCardStyle, ...cardThemes.status }}>
        <span style={labelStyle}>System Status</span>
        <span style={badgeStyle(
          getStatusColor(displayStatus),
          displayStatus === "DEGRADED" ? "rgba(254, 226, 226, 0.88)" : (displayStatus === "WARNING" ? "rgba(254, 243, 199, 0.92)" : "rgba(220, 252, 231, 0.9)"),
          displayStatus === "DEGRADED" ? "rgba(239,68,68,0.25)" : (displayStatus === "WARNING" ? "rgba(245,158,11,0.26)" : "rgba(16,185,129,0.24)")
        )}>
          {displayStatus}
        </span>
      </div>

      <div className="card" style={{ ...baseCardStyle, ...cardThemes.confidence }}>
        <span style={labelStyle}>AI Confidence</span>
        <span style={{ ...valueStyle, fontSize: '30px' }}>
          {data.confidence}%
        </span>
        <span style={noteStyle}>
          Model prediction confidence
        </span>
      </div>

      <div className="card" style={{ ...baseCardStyle, ...cardThemes.forecast }}>
        <span style={labelStyle}>Forecast Risk</span>
        <span style={badgeStyle(
          getRiskColor(displayForecast),
          displayForecast === "DEGRADED" ? "rgba(254, 226, 226, 0.88)" : (displayForecast === "WARNING" ? "rgba(254, 243, 199, 0.92)" : "rgba(239, 246, 255, 0.96)"),
          displayForecast === "DEGRADED" ? "rgba(239,68,68,0.25)" : (displayForecast === "WARNING" ? "rgba(245,158,11,0.26)" : "rgba(59,130,246,0.22)")
        )}>
          {displayForecast}
        </span>
      </div>

      <div className="card" style={{ ...baseCardStyle, ...cardThemes.anomalies, gap: '8px' }}>
        <span style={{ ...labelStyle, marginBottom: "6px" }}>Anomalies</span>
        <span style={{
          ...valueStyle,
          fontSize: '28px',
          fontWeight: '800',
          lineHeight: 1.1,
          color: data.anomaly_status === 'HIGH' ? '#ef4444' : data.anomaly_status === 'MODERATE' ? '#f59e0b' : '#10b981',
        }}>
          {`${anomalyCount} anomalies (${anomalyRate}%)`}
        </span>
        <span style={{
          fontSize: '11px',
          fontWeight: '700',
          letterSpacing: '1px',
          padding: '2px 10px',
          borderRadius: '10px',
          marginTop: '2px',
          color: data.anomaly_status === 'HIGH' ? '#ef4444' : data.anomaly_status === 'MODERATE' ? '#f59e0b' : '#10b981',
          background: data.anomaly_status === 'HIGH' ? 'rgba(239,68,68,0.12)' : data.anomaly_status === 'MODERATE' ? 'rgba(245,158,11,0.12)' : 'rgba(16,185,129,0.12)',
          border: `1px solid ${data.anomaly_status === 'HIGH' ? 'rgba(239,68,68,0.3)' : data.anomaly_status === 'MODERATE' ? 'rgba(245,158,11,0.3)' : 'rgba(16,185,129,0.3)'}`
        }}>
          {data.anomaly_status || 'LOW'}
        </span>
      </div>

      <div className="card" style={{ ...baseCardStyle, ...cardThemes.impact }}>
        <span style={labelStyle}>Top Impacted Metrics</span>
        <span style={{ ...valueStyle, fontSize: '22px' }}>
          {topImpactedMetric}
        </span>
        <span style={noteStyle}>
          Highest forecast contribution
        </span>
      </div>

    </div>
  );
}

export default SummaryCards;
