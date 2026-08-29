import { Mic, FileDown, ListChecks } from "lucide-react";

const FEATURES = [
  { icon: Mic, text: "Ask questions with your voice" },
  { icon: ListChecks, text: "Generate quizzes from any material" },
  { icon: FileDown, text: "Export & share your study sessions" },
];

export default function AuthVisualPanel() {
  return (
    <div className="hidden lg:block relative overflow-hidden" data-testid="auth-visual-panel">
      <img
        src="https://images.pexels.com/photos/31390421/pexels-photo-31390421.jpeg?auto=compress&cs=tinysrgb&w=1400"
        alt="Library"
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/20" />
      <div className="absolute bottom-0 left-0 right-0 p-12">
        <h2 className="font-display text-3xl font-bold text-white tracking-tight text-balance leading-tight">
          Upload. Ask. Understand.
        </h2>
        <p className="text-white/70 text-sm mt-3 max-w-md leading-relaxed">
          Snap a photo of any problem — get structured, in-depth explanations from your AI tutor.
        </p>
        <div className="mt-6 space-y-2.5">
          {FEATURES.map(({ icon: Icon, text }) => (
            <div key={text} className="flex items-center gap-2.5 text-white/85 text-sm">
              <span className="flex items-center justify-center h-6 w-6 rounded-lg bg-white/15 backdrop-blur-sm">
                <Icon className="h-3.5 w-3.5" />
              </span>
              {text}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
