import { Users, MessageSquare, HelpCircle, ListChecks, Target, Trophy } from "lucide-react";

export default function AdminStatCards({ totals }) {
  const cards = [
    { icon: Users, label: "Students", value: totals.students },
    { icon: MessageSquare, label: "Chat Sessions", value: totals.sessions },
    { icon: HelpCircle, label: "Questions Asked", value: totals.questions },
    { icon: ListChecks, label: "Quiz Attempts", value: totals.quiz_attempts },
    { icon: Target, label: "Average Score", value: `${totals.average_score}%` },
    { icon: Trophy, label: "Best Score", value: `${totals.best_score}%` },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3" data-testid="admin-stat-cards">
      {cards.map(({ icon: Icon, label, value }) => (
        <div key={label} className="rounded-2xl border bg-card p-4 shadow-sm" data-testid={`admin-stat-${label.toLowerCase().replace(/ /g, "-")}`}>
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
