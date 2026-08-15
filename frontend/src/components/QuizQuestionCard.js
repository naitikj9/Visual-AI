import { CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const LETTERS = ["A", "B", "C", "D"];

function optionClasses(submitted, isSelected, isCorrect) {
  if (submitted) {
    if (isCorrect) return "border-green-500 bg-green-50 text-green-900 dark:bg-green-950/40 dark:text-green-200";
    if (isSelected) return "border-red-400 bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-200";
    return "border-border opacity-60";
  }
  if (isSelected) return "border-primary bg-accent text-accent-foreground ring-1 ring-primary/30";
  return "border-border hover:border-primary/40 hover:bg-accent/50";
}

function letterClasses(submitted, isSelected, isCorrect) {
  if (submitted && isCorrect) return "bg-green-500 text-white";
  if (submitted && isSelected) return "bg-red-400 text-white";
  if (isSelected) return "bg-primary text-white";
  return "bg-muted text-muted-foreground";
}

function OptionButton({ question, index, oi, opt, isSelected, submitted, onSelect }) {
  const isCorrect = question.correct_index === oi;
  return (
    <button
      disabled={submitted}
      onClick={() => onSelect(oi)}
      className={cn(
        "w-full flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors duration-150",
        optionClasses(submitted, isSelected, isCorrect)
      )}
      data-testid={`quiz-option-${index}-${oi}`}
    >
      <span
        className={cn(
          "flex items-center justify-center h-6 w-6 rounded-lg text-[11px] font-bold shrink-0",
          letterClasses(submitted, isSelected, isCorrect)
        )}
      >
        {LETTERS[oi]}
      </span>
      <span className="flex-1 leading-snug">{opt}</span>
      {submitted && isCorrect && <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />}
      {submitted && isSelected && !isCorrect && <XCircle className="h-4 w-4 text-red-500 shrink-0" />}
    </button>
  );
}

export default function QuizQuestionCard({ question, index, answer, submitted, onSelect }) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm" data-testid={`quiz-question-${index}`}>
      <p className="text-sm font-semibold leading-relaxed mb-3">
        <span className="text-primary font-display mr-1.5">{index + 1}.</span>
        {question.question}
      </p>
      <div className="space-y-2">
        {question.options.map((opt, oi) => (
          <OptionButton
            key={`${question.id || index}-opt-${oi}`}
            question={question}
            index={index}
            oi={oi}
            opt={opt}
            isSelected={answer === oi}
            submitted={submitted}
            onSelect={onSelect}
          />
        ))}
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
