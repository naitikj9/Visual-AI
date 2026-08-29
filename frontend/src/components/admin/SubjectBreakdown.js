import { BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { SUBJECT_NAMES, pctColor, barColor } from "@/components/progress/progressUtils";

export default function SubjectBreakdown({ subjects }) {
  if (!subjects.length) return null;

  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm" data-testid="admin-subject-breakdown">
      <div className="flex items-center gap-2 mb-1">
        <BookOpen className="h-4 w-4 text-primary" />
        <p className="text-sm font-semibold">Subject Breakdown</p>
      </div>
      <p className="text-[11px] text-muted-foreground mb-4">Sessions, quiz attempts and average scores per subject.</p>
      <div className="space-y-4">
        {subjects.map((s) => (
          <div key={s.subject} data-testid={`admin-subject-${s.subject}`}>
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wide">{SUBJECT_NAMES[s.subject] || s.subject}</span>
                <span className="text-[10px] text-muted-foreground">
                  {s.sessions} session{s.sessions !== 1 ? "s" : ""} · {s.attempts} attempt{s.attempts !== 1 ? "s" : ""}
                </span>
              </div>
              <span className={cn("text-xs font-bold tabular-nums", pctColor(s.average))}>
                {s.attempts > 0 ? `${s.average}% avg` : "—"}
              </span>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div
                className={cn("h-full rounded-full transition-[width] duration-700", s.attempts > 0 ? barColor(s.average) : "bg-muted-foreground/30")}
                style={{ width: `${Math.max(s.average, 3)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
