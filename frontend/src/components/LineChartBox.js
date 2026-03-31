import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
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

function LineChartBox({ title, data, ma, ema, timestamps }) {

  const chartData = data.map((val, i) => ({
    time: timestamps?.[i] || i,
    actual: val,
    ma: ma ? ma[i] : null,
    ema: ema ? ema[i] : null
  }));

  return (
    <div className="card">

      <h3>{title}</h3>

      <LineChart width={900} height={350} data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>

        <CartesianGrid strokeDasharray="3 3" />

        <XAxis
          dataKey="time"
          tickFormatter={formatAxisTime}
          minTickGap={32}
          label={{ value: "Time", position: "insideBottom", offset: -10 }}
        />

        <YAxis
          label={{
            value: "Metric Value",
            angle: -90,
            position: "insideLeft",
            offset: 0
          }}
        />

        <Tooltip labelFormatter={formatTooltipTime} />
        <Legend />

        <Line
          type="monotone"
          dataKey="actual"
          stroke="#1976D2"
          name="Actual"
          dot={false}
        />

        {ma && (
          <Line
            type="monotone"
            dataKey="ma"
            stroke="#FF9800"
            name="Moving Average"
            dot={false}
          />
        )}

        {ema && (
          <Line
            type="monotone"
            dataKey="ema"
            stroke="#4CAF50"
            name="EMA"
            dot={false}
          />
        )}

      </LineChart>

    </div>
  );
}

export default LineChartBox;
