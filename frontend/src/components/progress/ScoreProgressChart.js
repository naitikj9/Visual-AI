import { LineChart, Line, XAxis, YAxis, Tooltip as RTooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { TrendingUp } from "lucide-react";

const CHART_MARGIN = { top: 6, right: 8, left: -22, bottom: 0 };
const AXIS_TICK_STYLE = { fontSize: 10, fill: "hsl(var(--muted-foreground))" };
const PCT_DOMAIN = [0, 100];
const LINE_DOT = { r: 3.5, fill: "hsl(var(--primary))" };
const TOOLTIP_STYLE = {
  background: "hsl(var(--popover))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "12px",
  fontSize: "12px",
  color: "hsl(var(--foreground))",
};

export default function ScoreProgressChart({ attempts }) {
  const chartData = [...attempts]
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    .map((a, i) => ({ name: `#${i + 1}`, pct: a.percentage }));

  if (chartData.length < 2) return null;

  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm" data-testid="quiz-history-chart">
      <div className="flex items-center gap-2 mb-3">
        <TrendingUp className="h-4 w-4 text-primary" />
        <p className="text-sm font-semibold">Score Progress</p>
      </div>
      <div className="h-44">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={CHART_MARGIN}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="name" tick={AXIS_TICK_STYLE} axisLine={false} tickLine={false} />
            <YAxis domain={PCT_DOMAIN} tick={AXIS_TICK_STYLE} axisLine={false} tickLine={false} />
            <RTooltip formatter={(v) => [`${v}%`, "Score"]} contentStyle={TOOLTIP_STYLE} />
            <Line type="monotone" dataKey="pct" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={LINE_DOT} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
