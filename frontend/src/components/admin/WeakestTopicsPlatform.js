import { Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import { SUBJECT_NAMES, MIN_BAR_WIDTH_PCT, pctColor, barColor } from "@/components/progress/progressUtils";

export default function WeakestTopicsPlatform({ topics }) {
  if (!topics.length) return null;

  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm" data-testid="admin-weakest-topics">
      <div className="flex items-center gap-2 mb-1">
        <Layers className="h-4 w-4 text-primary" />
        <p className="text-sm font-semibold">Weakest Topics Across Students</p>
      </div>
      <p className="text-[11px] text-muted-foreground mb-4">Average mastery per concept, platform-wide — weakest first.</p>
      <div className="space-y-3">
        {topics.map((t) => {
          const pct = Math.round(t.avg_score * 100);
          return (
            <div key={`${t.subject}-${t.topic}`} data-testid={`admin-topic-${t.topic}`}>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-semibold capitalize truncate">{t.topic}</span>
                  <span className="text-[9px] font-semibold uppercase bg-primary/10 text-primary/80 px-1.5 py-0.5 rounded shrink-0">
                    {SUBJECT_NAMES[t.subject] || t.subject}
                  </span>
                  <span className="text-[10px] text-muted-foreground shrink-0">
                    {t.students} student{t.students !== 1 ? "s" : ""} · {t.attempts} attempt{t.attempts !== 1 ? "s" : ""}
                  </span>
                </div>
                <span className={cn("text-xs font-bold tabular-nums shrink-0", pctColor(pct))}>{pct}%</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className={cn("h-full rounded-full transition-[width] duration-700", barColor(pct))}
                  style={{ width: `${Math.max(pct, MIN_BAR_WIDTH_PCT)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
