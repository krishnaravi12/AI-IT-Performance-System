import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";

function BarChartBox({ title, data }) {
  const chartData = Object.entries(data).map(([day, value]) => ({
    day: day.substring(0, 3), // e.g., "Monday" -> "Mon"
    value,
  }));

  return (
    <div className="card">
      <h3>{title}</h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
          <CartesianGrid stroke="#ccc" />
          <XAxis 
            dataKey="day" 
            label={{ value: "Day of Week", position: "insideBottom", offset: -10 }} 
          />
          <YAxis 
            label={{ value: "Average Value", angle: -90, position: "insideLeft", offset: 0 }} 
          />
          <Tooltip />
          <Bar dataKey="value" fill="#2196F3" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default BarChartBox;