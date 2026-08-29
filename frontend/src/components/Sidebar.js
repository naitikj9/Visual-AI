import { Plus, MessageSquare, Trash2, ImageIcon, Clock, GraduationCap, LogOut, BarChart3, Sun, Moon, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { useTheme } from "@/contexts/ThemeContext";
import { cn } from "@/lib/utils";

const MS_PER_MINUTE = 60000;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const DAYS_PER_WEEK = 7;
const SKELETON_KEYS = ["skeleton-1", "skeleton-2", "skeleton-3", "skeleton-4"];

function formatRelativeTime(dateStr) {
  try {
    const date = new Date(dateStr);
    const diffMin = Math.floor((new Date() - date) / MS_PER_MINUTE);
    if (diffMin < 1) return "Just now";
    if (diffMin < MINUTES_PER_HOUR) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / MINUTES_PER_HOUR);
    if (diffHr < HOURS_PER_DAY) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / HOURS_PER_DAY);
    if (diffDay < DAYS_PER_WEEK) return `${diffDay}d ago`;
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

const SUBJECT_SHORT = {
  general: "",
  dsa: "DSA",
  dbms: "DBMS",
  ml: "ML",
  os: "OS",
  cn: "CN",
};

function getSessionIcon(session) {
  if (session.has_image) return ImageIcon;
  if (session.subject && session.subject !== "general") return GraduationCap;
  return MessageSquare;
}

function SessionSkeletons() {
  return SKELETON_KEYS.map((key) => (
    <div key={key} className="p-3 rounded-xl">
      <Skeleton className="h-4 w-full mb-2" />
      <Skeleton className="h-3 w-2/3" />
    </div>
  ));
}

function NoSessions() {
  return (
    <div className="text-center py-10" data-testid="no-sessions-msg">
      <div className="mx-auto h-10 w-10 rounded-xl bg-muted flex items-center justify-center mb-3">
        <MessageSquare className="h-5 w-5 text-muted-foreground/50" />
      </div>
      <p className="text-sm text-muted-foreground">No conversations yet</p>
      <p className="text-xs text-muted-foreground/60 mt-1">Start a new chat above</p>
    </div>
  );
}

function SessionItem({ session, isActive, onSelect, onDelete }) {
  const SessionIcon = getSessionIcon(session);
  return (
    <div
      className={cn(
        "px-3 py-2.5 rounded-xl cursor-pointer session-item",
        isActive ? "bg-accent" : "hover:bg-accent/60"
      )}
      onClick={() => onSelect(session.id)}
      data-testid={`session-item-${session.id}`}
    >
      <div className="flex items-center gap-2">
        <div className={cn(
          "h-7 w-7 rounded-lg flex items-center justify-center shrink-0",
          isActive ? "bg-primary/10" : "bg-muted"
        )}>
          <SessionIcon className={cn("h-3.5 w-3.5", isActive ? "text-primary" : "text-muted-foreground/60")} />
        </div>
        <p className={cn(
          "text-[13px] font-medium truncate flex-1 min-w-0",
          isActive ? "text-primary" : "text-foreground/80"
        )}>{session.title}</p>
        <button
          className="h-6 w-6 flex items-center justify-center rounded-md bg-transparent hover:bg-red-100 dark:hover:bg-red-950/50 text-muted-foreground/50 hover:text-red-500 transition-colors shrink-0"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(session.id);
          }}
          aria-label="Delete session"
          data-testid={`delete-session-${session.id}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="flex items-center gap-1 mt-0.5 ml-9">
        {session.subject && SUBJECT_SHORT[session.subject] && (
          <span className="text-[9px] font-semibold uppercase bg-primary/10 text-primary/80 px-1.5 py-0.5 rounded">
            {SUBJECT_SHORT[session.subject]}
          </span>
        )}
        <span className="text-[10px] text-muted-foreground/60 truncate">
          {session.message_count > 0 && `${session.message_count} msgs`}
          {session.message_count > 0 && session.updated_at && " · "}
          {session.updated_at && formatRelativeTime(session.updated_at)}
        </span>
      </div>
    </div>
  );
}

function SidebarHeader({ onNewChat, onQuizHistory, quizHistoryActive, isAdmin, onAdmin }) {
  return (
    <div className="p-4 pb-3">
      <div className="flex items-center gap-2.5 mb-5">
        <div className="h-9 w-9 rounded-xl bg-primary flex items-center justify-center shadow-sm shadow-primary/20">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/>
            <circle cx="12" cy="12" r="3"/>
          </svg>
        </div>
        <div>
          <h1 className="font-display font-bold text-base tracking-tight leading-none" data-testid="app-title">
            Visual<span className="text-primary">AI</span>
          </h1>
          <p className="text-[10px] text-muted-foreground mt-0.5">Academic Assistant</p>
        </div>
      </div>
      <Button
        onClick={onNewChat}
        className="w-full justify-center gap-2 rounded-xl h-10 font-semibold shadow-md shadow-primary/20 transition-all duration-200 active:scale-[0.98]"
        data-testid="new-chat-btn"
      >
        <Plus className="h-4 w-4" />
        New Chat
      </Button>
      <Button
        onClick={onQuizHistory}
        variant="outline"
        className={cn(
          "w-full justify-center gap-2 rounded-xl h-9 mt-2 text-xs font-semibold transition-all duration-200 active:scale-[0.98]",
          quizHistoryActive && "border-primary/50 text-primary bg-accent"
        )}
        data-testid="quiz-history-btn"
      >
        <BarChart3 className="h-3.5 w-3.5" />
        Progress
      </Button>
      {isAdmin && (
        <Button
          onClick={onAdmin}
          variant="outline"
          className="w-full justify-center gap-2 rounded-xl h-9 mt-2 text-xs font-semibold transition-all duration-200 active:scale-[0.98]"
          data-testid="admin-analytics-btn"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          Analytics
        </Button>
      )}
    </div>
  );
}

function SidebarFooter({ user, onLogout }) {
  const { theme, toggleTheme } = useTheme();
  if (!user) return null;
  return (
    <div className="mt-auto border-t p-3">
      <div className="flex items-center gap-2.5">
        <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
          <span className="text-xs font-bold text-primary uppercase">
            {user.email?.[0] || "U"}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium truncate" data-testid="sidebar-user-email">{user.email}</p>
        </div>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={toggleTheme}
              className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-accent text-muted-foreground hover:text-primary transition-colors shrink-0"
              aria-label="Toggle theme"
              data-testid="theme-toggle-btn"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </TooltipTrigger>
          <TooltipContent>{theme === "dark" ? "Light mode" : "Dark mode"}</TooltipContent>
        </Tooltip>
        <button
          onClick={onLogout}
          className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors shrink-0"
          aria-label="Logout"
          data-testid="logout-btn"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default function Sidebar({ sessions, activeSessionId, onSelect, onNewChat, onDelete, loading, user, onLogout, onQuizHistory, quizHistoryActive, onAdmin }) {
  const renderSessionList = () => {
    if (loading) return <SessionSkeletons />;
    if (sessions.length === 0) return <NoSessions />;
    return sessions.map((session) => (
      <SessionItem
        key={session.id}
        session={session}
        isActive={activeSessionId === session.id}
        onSelect={onSelect}
        onDelete={onDelete}
      />
    ));
  };

  return (
    <div className="flex flex-col h-full" data-testid="sidebar">
      <SidebarHeader
        onNewChat={onNewChat}
        onQuizHistory={onQuizHistory}
        quizHistoryActive={quizHistoryActive}
        isAdmin={!!user?.is_admin}
        onAdmin={onAdmin}
      />

      <Separator className="mx-4" />

      {/* Session list */}
      <div className="px-4 pt-3 pb-1.5">
        <div className="flex items-center gap-1.5">
          <Clock className="h-3 w-3 text-muted-foreground/60" />
          <p className="text-[11px] font-semibold text-muted-foreground/70 uppercase tracking-widest">History</p>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-2">
        <div className="space-y-0.5 p-2" data-testid="session-list">
          {renderSessionList()}
        </div>
      </div>

      <SidebarFooter user={user} onLogout={onLogout} />
    </div>
  );
}
