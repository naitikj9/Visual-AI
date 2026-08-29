import { BarChart, Bar, XAxis, YAxis, Tooltip as RTooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { UserPlus } from "lucide-react";

const CHART_MARGIN = { top: 6, right: 8, left: -22, bottom: 0 };
const AXIS_TICK_STYLE = { fontSize: 10, fill: "hsl(var(--muted-foreground))" };
const TOOLTIP_STYLE = {
  background: "hsl(var(--popover))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "12px",
  fontSize: "12px",
  color: "hsl(var(--foreground))",
};

function formatDay(dateStr) {
  const d = new Date(dateStr + "T00:00:00Z");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export default function SignupsChart({ dailyActivity }) {
  const data = dailyActivity.map((d) => ({ day: formatDay(d.date), signups: d.signups }));

  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm" data-testid="admin-signups-chart">
      <div className="flex items-center gap-2 mb-3">
        <UserPlus className="h-4 w-4 text-primary" />
        <p className="text-sm font-semibold">New Signups — Last 30 Days</p>
      </div>
      <div className="h-44">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={CHART_MARGIN}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="day" tick={AXIS_TICK_STYLE} axisLine={false} tickLine={false} interval={4} />
            <YAxis allowDecimals={false} tick={AXIS_TICK_STYLE} axisLine={false} tickLine={false} />
            <RTooltip formatter={(v) => [v, "Signups"]} contentStyle={TOOLTIP_STYLE} cursor={{ fill: "hsl(var(--accent))" }} />
            <Bar dataKey="signups" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
