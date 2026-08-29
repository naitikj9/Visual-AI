import { GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";
import { SUBJECT_NAMES, pctColor, formatDate } from "./progressUtils";

export default function AttemptsList({ attempts }) {
  return (
    <div className="space-y-2" data-testid="quiz-attempts-list">
      <p className="text-[11px] font-semibold text-muted-foreground/70 uppercase tracking-widest px-1">Recent Attempts</p>
      {attempts.map((a) => (
        <div
          key={a.id}
          className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 shadow-sm"
          data-testid={`quiz-attempt-${a.id}`}
        >
          <div className="h-9 w-9 rounded-xl bg-accent flex items-center justify-center shrink-0">
            <GraduationCap className="h-4 w-4 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{a.session_title}</p>
            <p className="text-[11px] text-muted-foreground">
              <span className="font-semibold uppercase">{SUBJECT_NAMES[a.subject] || a.subject}</span>
              {" · "}{formatDate(a.created_at)}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className={cn("font-display text-base font-bold tabular-nums", pctColor(a.percentage))}>
              {a.score}/{a.total}
            </p>
            <p className="text-[10px] text-muted-foreground">{a.percentage}%</p>
          </div>
        </div>
      ))}
    </div>
  );
}
