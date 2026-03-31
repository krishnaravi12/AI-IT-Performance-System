import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

function XAI({ data }) {
  const formatMetric = (metric) => {
    if (!metric) return "N/A";
    return metric
      .replace(/_/g, " ")
      .replace(/\b\w/g, (char) => char.toUpperCase());
  };

  if (!data || !data.xai_contributions)
    return <div className="card"><h3 style={{ textAlign: 'center' }}>No data uploaded</h3></div>;

  const chartData = Object.entries(data.xai_contributions).map(
    ([key, value]) => ({
      metric: formatMetric(key),
      value: Number(value)
    })
  );

  const topMetricsText = Array.isArray(data.top_metrics) && data.top_metrics.length > 0
    ? data.top_metrics.map(formatMetric).join(" and ")
    : "the primary metrics";

  return (

    <div style={{ padding: '0 24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '16px', margin: '24px 0' }}>
        <h2 style={{ fontSize: '28px', color: '#0f172a', margin: '0' }}>Explainable AI (XAI)</h2>
      </div>

      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '20px', background: 'linear-gradient(180deg, #173365 0%, #10264d 100%)', color: 'white', marginBottom: '32px', borderLeft: '4px solid #60a5fa' }}>
        <div style={{ flex: 1 }}>
          <span style={{ display: 'block', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.9, marginBottom: '8px' }}>Key Drivers of Degradation</span>
          <span style={{ fontSize: '20px', fontWeight: 'bold', lineHeight: '1.4' }}>
            Forecasted degradation is mainly driven by {topMetricsText}
          </span>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1fr', margin: '0 0 24px 0' }}>
        <div className="card" style={{ margin: '0', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <h3 style={{ width: '100%', borderBottom: '1px solid rgba(96,165,250,0.18)', paddingBottom: '16px', marginBottom: '24px', color: '#0f172a' }}>Feature Contributions</h3>

          <BarChart width={700} height={350} data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis
              dataKey="metric"
              stroke="#475569"
              tick={{ fill: "#475569", fontSize: 12 }}
              tickLine={false}
              axisLine={{ stroke: '#64748b' }}
            />
            <YAxis
              label={{ value: "Contribution", angle: -90, position: "insideLeft", fill: "#475569", offset: 0 }}
              stroke="#475569"
              tick={{ fill: "#475569", fontSize: 12 }}
              tickLine={false}
              axisLine={{ stroke: '#64748b' }}
            />
            <Tooltip cursor={{ fill: 'rgba(219,234,254,0.55)' }} contentStyle={{ borderRadius: '8px', border: '1px solid rgba(96,165,250,0.2)', boxShadow: '0 10px 24px -16px rgba(37, 99, 235, 0.3)', background: '#ffffff', color: '#0f172a' }} />
            <Bar dataKey="value" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </div>
      </div>

      <div className="card" style={{ padding: '24px', borderLeft: '4px solid #60a5fa', marginBottom: '24px', background: 'rgba(23, 51, 101, 0.96)', color: '#eff6ff' }}>
        <h3 style={{ margin: '0 0 12px 0', color: '#eff6ff', fontSize: '18px' }}>Interpretation:</h3>
        <p style={{ margin: '0', color: '#dbeafe', lineHeight: '1.6' }}>
          {data.top_metrics[0] ? formatMetric(data.top_metrics[0]) : "The primary metric"} has the highest contribution in the forecasted degradation point, indicating that this resource is the main expected driver of the predicted performance drop.
        </p>
      </div>

      <div className="card" style={{ padding: '24px', border: '1px solid rgba(147,197,253,0.18)', marginBottom: '40px', background: 'rgba(23, 51, 101, 0.96)', color: '#eff6ff' }}>
        <h3 style={{ margin: '0 0 16px 0', color: '#eff6ff', fontSize: '18px' }}>Recommendations</h3>
        <ul style={{ margin: '0', paddingLeft: '24px', color: '#dbeafe', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {data.recommendations.map((r, i) => {
            if (typeof r === 'object') {
              return <li key={i} style={{ lineHeight: '1.6' }}>{r.action}</li>
            }
            return <li key={i} style={{ lineHeight: '1.6' }}>{r}</li>
          })}
        </ul>
      </div>

    </div>

  );

}

export default XAI;
