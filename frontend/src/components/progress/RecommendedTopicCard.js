import { Lightbulb, ArrowRight } from "lucide-react";
import { SUBJECT_NAMES, REVISABLE_SUBJECTS } from "./progressUtils";

export default function RecommendedTopicCard({ recommended, onRevise }) {
  if (!recommended) return null;

  return (
    <div className="rounded-2xl border border-primary/30 bg-accent p-4 shadow-sm flex items-center gap-4" data-testid="recommended-topic">
      <div className="h-11 w-11 rounded-2xl bg-primary flex items-center justify-center shadow-md shadow-primary/25 shrink-0">
        <Lightbulb className="h-5 w-5 text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-widest text-primary/70">Recommended next topic</p>
        <p className="font-display text-base font-bold capitalize truncate">{recommended.topic}</p>
        <p className="text-[11px] text-muted-foreground" data-testid="recommended-reason">
          {SUBJECT_NAMES[recommended.subject] || recommended.subject} · {recommended.reason}
        </p>
      </div>
      {REVISABLE_SUBJECTS.includes(recommended.subject) && (
        <button
          onClick={() => onRevise?.(recommended.subject)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-primary hover:bg-primary/90 rounded-xl px-3.5 py-2 transition-colors shrink-0"
          data-testid="start-learning-btn"
        >
          Start learning <ArrowRight className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
