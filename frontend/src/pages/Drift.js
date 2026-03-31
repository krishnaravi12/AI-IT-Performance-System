import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer
} from "recharts";

function Drift({ data }) {
  const formatAxisTime = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const formatTooltipTime = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString([], {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (!data) return <div className="card"><h3 style={{ textAlign: 'center' }}>No data uploaded</h3></div>;

  const drift = data.drift_detection;
  const ts = data.time_series;

  const buildData = (metric) => {

    if (!ts || !ts[metric]) return [];

    return ts[metric].map((v, i) => ({
      time: ts.timestamp?.[i] || i,
      value: v
    }));
  };

  const Box = ({ title, metric }) => {

    const info = drift?.[metric];

    if (!info) return null;

    const chartData = buildData(metric);

    return (

      <div className="card" style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '32px' }}>
        <h3 style={{ fontSize: '20px', color: '#0f172a', marginBottom: '24px' }}>{title}</h3>

        <div style={{ width: '100%', marginBottom: '24px' }}>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis
                dataKey="time"
                tickFormatter={formatAxisTime}
                stroke="#64748b"
                tick={{ fill: "#94a3b8", fontSize: 12 }}
                tickLine={false}
                minTickGap={32}
                label={{ value: "Time", position: "insideBottom", offset: -10 }}
              />
              <YAxis
                stroke="#64748b"
                tick={{ fill: "#94a3b8", fontSize: 12 }}
                tickLine={false}
                label={{ value: "Metric Value", angle: -90, position: "insideLeft", offset: 0 }}
              />
              <Tooltip
                labelFormatter={formatTooltipTime}
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#3b82f6"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 6, fill: '#3b82f6', stroke: 'white', strokeWidth: 2 }}
              />
              <ReferenceLine
                y={info.early_mean}
                stroke="#10b981"
                strokeDasharray="5 5"
                label={{ position: 'insideTopLeft', value: 'Early Mean', fill: '#10b981', fontSize: 12 }}
              />
              <ReferenceLine
                y={info.recent_mean}
                stroke="#ef4444"
                strokeDasharray="5 5"
                label={{ position: 'insideBottomLeft', value: 'Recent Mean', fill: '#ef4444', fontSize: 12 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <span style={{ color: '#475569', width: '120px' }}>Early Mean:</span>
            <span style={{ fontWeight: 600, color: '#0f172a' }}>{info.early_mean?.toFixed(2)}</span>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <span style={{ color: '#475569', width: '120px' }}>Recent Mean:</span>
            <span style={{ fontWeight: 600, color: '#0f172a' }}>{info.recent_mean?.toFixed(2)}</span>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <span style={{ color: '#475569', width: '120px' }}>Drift Value:</span>
            <span style={{ fontWeight: 600, color: '#0f172a' }}>{info.drift_value?.toFixed(2)}</span>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <span style={{ color: '#475569', width: '120px' }}>Severity:</span>
            <span style={{ fontWeight: 'bold', color: info.drift_detected ? '#ef4444' : '#10b981' }}>
              {info.drift_detected ? 'HIGH' : 'NORMAL'}
            </span>
          </div>
        </div>

        <div style={{ marginTop: '24px', paddingTop: '20px', borderTop: '1px solid rgba(255,255,255,0.2)' }}>
          <h4 style={{ margin: '0 0 8px 0', color: '#0f172a', fontSize: '16px' }}>Impact:</h4>
          <p style={{ margin: '0', color: '#475569', lineHeight: '1.5' }}>
            {metric === 'cpu_utilization' && (info.drift_detected ? 'CPU workload has increased significantly compared to earlier periods, increasing the risk of processing delays.' : 'CPU workload remains consistent with historical baselines.')}
            {metric === 'memory_usage' && (info.drift_detected ? 'Memory usage is showing significant distribution shifts, indicating potential memory leaks or expanding application footprint.' : 'Memory usage is stable and matches historical patterns.')}
            {metric === 'disk_io' && (info.drift_detected ? 'Disk operations have changed substantially from the baseline, which could lead to storage performance bottlenecks.' : 'Disk I/O behavior is stable compared to the early baseline.')}
            {metric === 'network_io' && (info.drift_detected ? 'Network I/O has changed substantially from the baseline, suggesting congestion or infrastructure changes.' : 'Network I/O behavior is stable compared to the early baseline.')}
          </p>
        </div>
      </div>
    );
  };

  return (

    <div style={{ padding: '0 24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '16px', margin: '24px 0' }}>
        <h2 style={{ fontSize: '28px', color: '#0f172a', margin: '0' }}>Data Drift Analysis</h2>
      </div>

      <div className="card" style={{ padding: '24px', border: '1px solid rgba(147,197,253,0.18)', marginBottom: '32px', background: 'rgba(23, 51, 101, 0.96)', color: '#eff6ff' }}>
        <h3 style={{ margin: '0 0 12px 0', color: '#eff6ff', fontSize: '18px' }}>Drift Summary:</h3>
        <p style={{ margin: '0', color: '#dbeafe', lineHeight: '1.6' }}>
          CPU, Memory, Disk, and Network metrics show distribution changes.
        </p>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))', margin: '0' }}>
        <Box
          title="CPU Drift Detection"
          metric="cpu_utilization"
        />

        <Box
          title="Memory Drift Detection"
          metric="memory_usage"
        />

        <Box
          title="Disk IO Drift Detection"
          metric="disk_io"
        />

        <Box
          title="Network IO Drift Detection"
          metric="network_io"
        />
      </div>
    </div>
  );
}

export default Drift;
