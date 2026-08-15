import { useState, useEffect, useCallback } from "react";
import apiClient from "@/lib/api";
import Sidebar from "@/components/Sidebar";
import ChatInterface from "@/components/ChatInterface";
import EmptyState from "@/components/EmptyState";
import SubjectPicker from "@/components/SubjectPicker";
import QuizHistory from "@/components/QuizHistory";
import { useAuth } from "@/contexts/AuthContext";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";
import { toast } from "sonner";

export default function Layout() {
  const { user, logout } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showQuizHistory, setShowQuizHistory] = useState(false);

  const fetchSessions = useCallback(async () => {
    try {
      const res = await apiClient.get("/sessions");
      setSessions(res.data);
    } catch {
      toast.error("Failed to load sessions");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchSession = useCallback(async (id) => {
    try {
      const res = await apiClient.get(`/sessions/${id}`);
      setActiveSession(res.data);
    } catch {
      toast.error("Failed to load session");
    }
  }, []);

  const fetchSubjects = useCallback(async () => {
    try {
      const res = await apiClient.get("/subjects");
      setSubjects(res.data);
    } catch (err) {
      // non-blocking: subject list stays empty, chat still works
      console.error("Failed to load subjects:", err);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
    fetchSubjects();
  }, [fetchSessions, fetchSubjects]);

  useEffect(() => {
    if (activeSessionId) {
      fetchSession(activeSessionId);
    } else {
      setActiveSession(null);
    }
  }, [activeSessionId, fetchSession]);

  const createSession = async (subject) => {
    try {
      const res = await apiClient.post("/sessions", { title: "New Chat", subject });
      setSessions((prev) => [
        { id: res.data.id, title: res.data.title, subject: res.data.subject, has_image: false, message_count: 0, created_at: res.data.created_at, updated_at: res.data.updated_at },
        ...prev,
      ]);
      setActiveSessionId(res.data.id);
      setShowQuizHistory(false);
      setMobileOpen(false);
    } catch (err) {
      toast.error("Failed to create session");
    }
  };

  // "New Chat" button opens the subject picker
  const handleNewChat = () => {
    setPickerOpen(true);
  };

  // Subject selected from picker — create session
  const handleSubjectPicked = (subject) => {
    createSession(subject);
  };

  // Subject selected from empty state — create session directly
  const handleEmptyStateNewChat = (subject) => {
    createSession(subject);
  };

  const deleteSession = async (id) => {
    try {
      await apiClient.delete(`/sessions/${id}`);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (activeSessionId === id) {
        setActiveSessionId(null);
        setActiveSession(null);
      }
      toast.success("Chat deleted");
    } catch (err) {
      toast.error("Failed to delete session");
    }
  };

  const updateSubject = async (sessionId, subject) => {
    try {
      await apiClient.patch(`/sessions/${sessionId}/subject`, { subject });
      await fetchSession(sessionId);
      await fetchSessions();
      toast.success("Subject updated");
    } catch (err) {
      toast.error("Failed to update subject");
    }
  };

  const refreshSession = async () => {
    if (activeSessionId) {
      await fetchSession(activeSessionId);
      await fetchSessions();
    }
  };

  const renderMainContent = () => {
    if (showQuizHistory) return <QuizHistory onRevise={(subject) => createSession(subject)} />;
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
    return <EmptyState onNewChat={handleEmptyStateNewChat} subjects={subjects} />;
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
      onNewChat={handleNewChat}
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
      <SubjectPicker
        open={pickerOpen}
        onClose={setPickerOpen}
        onSelect={handleSubjectPicked}
      />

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
