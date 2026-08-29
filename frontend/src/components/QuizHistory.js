import { useState, useEffect } from "react";
import apiClient from "@/lib/api";
import { LineChart, Line, XAxis, YAxis, Tooltip as RTooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Loader2, ListChecks, Target, Trophy, GraduationCap, TrendingUp, AlertTriangle, ArrowRight, BookOpen, Lightbulb, Layers } from "lucide-react";
import { cn } from "@/lib/utils";

const SUBJECT_NAMES = { general: "General", dsa: "DSA", dbms: "DBMS", ml: "ML", os: "OS", cn: "CN" };
const REVISABLE_SUBJECTS = ["dsa", "dbms"];
const GOOD_SCORE_PCT = 80;
const OK_SCORE_PCT = 50;
const MIN_BAR_WIDTH_PCT = 3;
const CHART_MARGIN = { top: 6, right: 8, left: -22, bottom: 0 };
const AXIS_TICK_STYLE = { fontSize: 10, fill: "hsl(var(--muted-foreground))" };
const PCT_DOMAIN = [0, 100];
const LINE_DOT = { r: 3.5, fill: "hsl(var(--primary))" };
const TOOLTIP_STYLE = {
  background: "hsl(var(--popover))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "12px",
  fontSize: "12px",
  color: "hsl(var(--foreground))",
};

function pctColor(pct) {
  if (pct >= GOOD_SCORE_PCT) return "text-green-600 dark:text-green-400";
  if (pct >= OK_SCORE_PCT) return "text-amber-600 dark:text-amber-400";
  return "text-red-500 dark:text-red-400";
}

function barColor(pct) {
  if (pct >= GOOD_SCORE_PCT) return "bg-green-500";
  if (pct >= OK_SCORE_PCT) return "bg-amber-500";
  return "bg-red-500";
}

function formatDate(dateStr) {
  try {
    return new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default function QuizHistory({ onRevise }) {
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
  const subjectStats = stats.subjects || [];
  const weakTopics = stats.weak_topics || [];
  const recommended = stats.recommended_next || null;
  const weakest = subjectStats.length > 0 && subjectStats[0].average < GOOD_SCORE_PCT ? subjectStats[0] : null;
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

            {/* Recommended next topic */}
            {recommended && (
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
            )}

            {/* Weak topic insights */}
            {subjectStats.length > 0 && (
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
                          style={{ width: `${Math.max(s.average, 3)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Per-topic mastery — weakest first */}
            {weakTopics.length > 0 && (
              <div className="rounded-2xl border bg-card p-4 shadow-sm" data-testid="topic-mastery-section">
                <div className="flex items-center gap-2 mb-1">
                  <Layers className="h-4 w-4 text-primary" />
                  <p className="text-sm font-semibold">Weak Topics</p>
                </div>
                <p className="text-[11px] text-muted-foreground mb-4">Your mastery of each concept tested in quizzes — weakest first.</p>
                <div className="space-y-3">
                  {weakTopics.map((t) => {
                    const pct = Math.round(t.score * 100);
                    return (
                      <div key={`${t.subject}-${t.topic}`} data-testid={`topic-mastery-${t.topic}`}>
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-semibold capitalize truncate">{t.topic}</span>
                            <span className="text-[9px] font-semibold uppercase bg-primary/10 text-primary/80 px-1.5 py-0.5 rounded shrink-0">
                              {SUBJECT_NAMES[t.subject] || t.subject}
                            </span>
                            <span className="text-[10px] text-muted-foreground shrink-0">
                              {t.attempts} quiz{t.attempts !== 1 ? "zes" : ""}
                            </span>
                          </div>
                          <span className={cn("text-xs font-bold tabular-nums shrink-0", pctColor(pct))}>{pct}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-muted overflow-hidden">
                          <div
                            className={cn("h-full rounded-full transition-[width] duration-700", barColor(pct))}
                            style={{ width: `${Math.max(pct, MIN_BAR_WIDTH_PCT)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Progress chart */}
            {chartData.length >= 2 && (
              <div className="rounded-2xl border bg-card p-4 shadow-sm" data-testid="quiz-history-chart">
                <div className="flex items-center gap-2 mb-3">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  <p className="text-sm font-semibold">Score Progress</p>
                </div>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={CHART_MARGIN}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="name" tick={AXIS_TICK_STYLE} axisLine={false} tickLine={false} />
                      <YAxis domain={PCT_DOMAIN} tick={AXIS_TICK_STYLE} axisLine={false} tickLine={false} />
                      <RTooltip
                        formatter={(v) => [`${v}%`, "Score"]}
                        contentStyle={TOOLTIP_STYLE}
                      />
                      <Line type="monotone" dataKey="pct" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={LINE_DOT} />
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
