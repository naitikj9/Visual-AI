import { CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const LETTERS = ["A", "B", "C", "D"];

export default function QuizQuestionCard({ question, index, answer, submitted, onSelect }) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm" data-testid={`quiz-question-${index}`}>
      <p className="text-sm font-semibold leading-relaxed mb-3">
        <span className="text-primary font-display mr-1.5">{index + 1}.</span>
        {question.question}
      </p>
      <div className="space-y-2">
        {question.options.map((opt, oi) => {
          const isSelected = answer === oi;
          const isCorrect = question.correct_index === oi;
          let style = "border-border hover:border-primary/40 hover:bg-accent/50";
          if (submitted) {
            if (isCorrect) style = "border-green-500 bg-green-50 text-green-900 dark:bg-green-950/40 dark:text-green-200";
            else if (isSelected) style = "border-red-400 bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-200";
            else style = "border-border opacity-60";
          } else if (isSelected) {
            style = "border-primary bg-accent text-accent-foreground ring-1 ring-primary/30";
          }
          return (
            <button
              key={`${question.id || index}-opt-${oi}`}
              disabled={submitted}
              onClick={() => onSelect(oi)}
              className={cn(
                "w-full flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors duration-150",
                style
              )}
              data-testid={`quiz-option-${index}-${oi}`}
            >
              <span
                className={cn(
                  "flex items-center justify-center h-6 w-6 rounded-lg text-[11px] font-bold shrink-0",
                  submitted && isCorrect
                    ? "bg-green-500 text-white"
                    : submitted && isSelected
                    ? "bg-red-400 text-white"
                    : isSelected
                    ? "bg-primary text-white"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {LETTERS[oi]}
              </span>
              <span className="flex-1 leading-snug">{opt}</span>
              {submitted && isCorrect && <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />}
              {submitted && isSelected && !isCorrect && <XCircle className="h-4 w-4 text-red-500 shrink-0" />}
            </button>
          );
        })}
      </div>
      {submitted && question.explanation && (
        <p className="mt-3 text-xs text-muted-foreground leading-relaxed bg-muted/60 rounded-xl px-3.5 py-2.5" data-testid={`quiz-explanation-${index}`}>
          <span className="font-semibold text-foreground">Why: </span>
          {question.explanation}
        </p>
      )}
    </div>
  );
}
