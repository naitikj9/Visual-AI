import { ComposedChart, Area, Line, XAxis, YAxis, Tooltip as RTooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { Activity } from "lucide-react";

const CHART_MARGIN = { top: 6, right: 8, left: -22, bottom: 0 };
const AXIS_TICK_STYLE = { fontSize: 10, fill: "hsl(var(--muted-foreground))" };
const TOOLTIP_STYLE = {
  background: "hsl(var(--popover))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "12px",
  fontSize: "12px",
  color: "hsl(var(--foreground))",
};
const LEGEND_STYLE = { fontSize: "11px" };

function formatDay(dateStr) {
  const d = new Date(dateStr + "T00:00:00Z");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export default function ActivityChart({ dailyActivity }) {
  const data = dailyActivity.map((d) => ({ ...d, day: formatDay(d.date) }));

  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm" data-testid="admin-activity-chart">
      <div className="flex items-center gap-2 mb-3">
        <Activity className="h-4 w-4 text-primary" />
        <p className="text-sm font-semibold">Daily Activity — Last 30 Days</p>
      </div>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={CHART_MARGIN}>
            <defs>
              <linearGradient id="gradSessions" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="gradAttempts" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="day" tick={AXIS_TICK_STYLE} axisLine={false} tickLine={false} interval={4} />
            <YAxis allowDecimals={false} tick={AXIS_TICK_STYLE} axisLine={false} tickLine={false} />
            <RTooltip contentStyle={TOOLTIP_STYLE} />
            <Legend wrapperStyle={LEGEND_STYLE} />
            <Area type="monotone" dataKey="sessions" name="Sessions" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#gradSessions)" />
            <Area type="monotone" dataKey="attempts" name="Quiz Attempts" stroke="#f59e0b" strokeWidth={2} fill="url(#gradAttempts)" />
            <Line type="monotone" dataKey="active_students" name="Active Students" stroke="#10b981" strokeWidth={2} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
