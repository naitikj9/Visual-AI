import { useState, useEffect } from "react";
import apiClient from "@/lib/api";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, RefreshCw, Trophy, Sparkles } from "lucide-react";
import { toast } from "sonner";
import QuizQuestionCard from "@/components/QuizQuestionCard";
import useQuiz from "@/hooks/useQuiz";

function scoreMessage(score, total) {
  if (score === total) return "Perfect score — outstanding!";
  if (score >= total / 2) return "Nice work! Review the explanations below.";
  return "Keep going — check the explanations to learn more.";
}

function computeScore(questions, answers) {
  return questions.reduce((acc, q, i) => acc + (answers[i] === q.correct_index ? 1 : 0), 0);
}

function QuizLoading() {
  return (
    <div className="py-16 flex flex-col items-center gap-3" data-testid="quiz-loading">
      <Loader2 className="h-7 w-7 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">Generating your quiz…</p>
    </div>
  );
}

function QuizScoreBanner({ score, total }) {
  return (
    <div
      className="rounded-2xl border bg-accent p-5 flex items-center gap-4 animate-fade-in-up"
      data-testid="quiz-score"
    >
      <div className="h-12 w-12 rounded-2xl bg-primary flex items-center justify-center shadow-md shadow-primary/25">
        <Trophy className="h-6 w-6 text-white" />
      </div>
      <div>
        <p className="font-display text-lg font-bold">
          You scored {score} / {total}
        </p>
        <p className="text-xs text-muted-foreground">{scoreMessage(score, total)}</p>
      </div>
    </div>
  );
}

function QuizFooterActions({ submitted, answeredCount, total, onSubmit, onRegenerate }) {
  return (
    <div className="flex items-center gap-3 pt-1">
      {!submitted ? (
        <Button
          onClick={onSubmit}
          disabled={answeredCount < total}
          className="flex-1 h-11 rounded-xl font-semibold transition-all duration-200 active:scale-[0.98]"
          data-testid="quiz-submit-btn"
        >
          {answeredCount < total
            ? `Answer all questions (${answeredCount}/${total})`
            : "Submit Answers"}
        </Button>
      ) : (
        <Button
          onClick={onRegenerate}
          variant="outline"
          className="flex-1 h-11 rounded-xl font-semibold gap-2 transition-all duration-200 active:scale-[0.98]"
          data-testid="quiz-regenerate-btn"
        >
          <RefreshCw className="h-4 w-4" />
          New Quiz
        </Button>
      )}
    </div>
  );
}

export default function QuizView({ open, onClose, sessionId }) {
  const { quiz, loading, generate } = useQuiz(sessionId, open, onClose);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (open) {
      setAnswers({});
      setSubmitted(false);
    }
  }, [open]);

  const questions = quiz?.questions || [];
  const answeredCount = Object.keys(answers).length;
  const score = submitted ? computeScore(questions, answers) : 0;

  const handleSubmit = () => {
    setSubmitted(true);
    apiClient
      .post("/quiz-attempts", {
        session_id: sessionId,
        quiz_id: quiz.id,
        score: computeScore(questions, answers),
        total: questions.length,
        answers: questions.map((_, i) => (answers[i] !== undefined ? answers[i] : null)),
      })
      .catch(() => toast.error("Couldn't save this attempt to your history"));
  };

  const handleRegenerate = () => {
    setAnswers({});
    setSubmitted(false);
    generate(true);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl" data-testid="quiz-dialog">
        <div>
          <DialogTitle className="font-display text-xl font-bold flex items-center gap-2" data-testid="quiz-title">
            <Sparkles className="h-5 w-5 text-primary" />
            Quiz Time
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground mt-1">
            Test your understanding of this session's material.
          </DialogDescription>
        </div>

        {loading ? (
          <QuizLoading />
        ) : (
          <>
            {submitted && <QuizScoreBanner score={score} total={questions.length} />}

            <div className="space-y-5">
              {questions.map((q, qi) => (
                <QuizQuestionCard
                  key={q.id || `q-${qi}`}
                  question={q}
                  index={qi}
                  answer={answers[qi]}
                  submitted={submitted}
                  onSelect={(oi) => setAnswers((prev) => ({ ...prev, [qi]: oi }))}
                />
              ))}
            </div>

            <QuizFooterActions
              submitted={submitted}
              answeredCount={answeredCount}
              total={questions.length}
              onSubmit={handleSubmit}
              onRegenerate={handleRegenerate}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
