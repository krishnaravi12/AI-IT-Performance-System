import HeatmapTable from "../components/HeatmapTable";

function Correlation({ data }) {
  if (!data) return <div className="card"><h3 style={{ textAlign: 'center' }}>No data uploaded</h3></div>;

  const matrix = data.correlation_matrix;
  const metrics = Object.keys(matrix);

  let strongestPair = "";
  let strongestValue = 0;

  for (let i = 0; i < metrics.length; i++) {
    for (let j = i + 1; j < metrics.length; j++) {
      const a = metrics[i];
      const b = metrics[j];
      const value = Math.abs(matrix[a][b]);

      if (value > strongestValue) {
        strongestValue = value;
        strongestPair = `${a} <-> ${b}`;
      }
    }
  }

  return (
    <div style={{ padding: '0 24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '16px', margin: '24px 0' }}>
        <h2 style={{ fontSize: '28px', color: '#0f172a', margin: '0' }}>Metric Correlation</h2>
      </div>

      <div className="card" style={{ padding: '24px', border: '1px solid rgba(147, 197, 253, 0.18)', marginBottom: '32px', background: 'rgba(23, 51, 101, 0.96)', color: '#eff6ff' }}>
        <h3 style={{ margin: '0 0 12px 0', color: '#eff6ff', fontSize: '18px' }}>Strongest Correlation Detected</h3>
        <p style={{ margin: '0', color: '#dbeafe', lineHeight: '1.6', fontSize: '16px' }}>
          {strongestPair.replaceAll("_", " ").replace(/\b\w/g, c => c.toUpperCase())} ({strongestValue.toFixed(2)})
        </p>
      </div>

      <h3 style={{ color: '#0f172a', fontSize: '20px', margin: '0 24px 16px 24px' }}>Correlation Matrix</h3>
      <div className="card card-correlation" style={{ display: 'flex', justifyContent: 'center', padding: '40px', marginBottom: '32px' }}>
        <HeatmapTable matrix={matrix} />
      </div>

      <div className="card" style={{ margin: '0 0 40px 0', background: 'rgba(23, 51, 101, 0.96)', borderLeft: '4px solid #60a5fa', color: '#eff6ff' }}>
        <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', color: '#eff6ff' }}>Insight:</h3>
        <p style={{ margin: '0', color: '#dbeafe', lineHeight: '1.5' }}>
          {strongestPair.includes('cpu') && strongestPair.includes('memory') ?
            'CPU and Memory usage are strongly correlated, indicating that higher processor demand tends to coincide with higher memory consumption.' :
            strongestPair.includes('cpu') && strongestPair.includes('disk') ?
              'CPU and Disk I/O are strongly correlated, suggesting periods of heavier compute activity often align with increased storage operations.' :
              strongestPair.includes('cpu') && strongestPair.includes('network') ?
                'CPU and Network I/O are strongly correlated, meaning higher processing activity tends to align with heavier network throughput.' :
                strongestPair.includes('memory') && strongestPair.includes('disk') ?
                  'Memory and Disk I/O are strongly correlated, potentially indicating heavier buffering or paging activity during busy periods.' :
                  strongestPair.includes('memory') && strongestPair.includes('network') ?
                    'Memory and Network I/O are strongly correlated, indicating that larger data transfers tend to coincide with higher memory use.' :
                    strongestPair.includes('disk') && strongestPair.includes('network') ?
                      'Disk I/O and Network I/O are strongly correlated, suggesting that higher transfer activity often aligns with heavier storage throughput.' :
                      'Strong correlation detected between these metrics. Investigate why these resource signals rise and fall together.'
          }
        </p>
      </div>

    </div>
  );
}

export default Correlation;
