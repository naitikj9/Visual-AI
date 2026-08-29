import { useState } from "react";
import AuthForm from "@/components/AuthForm";
import AuthVisualPanel from "@/components/AuthVisualPanel";

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);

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

          <AuthForm key={isLogin ? "login" : "register"} isLogin={isLogin} />

          <div className="mt-6 text-center">
            <p className="text-sm text-muted-foreground">
              {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
              <button
                onClick={() => setIsLogin(!isLogin)}
                className="text-primary font-semibold hover:underline transition-colors"
                data-testid="auth-switch-btn"
              >
                {isLogin ? "Sign Up" : "Sign In"}
              </button>
            </p>
          </div>
        </div>
      </div>

      <AuthVisualPanel />
    </div>
  );
}
