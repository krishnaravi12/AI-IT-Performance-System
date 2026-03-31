import LineChartBox from "../components/LineChartBox";

function Forecast({ data }) {
  if (!data) return <div className="card"><h3 style={{ textAlign: 'center' }}>No data uploaded</h3></div>;

  return (
    <div style={{ padding: '0 24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '16px', margin: '24px 0' }}>
        <h2 style={{ fontSize: '28px', color: '#0f172a', margin: '0' }}>Health Forecast</h2>
      </div>

      <div className="card" style={{
        display: 'flex', alignItems: 'center', gap: '20px',
        background: 'linear-gradient(180deg, #173365 0%, #10264d 100%)',
        color: 'white', marginBottom: '32px',
        borderLeft: `4px solid ${data.forecast_risk === 'DEGRADED' ? '#ef4444' : (data.forecast_risk === 'WARNING' ? '#f59e0b' : '#60a5fa')}`
      }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: '18px', fontWeight: '500' }}>Forecast Risk Level: <span style={{ fontWeight: 'bold' }}>{data.forecast_risk}</span></span>
          <span style={{ fontSize: '14px', opacity: 0.9, marginTop: '6px' }}>
            Lowest predicted health: {data.forecast_health ?? "N/A"}
          </span>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1fr', margin: '0 0 24px 0' }}>
        <div className="card" style={{ margin: '0' }}>
          <LineChartBox
            title="Health Forecast Trend"
            data={data.health_series}
            timestamps={data?.time_series?.timestamp || []}
          />
        </div>
      </div>

      <div className="card" style={{ padding: '24px', borderLeft: `4px solid ${data.forecast_risk === 'DEGRADED' ? '#ef4444' : (data.forecast_risk === 'WARNING' ? '#f59e0b' : '#10b981')}`, marginBottom: '24px', background: 'rgba(23, 51, 101, 0.96)', color: '#eff6ff' }}>
        <h3 style={{ margin: '0 0 12px 0', color: '#eff6ff', fontSize: '18px' }}>Interpretation:</h3>
        <p style={{ margin: '0', color: '#dbeafe', lineHeight: '1.6' }}>
          {data.forecast_risk === 'DEGRADED' ? 'The system shows rapidly declining health patterns with severe degradation expected shortly.' :
            data.forecast_risk === 'WARNING' ? 'The system shows somewhat unstable health patterns indicating potential degradation.' :
              'The system shows stable health patterns with no immediate degradation expected.'}
        </p>
      </div>

      <div className="card" style={{ padding: '24px', border: '1px solid rgba(147,197,253,0.18)', marginBottom: '40px', background: 'rgba(23, 51, 101, 0.96)', color: '#eff6ff' }}>
        <h3 style={{ margin: '0 0 12px 0', color: '#eff6ff', fontSize: '18px' }}>Recommendation:</h3>
        <p style={{ margin: '0', color: '#dbeafe', lineHeight: '1.6' }}>
          {data.forecast_risk === 'DEGRADED' ? 'Take immediate action. Investigate CPU, memory, disk, and network usage to prevent severe performance degradation.' :
            data.forecast_risk === 'WARNING' ? 'Monitor resource utilization closely and considering optimizing workloads to avoid further issues.' :
              'Continue monitoring system metrics to ensure consistent performance.'}
        </p>
      </div>
    </div>
  );
}

export default Forecast;
