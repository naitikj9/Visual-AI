import { useState, useEffect, useCallback, useRef } from "react";
import apiClient from "@/lib/api";
import { toast } from "sonner";

export default function useSessions() {
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const activeIdRef = useRef(null);
  activeIdRef.current = activeSessionId;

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
      // Guard against stale responses after the user switched sessions mid-flight
      if (activeIdRef.current === id) setActiveSession(res.data);
    } catch {
      toast.error("Failed to load session");
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  useEffect(() => {
    if (activeSessionId) {
      // Drop the previous session's view immediately so it never flashes while the new one loads
      setActiveSession((prev) => (prev?.id === activeSessionId ? prev : null));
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
      return res.data;
    } catch {
      toast.error("Failed to create session");
      return null;
    }
  };

  const deleteSession = async (id) => {
    try {
      await apiClient.delete(`/sessions/${id}`);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (activeIdRef.current === id) {
        setActiveSessionId(null);
        setActiveSession(null);
      }
      toast.success("Chat deleted");
    } catch {
      toast.error("Failed to delete session");
    }
  };

  const updateSubject = async (sessionId, subject) => {
    try {
      await apiClient.patch(`/sessions/${sessionId}/subject`, { subject });
      await fetchSession(sessionId);
      await fetchSessions();
      toast.success("Subject updated");
    } catch {
      toast.error("Failed to update session");
    }
  };

  const refreshSession = async (originSessionId) => {
    const targetId = originSessionId ?? activeIdRef.current;
    if (!targetId) return;
    // Only refresh the view if the originating session is still the active one
    if (targetId === activeIdRef.current) await fetchSession(targetId);
    await fetchSessions();
  };

  return {
    sessions,
    activeSessionId,
    setActiveSessionId,
    activeSession,
    loading,
    createSession,
    deleteSession,
    updateSubject,
    refreshSession,
  };
}
