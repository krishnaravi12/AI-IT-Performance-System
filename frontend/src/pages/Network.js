import LineChartBox from "../components/LineChartBox";
import BarChartBox from "../components/BarChartBox";

function Network({ data }) {
  if (!data || !data.time_series) {
    return <p style={{ color: "white" }}>Loading data...</p>;
  }

  const network = data?.time_series?.network_io || [];
  const networkMa = data?.time_series?.network_io_ma || [];
  const networkEma = data?.time_series?.network_io_ema || [];
  const timestamps = data?.time_series?.timestamp || [];
  const weeklyNetwork = data?.weekly_pattern?.network_io || [];

  const trendData = data?.trend_analysis?.network_io || {};
  const trend = trendData?.trend || "N/A";
  const slope = Number.isFinite(trendData?.slope) ? trendData.slope.toFixed(6) : "N/A";
  const severity = trendData?.severity || "N/A";
  const severityColor = severity === "High" ? "#ef4444" : (severity === "Moderate" ? "#f59e0b" : "#10b981");
  const peakNetwork = network.length ? `${Math.max(...network).toFixed(2)} KB/s` : "N/A";
  const avgNetwork = network.length ? `${(network.reduce((a, b) => a + b, 0) / network.length).toFixed(2)} KB/s` : "N/A";
  const trendLower = typeof trend === "string" ? trend.toLowerCase() : "n/a";
  const severityLower = typeof severity === "string" ? severity.toLowerCase() : "n/a";

  return (
    <div style={{ padding: '0 24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '16px', margin: '24px 0' }}>
        <h2 style={{ fontSize: '28px', color: '#0f172a', margin: '0' }}>Network I/O Analysis</h2>
        <span style={{ color: '#475569', fontSize: '15px' }}>Detailed breakdown of network throughput and trends</span>
      </div>

      <div className="card" style={{ padding: '32px' }}>
        <LineChartBox
          title="Network I/O Trend"
          data={network}
          ma={networkMa}
          ema={networkEma}
          timestamps={timestamps}
        />
      </div>

      <div className="grid">
        <div className="card" style={{ margin: '0', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <h3 style={{ color: '#0f172a' }}>Network Metrics</h3>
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
              <span style={{ color: '#475569' }}>Peak I/O</span>
              <span style={{ fontWeight: 600, color: '#ef4444' }}>{peakNetwork}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.2)' }}>
              <span style={{ color: '#475569' }}>Average I/O</span>
              <span style={{ fontWeight: 600, color: '#0f172a' }}>{avgNetwork}</span>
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
            title="Network Weekly Pattern"
            data={weeklyNetwork}
          />
        </div>
        
        <div className="card" style={{ margin: '0', gridColumn: 'span 3', background: 'rgba(23, 51, 101, 0.96)', color: '#eff6ff', borderLeft: '4px solid #60a5fa' }}>
          <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', color: '#eff6ff' }}>Performance Insight</h3>
          <p style={{ margin: '0', color: '#dbeafe', lineHeight: '1.5' }}>
            Network I/O shows a {trendLower} trend with {severityLower} severity, 
            {severity === 'High' ? ' indicating sustained network throughput pressure that may require immediate attention.' : 
             (severity === 'Moderate' ? ' suggesting you should monitor network load closely for potential congestion.' : 
             ' indicating stable and healthy network throughput.')}
          </p>
        </div>
      </div>
    </div>
  );
}

export default Network;
