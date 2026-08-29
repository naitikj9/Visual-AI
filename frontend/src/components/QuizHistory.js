import { useState, useEffect } from "react";
import apiClient from "@/lib/api";
import { Loader2, ListChecks } from "lucide-react";
import StatCards from "@/components/progress/StatCards";
import RecommendedTopicCard from "@/components/progress/RecommendedTopicCard";
import FocusAreas from "@/components/progress/FocusAreas";
import WeakTopicsMastery from "@/components/progress/WeakTopicsMastery";
import ScoreProgressChart from "@/components/progress/ScoreProgressChart";
import AttemptsList from "@/components/progress/AttemptsList";

const EMPTY_DATA = { attempts: [], stats: { total_attempts: 0, average: 0, best: 0 } };

export default function QuizHistory({ onRevise }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get("/quiz-attempts")
      .then((res) => setData(res.data))
      .catch(() => setData(EMPTY_DATA))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const { attempts, stats } = data;

  return (
    <div className="flex-1 overflow-y-auto" data-testid="quiz-history">
      <div className="max-w-3xl mx-auto p-4 md:p-8">
        <div className="mb-8 animate-fade-in-up">
          <h1 className="font-display text-2xl font-bold tracking-tight">Progress</h1>
          <p className="text-sm text-muted-foreground mt-1">Your quiz scores, topic mastery, and what to study next.</p>
        </div>

        {attempts.length === 0 ? (
          <div className="text-center py-20 animate-fade-in-up" data-testid="quiz-history-empty">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-accent flex items-center justify-center mb-4">
              <ListChecks className="h-7 w-7 text-primary" />
            </div>
            <p className="font-display text-base font-bold mb-1">No quiz attempts yet</p>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">
              Take your first quiz to start tracking progress — open a chat, hit{" "}
              <span className="font-semibold text-foreground">Quiz Me</span>, and your scores and topic mastery will show up here.
            </p>
          </div>
        ) : (
          <div className="space-y-6 stagger-children">
            <StatCards stats={stats} />
            <RecommendedTopicCard recommended={stats.recommended_next || null} onRevise={onRevise} />
            <FocusAreas subjectStats={stats.subjects || []} onRevise={onRevise} />
            <WeakTopicsMastery weakTopics={stats.weak_topics || []} />
            <ScoreProgressChart attempts={attempts} />
            <AttemptsList attempts={attempts} />
          </div>
        )}
      </div>
    </div>
  );
}
