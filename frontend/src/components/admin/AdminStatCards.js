import { Users, UserCheck, UserPlus, Percent, MessageSquare, HelpCircle, ListChecks, Target, Trophy, Gauge } from "lucide-react";

const fmt = (n) => (typeof n === "number" ? n.toLocaleString() : n);

export default function AdminStatCards({ totals }) {
  const cards = [
    { icon: Users, label: "Total Students", value: fmt(totals.students) },
    { icon: UserCheck, label: "Active (30d)", value: fmt(totals.active_students) },
    { icon: UserPlus, label: "New Signups (30d)", value: fmt(totals.new_signups) },
    { icon: Percent, label: "Engagement Rate", value: `${totals.engagement_rate}%` },
    { icon: Gauge, label: "Attempts / Active", value: totals.avg_attempts_per_active },
    { icon: MessageSquare, label: "Chat Sessions", value: fmt(totals.sessions) },
    { icon: HelpCircle, label: "Questions Asked", value: fmt(totals.questions) },
    { icon: ListChecks, label: "Quiz Attempts", value: fmt(totals.quiz_attempts) },
    { icon: Target, label: "Average Score", value: `${totals.average_score}%` },
    { icon: Trophy, label: "Best Score", value: `${totals.best_score}%` },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3" data-testid="admin-stat-cards">
      {cards.map(({ icon: Icon, label, value }) => (
        <div key={label} className="rounded-2xl border bg-card p-4 shadow-sm" data-testid={`admin-stat-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
          <div className="h-8 w-8 rounded-xl bg-accent flex items-center justify-center mb-3">
            <Icon className="h-4 w-4 text-primary" />
          </div>
          <p className="font-display text-xl font-bold tabular-nums">{value}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">{label}</p>
        </div>
      ))}
    </div>
  );
}
