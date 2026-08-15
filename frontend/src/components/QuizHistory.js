import { useState, useEffect } from "react";
import apiClient from "@/lib/api";
import { LineChart, Line, XAxis, YAxis, Tooltip as RTooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Loader2, ListChecks, Target, Trophy, GraduationCap, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

const SUBJECT_NAMES = { general: "General", dsa: "DSA", dbms: "DBMS", ml: "ML", os: "OS", cn: "CN" };

function pctColor(pct) {
  if (pct >= 80) return "text-green-600 dark:text-green-400";
  if (pct >= 50) return "text-amber-600 dark:text-amber-400";
  return "text-red-500 dark:text-red-400";
}

function formatDate(dateStr) {
  try {
    return new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default function QuizHistory() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get("/quiz-attempts")
      .then((res) => setData(res.data))
      .catch(() => setData({ attempts: [], stats: { total_attempts: 0, average: 0, best: 0 } }))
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
  const chartData = [...attempts]
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    .map((a, i) => ({ name: `#${i + 1}`, pct: a.percentage }));

  const statCards = [
    { icon: ListChecks, label: "Total Attempts", value: stats.total_attempts },
    { icon: Target, label: "Average Score", value: `${stats.average}%` },
    { icon: Trophy, label: "Best Score", value: `${stats.best}%` },
  ];

  return (
    <div className="flex-1 overflow-y-auto" data-testid="quiz-history">
      <div className="max-w-3xl mx-auto p-4 md:p-8">
        <div className="mb-8 animate-fade-in-up">
          <h1 className="font-display text-2xl font-bold tracking-tight">Quiz History</h1>
          <p className="text-sm text-muted-foreground mt-1">Track your progress across every quiz attempt.</p>
        </div>

        {attempts.length === 0 ? (
          <div className="text-center py-20 animate-fade-in-up" data-testid="quiz-history-empty">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-accent flex items-center justify-center mb-4">
              <ListChecks className="h-7 w-7 text-primary" />
            </div>
            <p className="font-display text-base font-bold mb-1">No quiz attempts yet</p>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">
              Open a chat, hit <span className="font-semibold text-foreground">Quiz Me</span>, and your scores will show up here.
            </p>
          </div>
        ) : (
          <div className="space-y-6 stagger-children">
            {/* Stats */}
            <div className="grid grid-cols-3 gap-3" data-testid="quiz-history-stats">
              {statCards.map(({ icon: Icon, label, value }) => (
                <div key={label} className="rounded-2xl border bg-card p-4 shadow-sm">
                  <div className="h-8 w-8 rounded-xl bg-accent flex items-center justify-center mb-3">
                    <Icon className="h-4 w-4 text-primary" />
                  </div>
                  <p className="font-display text-xl font-bold">{value}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{label}</p>
                </div>
              ))}
            </div>

            {/* Progress chart */}
            {chartData.length >= 2 && (
              <div className="rounded-2xl border bg-card p-4 shadow-sm" data-testid="quiz-history-chart">
                <div className="flex items-center gap-2 mb-3">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  <p className="text-sm font-semibold">Score Progress</p>
                </div>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 6, right: 8, left: -22, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                      <RTooltip
                        formatter={(v) => [`${v}%`, "Score"]}
                        contentStyle={{
                          background: "hsl(var(--popover))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "12px",
                          fontSize: "12px",
                          color: "hsl(var(--foreground))",
                        }}
                      />
                      <Line type="monotone" dataKey="pct" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={{ r: 3.5, fill: "hsl(var(--primary))" }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Attempt list */}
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
          </div>
        )}
      </div>
    </div>
  );
}
