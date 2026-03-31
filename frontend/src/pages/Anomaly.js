import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Scatter
} from "recharts";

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

function Anomaly({ data }) {
  if (!data || !data.time_series) {
    return <p style={{ color: "white" }}>Loading data...</p>;
  }

  const anomalyFlags = data?.anomaly_flags || [];
  const anomalies = data?.anomaly_indices || [];
  const timestamps = data?.time_series?.timestamp || [];

  const buildChart = (metric) => {
    const values = data?.time_series?.[metric] || [];

    return values.map((v, i) => ({
      time: timestamps[i] || i,
      value: v,
      anomaly: anomalyFlags[i] ? v : null   // backend handles noise filtering
    }));
  };

  const cpuData = buildChart("cpu_utilization");
  const memoryData = buildChart("memory_usage");
  const diskData = buildChart("disk_io");
  const networkData = buildChart("network_io");

  const ChartBlock = ({ title, data }) => (
    <div className="card" style={{ marginBottom: "30px" }}>

      <h3>{title}</h3>

      <LineChart width={900} height={300} data={data} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>

        <CartesianGrid strokeDasharray="3 3" />

        <XAxis
          dataKey="time"
          tickFormatter={formatAxisTime}
          minTickGap={32}
          label={{ value: "Time", position: "insideBottom", offset: -10 }}
        />

        <YAxis
          label={{ value: "Value", angle: -90, position: "insideLeft", offset: 0 }}
        />

        <Tooltip labelFormatter={formatTooltipTime} />

        <Line
          type="monotone"
          dataKey="value"
          stroke="#3b82f6"
          dot={false}
        />

        <Scatter
          dataKey="anomaly"
          fill="red"
        />

      </LineChart>

    </div>
  );

  return (
    <div style={{ padding: '0 24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '16px', margin: '24px 0' }}>
        <h2 style={{ fontSize: '28px', color: '#0f172a', margin: '0' }}>Anomaly Detection</h2>
      </div>

      {/* ── Anomaly Banner ──────────────────────────────────────────────────── */}
      {(() => {
        const status = data?.anomaly_status || 'LOW';
        const count = data?.anomaly_count ?? data?.anomalies_detected ?? anomalies.length;
        const rate = data?.anomaly_rate ?? 0;
        const bannerAccent =
          status === 'HIGH' ? '#ef4444' :
            status === 'MODERATE' ? '#f59e0b' :
              '#60a5fa';

        return (
          <div className="card" style={{
            display: 'flex', flexDirection: 'row', alignItems: 'center',
            justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px',
            background: 'linear-gradient(180deg, #173365 0%, #10264d 100%)',
            color: 'white', padding: '24px',
            borderLeft: `4px solid ${bannerAccent}`
          }}>
            <div>
              <div style={{ fontSize: '13px', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.85, marginBottom: '6px' }}>
                Anomalies Detected
              </div>
              <div style={{ fontSize: '56px', fontWeight: '800', lineHeight: 1 }}>
                {`${count} anomalies`}
              </div>
              <div style={{ fontSize: '16px', opacity: 0.85, marginTop: '8px' }}>
                {`(${rate}%)`}
              </div>
            </div>

            <div style={{
              background: 'rgba(255,255,255,0.2)', borderRadius: '12px',
              padding: '12px 28px', textAlign: 'center'
            }}>
              <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '2px', opacity: 0.85, marginBottom: '4px' }}>
                Severity
              </div>
              <div style={{ fontSize: '26px', fontWeight: '800', letterSpacing: '2px' }}>
                {status}
              </div>
            </div>
          </div>
        );
      })()}

      <div className="grid" style={{ gridTemplateColumns: '1fr', margin: '24px 0' }}>
        <ChartBlock
          title="CPU Anomaly Detection"
          data={cpuData}
        />

        <ChartBlock
          title="Memory Anomaly Detection"
          data={memoryData}
        />

        <ChartBlock
          title="Disk IO Anomaly Detection"
          data={diskData}
        />

        <ChartBlock
          title="Network IO Anomaly Detection"
          data={networkData}
        />
      </div>

      <div className="card" style={{ padding: '24px', borderLeft: '4px solid #60a5fa', marginBottom: '40px', background: 'rgba(23, 51, 101, 0.96)', color: '#eff6ff' }}>
        <h3 style={{ margin: '0 0 16px 0', color: '#fed7aa', fontSize: '18px' }}>Possible Causes:</h3>
        <ul style={{ margin: '0', paddingLeft: '20px', color: '#ffedd5', lineHeight: '1.8', fontSize: '15px' }}>
          <li>CPU overload</li>
          <li>Memory leaks</li>
          <li>Disk bottlenecks</li>
          <li>Network congestion</li>
        </ul>
      </div>

    </div>
  );
}

export default Anomaly;
