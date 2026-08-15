import { useState, useEffect, useCallback } from "react";
import apiClient from "@/lib/api";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, RefreshCw, Trophy, Sparkles } from "lucide-react";
import { toast } from "sonner";
import QuizQuestionCard from "@/components/QuizQuestionCard";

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
        // 404 means no cached quiz yet — fall through to generation
        const cached = await apiClient
          .get(`/sessions/${sessionId}/quiz`)
          .then((r) => r.data)
          .catch(() => null);
        if (cached) {
          setQuiz(cached);
          setLoading(false);
          return;
        }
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
      .catch(() => toast.error("Couldn't save this attempt to your history"));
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
