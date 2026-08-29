import { PieChart } from "lucide-react";
import { cn } from "@/lib/utils";

const RANGE_COLORS = {
  "0-39%": "bg-red-500",
  "40-59%": "bg-amber-500",
  "60-79%": "bg-blue-500",
  "80-100%": "bg-green-500",
};

export default function ScoreDistribution({ distribution }) {
  const total = distribution.reduce((sum, d) => sum + d.count, 0);
  if (!total) return null;
  const max = Math.max(...distribution.map((d) => d.count));

  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm" data-testid="admin-score-distribution">
      <div className="flex items-center gap-2 mb-1">
        <PieChart className="h-4 w-4 text-primary" />
        <p className="text-sm font-semibold">Score Distribution</p>
      </div>
      <p className="text-[11px] text-muted-foreground mb-4">How all quiz attempts are spread across score bands.</p>
      <div className="space-y-3">
        {distribution.map((d) => {
          const pctOfTotal = Math.round((d.count / total) * 100);
          return (
            <div key={d.range} data-testid={`admin-score-band-${d.range}`}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold tabular-nums">{d.range}</span>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {d.count.toLocaleString()} attempts · {pctOfTotal}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className={cn("h-full rounded-full transition-[width] duration-700", RANGE_COLORS[d.range] || "bg-primary")}
                  style={{ width: `${Math.max((d.count / max) * 100, 2)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
