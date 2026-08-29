import { BookOpen, AlertTriangle, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { SUBJECT_NAMES, REVISABLE_SUBJECTS, GOOD_SCORE_PCT, MIN_BAR_WIDTH_PCT, pctColor, barColor } from "./progressUtils";

export default function FocusAreas({ subjectStats, onRevise }) {
  if (!subjectStats.length) return null;
  const weakest = subjectStats[0].average < GOOD_SCORE_PCT ? subjectStats[0] : null;

  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm" data-testid="weak-topics-section">
      <div className="flex items-center gap-2 mb-1">
        <BookOpen className="h-4 w-4 text-primary" />
        <p className="text-sm font-semibold">Focus Areas</p>
      </div>
      <p className="text-[11px] text-muted-foreground mb-4">Your average score by subject — lowest first, so you know what to revise.</p>

      {weakest && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2.5 mb-4 animate-fade-in" data-testid="weakest-callout">
          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed flex-1">
            <span className="font-bold">{SUBJECT_NAMES[weakest.subject] || weakest.subject}</span> is your weakest topic at{" "}
            <span className="font-bold">{weakest.average}%</span> average — spend some time revising it next.
          </p>
          {REVISABLE_SUBJECTS.includes(weakest.subject) && (
            <button
              onClick={() => onRevise?.(weakest.subject)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 dark:text-amber-200 bg-amber-500/20 hover:bg-amber-500/35 rounded-lg px-2.5 py-1.5 transition-colors shrink-0"
              data-testid={`revise-btn-${weakest.subject}`}
            >
              Revise now <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>
      )}

      <div className="space-y-3">
        {subjectStats.map((s, i) => (
          <div key={s.subject} data-testid={`subject-stat-${s.subject}`}>
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wide">{SUBJECT_NAMES[s.subject] || s.subject}</span>
                {i === 0 && subjectStats.length > 1 && s.average < GOOD_SCORE_PCT && (
                  <span className="text-[9px] font-bold uppercase tracking-wider text-red-500 bg-red-500/10 px-1.5 py-0.5 rounded">
                    Needs revision
                  </span>
                )}
                <span className="text-[10px] text-muted-foreground">
                  {s.attempts} attempt{s.attempts !== 1 ? "s" : ""} · best {s.best}%
                </span>
              </div>
              <span className={cn("text-xs font-bold tabular-nums", pctColor(s.average))}>{s.average}%</span>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div
                className={cn("h-full rounded-full transition-[width] duration-700", barColor(s.average))}
                style={{ width: `${Math.max(s.average, MIN_BAR_WIDTH_PCT)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
