function Gauge({ value }) {
  const radius = 70;
  const stroke = 12;
  const normalizedRadius = radius - stroke * 0.5;
  const circumference = normalizedRadius * 2 * Math.PI;
  const strokeDashoffset =
    circumference - (value / 100) * circumference;

  const getColor = () => {
    if (value < 50) return "#e53935"; // red
    if (value < 75) return "#fb8c00"; // orange
    return "#43a047"; // green
  };

  return (
    <div className="card" style={{ textAlign: "center" }}>
      <h3>Health Score</h3>

      <svg height={radius * 2} width={radius * 2}>
        {/* Background circle */}
        <circle
          stroke="rgba(255, 255, 255, 0.2)"
          fill="transparent"
          strokeWidth={stroke}
          r={normalizedRadius}
          cx={radius}
          cy={radius}
        />

        {/* Progress circle */}
        <circle
          stroke={getColor()}
          fill="transparent"
          strokeWidth={stroke}
          strokeDasharray={`${circumference} ${circumference}`}
          style={{
            strokeDashoffset,
            transition: "stroke-dashoffset 0.8s ease",
          }}
          strokeLinecap="round"
          r={normalizedRadius}
          cx={radius}
          cy={radius}
        />

        {/* Score text */}
        <text
          x="50%"
          y="45%"
          dominantBaseline="middle"
          textAnchor="middle"
          fontSize="22"
          fontWeight="bold"
          fill={getColor()}
        >
          {value}
        </text>
      </svg>
    </div>
  );
}

export default Gauge;
