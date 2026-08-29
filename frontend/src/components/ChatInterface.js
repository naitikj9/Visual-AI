import { useState, useRef, useEffect } from "react";
import apiClient from "@/lib/api";
import { toast } from "sonner";
import QuizView from "@/components/QuizView";
import PdfExportView from "@/components/PdfExportView";
import ChatTopBar, { SUBJECT_ICONS } from "@/components/ChatTopBar";
import ChatMessages from "@/components/ChatMessages";
import Composer from "@/components/Composer";
import usePdfExport from "@/hooks/usePdfExport";
import useImageAttachment from "@/hooks/useImageAttachment";

const SUBJECT_PLACEHOLDERS = {
  general: "Ask any academic question...",
  dsa: "e.g. Explain binary search tree insertion...",
  dbms: "e.g. What is normalization in databases?...",
};

function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text);
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.left = "-9999px";
  document.body.appendChild(ta);
  ta.select();
  document.execCommand("copy");
  document.body.removeChild(ta);
  return Promise.resolve();
}

export default function ChatInterface({ session, subjects, onRefresh, onUpdateSubject }) {
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [pendingMsg, setPendingMsg] = useState(null);
  const [quizOpen, setQuizOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const { exporting, exportRef, exportPdf } = usePdfExport(session);
  const { uploading, stagedImage, fileRef, handleFileChange, pickFile, clearStaged } = useImageAttachment(session.id);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [session?.messages]);

  useEffect(() => {
    clearStaged();
    setPendingMsg(null);
    setTimeout(() => inputRef.current?.focus(), 300);
    // clearStaged is a stable hook helper; re-run only on session change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id]);

  const handleShare = async () => {
    setSharing(true);
    try {
      const res = await apiClient.post(`/sessions/${session.id}/share`);
      const link = `${window.location.origin}/share/${res.data.share_id}`;
      await copyToClipboard(link);
      toast.success("Share link copied to clipboard", { description: link });
    } catch {
      toast.error("Failed to create share link");
    } finally {
      setSharing(false);
    }
  };

  const handleAsk = async (e) => {
    e.preventDefault();
    if (!question.trim() || sending) return;
    const q = question.trim();
    const originSessionId = session.id;
    setQuestion("");
    clearStaged();
    setPendingMsg({ id: "pending-" + Date.now(), role: "user", text: q });
    setSending(true);
    try {
      await apiClient.post(`/sessions/${originSessionId}/ask`, { text: q });
      await onRefresh(originSessionId);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to get response");
    } finally {
      setPendingMsg(null);
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const hasImage = !!session.image_base64;
  const serverMessages = session.messages || [];
  const messages = pendingMsg ? [...serverMessages, pendingMsg] : serverMessages;
  const imageSrc = hasImage ? `data:${session.image_mime || 'image/jpeg'};base64,${session.image_base64}` : null;
  const currentSubject = subjects.find(s => s.id === session.subject) || { id: "dsa", name: "DSA" };
  const SubjectIcon = SUBJECT_ICONS[currentSubject.id] || SUBJECT_ICONS.general;
  const hasContent = serverMessages.length > 0 || hasImage;

  return (
    <div className="flex flex-col h-full overflow-hidden" data-testid="chat-interface">
      <ChatTopBar
        subjects={subjects}
        currentSubject={currentSubject}
        onSelectSubject={(id) => onUpdateSubject(session.id, id)}
        onQuiz={() => hasContent ? setQuizOpen(true) : toast.error("Ask a question or upload an image first")}
        onShare={handleShare}
        onExport={exportPdf}
        sharing={sharing}
        exporting={exporting}
      />

      <ChatMessages
        messages={messages}
        sending={sending}
        SubjectIcon={SubjectIcon}
        subjectName={currentSubject.name}
        imageSrc={imageSrc}
        showImage={hasImage && !stagedImage && messages.length > 0}
        showEmptyPrompt={messages.length === 0 && !stagedImage && !hasImage}
        endRef={messagesEndRef}
      />

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        className="hidden"
        data-testid="file-input"
      />

      <Composer
        question={question}
        setQuestion={setQuestion}
        onSubmit={handleAsk}
        sending={sending}
        uploading={uploading}
        stagedImage={stagedImage}
        onRemoveStagedImage={clearStaged}
        onPickFile={pickFile}
        hasImage={hasImage}
        placeholder={stagedImage ? "Ask about this image..." : (SUBJECT_PLACEHOLDERS[currentSubject.id] || "Type your question...")}
        inputRef={inputRef}
      />

      <QuizView open={quizOpen} onClose={setQuizOpen} sessionId={session.id} />

      {exporting && (
        <div style={{ position: "fixed", left: "-10000px", top: 0 }} aria-hidden="true">
          <PdfExportView session={session} subjectName={currentSubject.name} innerRef={exportRef} />
        </div>
      )}
    </div>
  );
}
