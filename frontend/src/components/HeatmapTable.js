function HeatmapTable({ matrix }) {

  if (!matrix) return null;

  const metrics = Object.keys(matrix);

  const formatName = (name) =>
    name.replace("_", " ").toUpperCase();

  const getColor = (value) => {

    const v = Number(value);

    if (v >= 0.75) return "#d73027";
    if (v >= 0.5) return "#fc8d59";
    if (v >= 0.25) return "#fee08b";
    if (v >= 0) return "#d9ef8b";
    if (v >= -0.25) return "#abd9e9";
    if (v >= -0.5) return "#74add1";
    return "#4575b4";

  };

  return (

    <div className="card">

      <h3>Correlation Between Performance Metrics</h3>

      <div className="heatmap-container">

        {/* Column Labels */}

        <div className="heatmap-row">

          <div className="heatmap-label-empty"></div>

          {metrics.map((metric) => (
            <div key={metric} className="heatmap-col-label">
              {formatName(metric)}
            </div>
          ))}

        </div>

        {/* Heatmap rows */}

        {metrics.map((row) => (

          <div key={row} className="heatmap-row">

            <div className="heatmap-row-label">
              {formatName(row)}
            </div>

            {metrics.map((col) => {

              const value = matrix[row][col];

              return (

                <div
                  key={col}
                  className="heatmap-cell"
                  style={{ background: getColor(value) }}
                >

                  {value.toFixed(2)}

                </div>

              );

            })}

          </div>

        ))}

      </div>

    </div>

  );

}

export default HeatmapTable;