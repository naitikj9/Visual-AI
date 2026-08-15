import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, Loader2, ArrowRight, Mic, FileDown, ListChecks } from "lucide-react";

const FEATURES = [
  { icon: Mic, text: "Ask questions with your voice" },
  { icon: ListChecks, text: "Generate quizzes from any material" },
  { icon: FileDown, text: "Export & share your study sessions" },
];

function formatApiErrorDetail(detail) {
  if (detail == null) return null;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e)))
      .filter(Boolean)
      .join(" ");
  }
  if (typeof detail.msg === "string") return detail.msg;
  return String(detail);
}

export default function AuthPage() {
  const { login, register } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Please fill in all fields");
      return;
    }
    setLoading(true);
    try {
      if (isLogin) {
        await login(email, password);
      } else {
        if (password.length < 6) {
          setError("Password must be at least 6 characters");
          setLoading(false);
          return;
        }
        await register(email, password);
      }
    } catch (err) {
      setError(formatApiErrorDetail(err.response?.data?.detail) || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const switchMode = () => {
    setIsLogin(!isLogin);
    setError("");
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background" data-testid="auth-page">
      {/* Left — form */}
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm animate-fade-in-up">
          {/* Logo */}
          <div className="mb-10">
            <div className="inline-flex items-center gap-3 mb-6">
              <div className="flex items-center justify-center h-11 w-11 rounded-2xl bg-primary shadow-lg shadow-primary/25">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/>
                  <circle cx="12" cy="12" r="3"/>
                </svg>
              </div>
              <span className="font-display text-2xl font-extrabold tracking-tight" data-testid="auth-title">
                Visual<span className="text-primary">AI</span>
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-balance">
              {isLogin ? "Welcome back" : "Start learning smarter"}
            </h1>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
              {isLogin
                ? "Sign in to continue your study sessions."
                : "Create your account — your personal AI tutor awaits."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                autoFocus
                className="h-11 rounded-xl"
                data-testid="auth-email-input"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-medium">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPw ? "text" : "password"}
                  placeholder={isLogin ? "Enter password" : "Min 6 characters"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  className="pr-10 h-11 rounded-xl"
                  data-testid="auth-password-input"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  tabIndex={-1}
                  data-testid="toggle-password-btn"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <p className="text-sm text-destructive font-medium animate-fade-in" data-testid="auth-error">
                {error}
              </p>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl font-semibold gap-2 transition-all duration-200 active:scale-[0.98] shadow-md shadow-primary/20"
              data-testid="auth-submit-btn"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  {isLogin ? "Sign In" : "Create Account"}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-muted-foreground">
              {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
              <button
                onClick={switchMode}
                className="text-primary font-semibold hover:underline transition-colors"
                data-testid="auth-switch-btn"
              >
                {isLogin ? "Sign Up" : "Sign In"}
              </button>
            </p>
          </div>
        </div>
      </div>

      {/* Right — visual panel */}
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
    </div>
  );
}
