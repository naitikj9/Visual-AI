import { useState, useEffect, useCallback } from "react";
import apiClient from "@/lib/api";
import { toast } from "sonner";

const QUIZ_QUESTION_COUNT = 5;

export default function useQuiz(sessionId, open, onClose) {
  const [quiz, setQuiz] = useState(null);
  const [loading, setLoading] = useState(false);

  const generate = useCallback(async (force = false) => {
    setLoading(true);
    try {
      if (!force) {
        // 404 means no cached quiz yet — fall through to generation
        const cached = await apiClient
          .get(`/sessions/${sessionId}/quiz`)
          .then((r) => r.data)
          .catch(() => null);
        if (cached) {
          setQuiz(cached);
          return;
        }
      }
      const res = await apiClient.post(`/sessions/${sessionId}/quiz`, { count: QUIZ_QUESTION_COUNT });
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
      generate(false);
    }
  }, [open, generate]);

  return { quiz, loading, generate };
}
