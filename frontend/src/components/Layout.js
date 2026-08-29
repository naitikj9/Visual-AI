import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "@/lib/api";
import Sidebar from "@/components/Sidebar";
import ChatInterface from "@/components/ChatInterface";
import EmptyState from "@/components/EmptyState";
import SubjectPicker from "@/components/SubjectPicker";
import QuizHistory from "@/components/QuizHistory";
import useSessions from "@/hooks/useSessions";
import { useAuth } from "@/contexts/AuthContext";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Menu, Loader2 } from "lucide-react";

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const {
    sessions,
    activeSessionId,
    setActiveSessionId,
    activeSession,
    loading,
    createSession,
    deleteSession,
    updateSubject,
    refreshSession,
  } = useSessions();
  const [subjects, setSubjects] = useState([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showQuizHistory, setShowQuizHistory] = useState(false);

  const fetchSubjects = useCallback(async () => {
    try {
      const res = await apiClient.get("/subjects");
      setSubjects(res.data);
    } catch {
      // non-blocking: subject list stays empty, chat still works
    }
  }, []);

  useEffect(() => {
    fetchSubjects();
  }, [fetchSubjects]);

  const startNewChat = async (subject) => {
    const created = await createSession(subject);
    if (created) {
      setShowQuizHistory(false);
      setMobileOpen(false);
    }
  };

  const renderMainContent = () => {
    if (showQuizHistory) return <QuizHistory onRevise={startNewChat} />;
    if (activeSession) {
      return (
        <ChatInterface
          session={activeSession}
          subjects={subjects}
          onRefresh={refreshSession}
          onUpdateSubject={updateSubject}
        />
      );
    }
    if (activeSessionId) {
      return (
        <div className="flex-1 flex items-center justify-center" data-testid="session-loading">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      );
    }
    return <EmptyState onNewChat={startNewChat} subjects={subjects} />;
  };

  const sidebarContent = (
    <Sidebar
      sessions={sessions}
      activeSessionId={activeSessionId}
      onSelect={(id) => {
        setActiveSessionId(id);
        setShowQuizHistory(false);
        setMobileOpen(false);
      }}
      onNewChat={() => setPickerOpen(true)}
      onDelete={deleteSession}
      loading={loading}
      user={user}
      onLogout={logout}
      onQuizHistory={() => {
        setShowQuizHistory(true);
        setActiveSessionId(null);
        setMobileOpen(false);
      }}
      quizHistoryActive={showQuizHistory}
      onAdmin={() => navigate("/admin")}
    />
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] h-screen overflow-hidden" data-testid="app-layout">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex flex-col border-r bg-[hsl(var(--sidebar-bg))]" data-testid="desktop-sidebar">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="p-0 w-[280px]" data-testid="mobile-sidebar-sheet">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          {sidebarContent}
        </SheetContent>
      </Sheet>

      {/* Subject picker dialog */}
      <SubjectPicker open={pickerOpen} onClose={setPickerOpen} onSelect={startNewChat} />

      {/* Main content */}
      <main className="flex flex-col h-full overflow-hidden" data-testid="main-content">
        {/* Mobile header */}
        <div className="flex md:hidden items-center gap-3 px-3 py-2.5 border-b bg-background/90 backdrop-blur-md">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-xl"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            data-testid="mobile-menu-btn"
          >
            <Menu className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-md bg-primary flex items-center justify-center">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/>
                <circle cx="12" cy="12" r="3"/>
              </svg>
            </div>
            <span className="font-display font-bold text-sm tracking-tight">Visual<span className="text-primary">AI</span></span>
          </div>
        </div>

        {renderMainContent()}
      </main>
    </div>
  );
}
