import { useState, useEffect, useCallback } from "react";
import apiClient from "@/lib/api";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, RefreshCw, CheckCircle2, XCircle, Trophy, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const LETTERS = ["A", "B", "C", "D"];

export default function QuizView({ open, onClose, sessionId }) {
  const [quiz, setQuiz] = useState(null);
  const [loading, setLoading] = useState(false);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const generateQuiz = useCallback(async (force = false) => {
    setLoading(true);
    setAnswers({});
    setSubmitted(false);
    try {
      if (!force) {
        try {
          const existing = await apiClient.get(`/sessions/${sessionId}/quiz`);
          setQuiz(existing.data);
          setLoading(false);
          return;
        } catch { /* no cached quiz — generate */ }
      }
      const res = await apiClient.post(`/sessions/${sessionId}/quiz`, { count: 5 });
      setQuiz(res.data);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to generate quiz");
      onClose(false);
    } finally {
      setLoading(false);
    }
  }, [sessionId, onClose]);

  useEffect(() => {
    if (open) {
      setQuiz(null);
      generateQuiz(false);
    }
  }, [open, generateQuiz]);

  const questions = quiz?.questions || [];
  const answeredCount = Object.keys(answers).length;
  const score = submitted
    ? questions.reduce((acc, q, i) => acc + (answers[i] === q.correct_index ? 1 : 0), 0)
    : 0;

  const handleSubmit = () => {
    setSubmitted(true);
    const finalScore = questions.reduce((acc, q, i) => acc + (answers[i] === q.correct_index ? 1 : 0), 0);
    apiClient
      .post("/quiz-attempts", {
        session_id: sessionId,
        quiz_id: quiz.id,
        score: finalScore,
        total: questions.length,
      })
      .catch(() => {});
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
          <div className="py-16 flex flex-col items-center gap-3" data-testid="quiz-loading">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Generating your quiz…</p>
          </div>
        ) : (
          <>
            {/* Score banner */}
            {submitted && (
              <div
                className="rounded-2xl border bg-accent p-5 flex items-center gap-4 animate-fade-in-up"
                data-testid="quiz-score"
              >
                <div className="h-12 w-12 rounded-2xl bg-primary flex items-center justify-center shadow-md shadow-primary/25">
                  <Trophy className="h-6 w-6 text-white" />
                </div>
                <div>
                  <p className="font-display text-lg font-bold">
                    You scored {score} / {questions.length}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {score === questions.length
                      ? "Perfect score — outstanding!"
                      : score >= questions.length / 2
                      ? "Nice work! Review the explanations below."
                      : "Keep going — check the explanations to learn more."}
                  </p>
                </div>
              </div>
            )}

            {/* Questions */}
            <div className="space-y-5">
              {questions.map((q, qi) => (
                <div
                  key={qi}
                  className="rounded-2xl border bg-card p-4 shadow-sm"
                  data-testid={`quiz-question-${qi}`}
                >
                  <p className="text-sm font-semibold leading-relaxed mb-3">
                    <span className="text-primary font-display mr-1.5">{qi + 1}.</span>
                    {q.question}
                  </p>
                  <div className="space-y-2">
                    {q.options.map((opt, oi) => {
                      const isSelected = answers[qi] === oi;
                      const isCorrect = q.correct_index === oi;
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
                          key={oi}
                          disabled={submitted}
                          onClick={() => setAnswers((prev) => ({ ...prev, [qi]: oi }))}
                          className={cn(
                            "w-full flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors duration-150",
                            style
                          )}
                          data-testid={`quiz-option-${qi}-${oi}`}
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
                  {submitted && q.explanation && (
                    <p className="mt-3 text-xs text-muted-foreground leading-relaxed bg-muted/60 rounded-xl px-3.5 py-2.5" data-testid={`quiz-explanation-${qi}`}>
                      <span className="font-semibold text-foreground">Why: </span>
                      {q.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 pt-1">
              {!submitted ? (
                <Button
                  onClick={handleSubmit}
                  disabled={answeredCount < questions.length}
                  className="flex-1 h-11 rounded-xl font-semibold transition-all duration-200 active:scale-[0.98]"
                  data-testid="quiz-submit-btn"
                >
                  {answeredCount < questions.length
                    ? `Answer all questions (${answeredCount}/${questions.length})`
                    : "Submit Answers"}
                </Button>
              ) : (
                <Button
                  onClick={() => generateQuiz(true)}
                  variant="outline"
                  className="flex-1 h-11 rounded-xl font-semibold gap-2 transition-all duration-200 active:scale-[0.98]"
                  data-testid="quiz-regenerate-btn"
                >
                  <RefreshCw className="h-4 w-4" />
                  New Quiz
                </Button>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
