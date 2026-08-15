import { useState, useRef, useEffect } from "react";
import apiClient from "@/lib/api";
import { ZoomIn } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import MessageBubble from "@/components/MessageBubble";
import ImageLightbox from "@/components/ImageLightbox";
import QuizView from "@/components/QuizView";
import PdfExportView from "@/components/PdfExportView";
import ChatTopBar, { SUBJECT_ICONS } from "@/components/ChatTopBar";
import Composer from "@/components/Composer";

const SUBJECT_PLACEHOLDERS = {
  general: "Ask any academic question...",
  dsa: "e.g. Explain binary search tree insertion...",
  dbms: "e.g. What is normalization in databases?...",
};

const MAX_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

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
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [stagedImage, setStagedImage] = useState(null);
  const [quizOpen, setQuizOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [sharing, setSharing] = useState(false);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const fileRef = useRef(null);
  const exportRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [session?.messages]);

  useEffect(() => {
    setStagedImage(null);
    setPendingMsg(null);
    setTimeout(() => inputRef.current?.focus(), 300);
  }, [session?.id]);

  const processFile = (file) => {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast.error("Please upload a JPEG, PNG, or WebP image");
      return;
    }
    if (file.size > MAX_SIZE) {
      toast.error("Image must be under 10MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = async (e) => {
      const fullDataUrl = e.target.result;
      const base64 = fullDataUrl.split(",")[1];
      setStagedImage({ dataUrl: fullDataUrl, base64, mime: file.type });
      setUploading(true);
      try {
        await apiClient.post(`/sessions/${session.id}/image`, {
          image_base64: base64,
          image_mime: file.type,
        });
        toast.success("Image attached — send a message to include it");
      } catch {
        toast.error("Failed to upload image");
        setStagedImage(null);
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    if (fileRef.current) fileRef.current.value = "";
  };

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

  const handleExportPdf = () => {
    if (!(session.messages || []).length) {
      toast.error("Nothing to export yet — ask a question first");
      return;
    }
    setExporting(true);
  };

  useEffect(() => {
    if (!exporting) return;
    const t = setTimeout(async () => {
      try {
        const html2pdf = (await import("html2pdf.js")).default;
        const filename = `${(session.title || "visualai-chat").replace(/[^a-z0-9 \-_]/gi, "").trim().slice(0, 60) || "visualai-chat"}.pdf`;
        await html2pdf()
          .set({
            margin: [10, 8],
            filename,
            image: { type: "jpeg", quality: 0.95 },
            html2canvas: { scale: 2, useCORS: true },
            jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
            pagebreak: { mode: ["css", "legacy"] },
          })
          .from(exportRef.current)
          .save();
        toast.success("PDF downloaded");
      } catch {
        toast.error("Failed to export PDF");
      } finally {
        setExporting(false);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [exporting, session]);

  const handleAsk = async (e) => {
    e.preventDefault();
    if (!question.trim() || sending) return;
    const q = question.trim();
    setQuestion("");
    setStagedImage(null);
    setPendingMsg({ id: "pending-" + Date.now(), role: "user", text: q });
    setSending(true);
    try {
      await apiClient.post(`/sessions/${session.id}/ask`, { text: q });
      await onRefresh();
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
  const showImageInChat = hasImage && !stagedImage && messages.length > 0;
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
        onExport={handleExportPdf}
        sharing={sharing}
        exporting={exporting}
      />

      <ScrollArea className="flex-1">
        <div className="max-w-3xl mx-auto p-4 md:p-6 space-y-5" aria-live="polite">
          {showImageInChat && (
            <div className="animate-fade-in-up" data-testid="chat-image-display">
              <div className="inline-block rounded-2xl overflow-hidden border bg-muted/30 cursor-pointer transition-shadow duration-200 hover:shadow-lg max-w-xs" onClick={() => setLightboxOpen(true)}>
                <img src={imageSrc} alt="Uploaded" className="max-h-52 object-contain" />
              </div>
              <div className="flex items-center gap-2 mt-1.5">
                <button onClick={() => setLightboxOpen(true)} className="text-[11px] text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1" data-testid="zoom-image-btn">
                  <ZoomIn className="h-3 w-3" /> View full size
                </button>
              </div>
            </div>
          )}

          {messages.length === 0 && !stagedImage && !hasImage && (
            <div className="text-center py-12 animate-fade-in-up" data-testid="ask-prompt">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-accent flex items-center justify-center mb-4">
                <SubjectIcon className="h-7 w-7 text-primary" />
              </div>
              <p className="font-display text-base font-bold text-foreground mb-1">{currentSubject.name} Tutor</p>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">
                Type your question, speak it with the mic, or attach an image for visual analysis.
              </p>
            </div>
          )}

          {messages.length > 0 && (
            <div className="space-y-6" data-testid="messages-container">
              {messages.map((msg, idx) => {
                const prev = messages[idx - 1];
                const isNewTurn = idx > 0 && msg.role === "user" && prev?.role === "assistant";
                return (
                  <div key={msg.id}>
                    {isNewTurn && (
                      <div className="my-6 flex items-center gap-3" data-testid="turn-separator">
                        <div className="flex-1 h-px bg-border/50" />
                        <span className="text-[10px] text-muted-foreground/40 font-medium uppercase tracking-widest">New Question</span>
                        <div className="flex-1 h-px bg-border/50" />
                      </div>
                    )}
                    <div className="animate-fade-in-up" style={{ animationDelay: `${Math.min(idx * 0.04, 0.32)}s` }}>
                      <MessageBubble message={msg} />
                    </div>
                  </div>
                );
              })}
              {sending && (
                <div className="flex items-start gap-3 animate-fade-in-up pt-4" data-testid="typing-indicator">
                  <div className="h-8 w-8 rounded-xl bg-accent flex items-center justify-center shrink-0 ring-1 ring-primary/10">
                    <SubjectIcon className="h-4 w-4 text-primary" />
                  </div>
                  <div className="bg-card rounded-2xl rounded-bl-md px-4 py-3 border border-border/60 shadow-sm">
                    <div className="flex items-center gap-1.5">
                      <div className="typing-dot h-2 w-2 rounded-full bg-primary/50" />
                      <div className="typing-dot h-2 w-2 rounded-full bg-primary/50" />
                      <div className="typing-dot h-2 w-2 rounded-full bg-primary/50" />
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      </ScrollArea>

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
        onRemoveStagedImage={() => setStagedImage(null)}
        onPickFile={() => fileRef.current?.click()}
        hasImage={hasImage}
        placeholder={stagedImage ? "Ask about this image..." : (SUBJECT_PLACEHOLDERS[currentSubject.id] || "Type your question...")}
        inputRef={inputRef}
      />

      {hasImage && imageSrc && (
        <ImageLightbox open={lightboxOpen} onClose={() => setLightboxOpen(false)} imageSrc={imageSrc} />
      )}

      <QuizView open={quizOpen} onClose={setQuizOpen} sessionId={session.id} />

      {exporting && (
        <div style={{ position: "fixed", left: "-10000px", top: 0 }} aria-hidden="true">
          <PdfExportView session={session} subjectName={currentSubject.name} innerRef={exportRef} />
        </div>
      )}
    </div>
  );
}
