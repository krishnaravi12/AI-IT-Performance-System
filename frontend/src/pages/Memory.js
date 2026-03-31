import LineChartBox from "../components/LineChartBox";
import BarChartBox from "../components/BarChartBox";

function Memory({ data }) {
  if (!data || !data.time_series) {
    return <p style={{ color: "white" }}>Loading data...</p>;
  }

  const memory = data?.time_series?.memory_usage || [];
  const memoryMa = data?.time_series?.memory_usage_ma || [];
  const memoryEma = data?.time_series?.memory_usage_ema || [];
  const timestamps = data?.time_series?.timestamp || [];
  const weeklyMemory = data?.weekly_pattern?.memory_usage || [];

  const trendData = data?.trend_analysis?.memory_usage || {};
  const trend = trendData?.trend || "N/A";
  const slope = Number.isFinite(trendData?.slope) ? trendData.slope.toFixed(6) : "N/A";
  const severity = trendData?.severity || "N/A";
  const severityColor = severity === "High" ? "#ef4444" : (severity === "Moderate" ? "#f59e0b" : "#10b981");
  const peakUsage = memory.length ? `${Math.max(...memory).toFixed(2)}%` : "N/A";
  const avgUsage = memory.length ? `${(memory.reduce((a, b) => a + b, 0) / memory.length).toFixed(2)}%` : "N/A";
  const trendLower = typeof trend === "string" ? trend.toLowerCase() : "n/a";
  const severityLower = typeof severity === "string" ? severity.toLowerCase() : "n/a";

  return (
    <div style={{ padding: '0 24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '16px', margin: '24px 0' }}>
        <h2 style={{ fontSize: '28px', color: '#0f172a', margin: '0' }}>Memory Analysis</h2>
        <span style={{ color: '#475569', fontSize: '15px' }}>Detailed breakdown of memory usage and trends</span>
      </div>

      <div className="card" style={{ padding: '32px' }}>
        <LineChartBox
          title="Memory Usage Trend"
          data={memory}
          ma={memoryMa}
          ema={memoryEma}
          timestamps={timestamps}
        />
      </div>

      <div className="grid">
        <div className="card" style={{ margin: '0', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <h3 style={{ color: '#0f172a' }}>Usage Metrics</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.2)' }}>
              <span style={{ color: '#475569' }}>Trend</span>
              <span style={{ fontWeight: 600, color: '#0f172a', textTransform: 'capitalize' }}>{trend}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.2)' }}>
              <span style={{ color: '#475569' }}>Slope</span>
              <span style={{ fontWeight: 600, color: '#0f172a' }}>{slope}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.2)' }}>
              <span style={{ color: '#475569' }}>Peak Usage</span>
              <span style={{ fontWeight: 600, color: '#ef4444' }}>{peakUsage}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.2)' }}>
              <span style={{ color: '#475569' }}>Average Usage</span>
              <span style={{ fontWeight: 600, color: '#0f172a' }}>{avgUsage}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#475569' }}>Severity</span>
              <span style={{ 
                fontWeight: 600, 
                color: severityColor
              }}>{severity}</span>
            </div>
          </div>
        </div>

        <div className="card" style={{ margin: '0', gridColumn: 'span 2' }}>
          <BarChartBox
            title="Memory Weekly Pattern"
            data={weeklyMemory}
          />
        </div>
        
        <div className="card" style={{ margin: '0', gridColumn: 'span 3', background: 'rgba(23, 51, 101, 0.96)', color: '#eff6ff', borderLeft: '4px solid #60a5fa' }}>
          <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', color: '#eff6ff' }}>Performance Insight</h3>
          <p style={{ margin: '0', color: '#dbeafe', lineHeight: '1.5' }}>
            Memory utilization shows a {trendLower} trend with {severityLower} severity, 
            {severity === 'High' ? ' indicating possible memory exhaustion or leaks in the near future and requiring immediate attention.' : 
             (severity === 'Moderate' ? ' suggesting you should monitor the system closely for potential resource constraints.' : 
             ' indicating stable and healthy resource allocation.')}
          </p>
        </div>
      </div>
    </div>
  );
}

export default Memory;
