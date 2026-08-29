import { ListChecks, Target, Trophy } from "lucide-react";

export default function StatCards({ stats }) {
  const cards = [
    { icon: ListChecks, label: "Total Attempts", value: stats.total_attempts },
    { icon: Target, label: "Average Score", value: `${stats.average}%` },
    { icon: Trophy, label: "Best Score", value: `${stats.best}%` },
  ];

  return (
    <div className="grid grid-cols-3 gap-3" data-testid="quiz-history-stats">
      {cards.map(({ icon: Icon, label, value }) => (
        <div key={label} className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="h-8 w-8 rounded-xl bg-accent flex items-center justify-center mb-3">
            <Icon className="h-4 w-4 text-primary" />
          </div>
          <p className="font-display text-xl font-bold">{value}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">{label}</p>
        </div>
      ))}
    </div>
  );
}
