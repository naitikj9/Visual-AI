import { Code, Database, Brain, Cpu, Wifi, Lock, ArrowRight } from "lucide-react";

const SUBJECT_ICONS = {
  dsa: Code,
  dbms: Database,
  ml: Brain,
  os: Cpu,
  cn: Wifi,
};

export default function EmptyState({ onNewChat, subjects }) {
  const activeSubjects = (subjects || []).filter(s => s.active);
  const comingSoonSubjects = (subjects || []).filter(s => !s.active);

  return (
    <div className="flex-1 flex items-center justify-center p-6" data-testid="empty-state">
      <div className="max-w-lg text-center animate-fade-in-up">
        {/* Title + description */}
        <h1
          className="text-4xl font-extrabold tracking-tight sm:text-5xl text-foreground"
          style={{ fontFamily: 'Manrope, sans-serif' }}
          data-testid="hero-title"
        >
          Visual<span className="text-primary">AI</span>
        </h1>
        <p className="text-sm text-muted-foreground mt-3 leading-relaxed max-w-sm mx-auto">
          Select a subject to get started. Ask questions, upload code or diagrams, and receive structured explanations.
        </p>

        {/* Subject cards */}
        <div className="flex justify-center gap-6 mt-10">
          {activeSubjects.map((sub) => {
            const Icon = SUBJECT_ICONS[sub.id] || Code;
            return (
              <button
                key={sub.id}
                onClick={() => onNewChat(sub.id)}
                className="group flex flex-col items-center gap-3 rounded-2xl border border-border bg-card px-10 py-7 transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:border-primary/30 active:scale-[0.97] w-[180px]"
                data-testid={`quick-start-${sub.id}`}
              >
                <div className="h-11 w-11 rounded-xl bg-primary/8 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-white transition-all duration-200">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold">{sub.name}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{sub.desc}</p>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/0 group-hover:text-primary transition-all duration-200 group-hover:translate-x-0.5" />
              </button>
            );
          })}
        </div>

        {/* Coming soon — compact, low emphasis */}
        {comingSoonSubjects.length > 0 && (
          <div className="mt-12 space-y-2">
            <p className="text-[10px] font-medium text-muted-foreground/40 uppercase tracking-widest">Coming soon</p>
            <div className="flex justify-center gap-3">
              {comingSoonSubjects.map((sub) => {
                const Icon = SUBJECT_ICONS[sub.id] || Code;
                return (
                  <span
                    key={sub.id}
                    className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground/35 font-medium"
                    data-testid={`coming-soon-${sub.id}`}
                  >
                    <Icon className="h-3 w-3" />
                    {sub.name}
                    <Lock className="h-2.5 w-2.5" />
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
