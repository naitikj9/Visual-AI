import { useState, useRef, useEffect } from "react";
import apiClient from "@/lib/api";
import {
  Send, Loader2, ZoomIn, Upload, BookOpen, ChevronDown, Code, Database, Brain, Cpu, Wifi, X,
  Mic, Check, Share2, FileDown, ListChecks,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import MessageBubble from "@/components/MessageBubble";
import ImageLightbox from "@/components/ImageLightbox";
import QuizView from "@/components/QuizView";
import PdfExportView from "@/components/PdfExportView";

const SUBJECT_ICONS = {
  general: BookOpen, dsa: Code, dbms: Database, ml: Brain, os: Cpu, cn: Wifi,
};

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
  // Voice input
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  // Feature panels
  const [quizOpen, setQuizOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [sharing, setSharing] = useState(false);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const fileRef = useRef(null);
  const exportRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const cancelledRef = useRef(false);
  const timerRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => { scrollToBottom(); }, [session?.messages]);

  useEffect(() => {
    setStagedImage(null);
    setPendingMsg(null);
    setTimeout(() => inputRef.current?.focus(), 300);
  }, [session?.id]);

  // --- Image handling ---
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

  // --- Voice input ---
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
      const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunksRef.current = [];
      cancelledRef.current = false;
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        clearInterval(timerRef.current);
        setRecording(false);
        setRecSeconds(0);
        if (cancelledRef.current) return;
        const blob = new Blob(chunksRef.current, { type: mime || "audio/webm" });
        if (blob.size < 800) {
          toast.error("Recording too short — try again");
          return;
        }
        setTranscribing(true);
        try {
          const fd = new FormData();
          fd.append("file", blob, "voice.webm");
          const res = await apiClient.post("/transcribe", fd);
          const text = (res.data.text || "").trim();
          if (text) {
            setQuestion((prev) => (prev ? prev + " " : "") + text);
          } else {
            toast.error("Couldn't hear anything — try again");
          }
        } catch (err) {
          toast.error(err.response?.data?.detail || "Transcription failed");
        } finally {
          setTranscribing(false);
          setTimeout(() => inputRef.current?.focus(), 100);
        }
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setRecording(true);
      setRecSeconds(0);
      timerRef.current = setInterval(() => setRecSeconds((s) => s + 1), 1000);
    } catch {
      toast.error("Microphone access denied — allow it in your browser settings");
    }
  };

  const stopRecording = (cancel = false) => {
    cancelledRef.current = cancel;
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== "inactive") mr.stop();
  };

  useEffect(() => () => {
    clearInterval(timerRef.current);
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== "inactive") { cancelledRef.current = true; mr.stop(); }
  }, []);

  // --- Share ---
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

  // --- Export PDF ---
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

  // --- Ask ---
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
  const SubjectIcon = SUBJECT_ICONS[currentSubject.id] || BookOpen;
  const hasContent = serverMessages.length > 0 || hasImage;

  const formatTimer = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div className="flex flex-col h-full overflow-hidden" data-testid="chat-interface">
      {/* Top bar — glass, subject + actions */}
      <div className="border-b bg-background/70 backdrop-blur-xl px-4 py-2 flex items-center justify-between gap-2" data-testid="chat-top-bar">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-full text-xs font-semibold" data-testid="subject-selector-btn">
              <SubjectIcon className="h-3.5 w-3.5 text-primary" />
              {currentSubject.name}
              <ChevronDown className="h-3 w-3 opacity-50" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56 max-h-80 overflow-y-auto rounded-xl" data-testid="subject-dropdown">
            {subjects.map((sub) => {
              const Icon = SUBJECT_ICONS[sub.id] || BookOpen;
              const isActive = sub.active !== false;
              return (
                <DropdownMenuItem
                  key={sub.id}
                  onClick={() => isActive && onUpdateSubject(session.id, sub.id)}
                  disabled={!isActive}
                  className={`rounded-lg ${session.subject === sub.id ? "bg-accent font-medium" : ""} ${!isActive ? "opacity-50 cursor-not-allowed" : ""}`}
                  data-testid={`subject-option-${sub.id}`}
                >
                  <div className="flex items-center gap-2.5 w-full">
                    <Icon className="h-4 w-4 text-muted-foreground" />
                    <div className="flex-1">
                      <p className="text-sm font-medium">{sub.name}</p>
                      <p className="text-[10px] text-muted-foreground">{sub.desc}</p>
                    </div>
                    {!isActive && <span className="text-[9px] text-muted-foreground/50 font-medium">Soon</span>}
                  </div>
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Right actions: Quiz / Share / Export */}
        <div className="flex items-center gap-1.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={() => hasContent ? setQuizOpen(true) : toast.error("Ask a question or upload an image first")}
                className="h-8 gap-1.5 rounded-full text-xs font-semibold transition-all duration-200 hover:border-primary/50 hover:text-primary"
                data-testid="quiz-btn"
              >
                <ListChecks className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Quiz Me</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Generate a quiz from this session</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={handleShare}
                disabled={sharing}
                className="h-8 gap-1.5 rounded-full text-xs font-semibold transition-all duration-200 hover:border-primary/50 hover:text-primary"
                data-testid="share-btn"
              >
                {sharing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Share2 className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">Share</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Copy a public share link</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportPdf}
                disabled={exporting}
                className="h-8 gap-1.5 rounded-full text-xs font-semibold transition-all duration-200 hover:border-primary/50 hover:text-primary"
                data-testid="export-pdf-btn"
              >
                {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">PDF</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Export chat as PDF</TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* Chat messages area */}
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

      {/* Bottom composer */}
      <div className="bg-gradient-to-t from-background via-background to-transparent pt-2" data-testid="input-area">
        <div className="max-w-3xl mx-auto px-3 md:px-4 pb-4">

          {stagedImage && (
            <div className="pt-1 pb-2 animate-fade-in-up" data-testid="staged-image-preview">
              <div className="inline-flex items-start gap-2 rounded-xl border bg-card p-2 shadow-sm">
                <img
                  src={stagedImage.dataUrl}
                  alt="Staged"
                  className="h-16 w-16 object-cover rounded-lg border"
                  data-testid="staged-image-thumb"
                />
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] text-muted-foreground">Image ready to send</span>
                  <button
                    onClick={() => setStagedImage(null)}
                    className="inline-flex items-center gap-1 text-[11px] text-destructive hover:text-destructive/80 transition-colors"
                    data-testid="remove-staged-image-btn"
                  >
                    <X className="h-3 w-3" /> Remove
                  </button>
                </div>
              </div>
            </div>
          )}

          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
            data-testid="file-input"
          />

          <form onSubmit={handleAsk} data-testid="ask-form">
            <div className={`flex items-center gap-1.5 rounded-2xl border bg-card px-3 shadow-sm transition-colors duration-200 input-glow ${recording ? "border-destructive/50 rec-ring" : "focus-within:border-primary/40"}`}>
              {recording ? (
                /* Recording state */
                <div className="flex items-center gap-3 flex-1 h-14 animate-fade-in" data-testid="recording-ui">
                  <span className="rec-dot h-3 w-3 rounded-full bg-destructive shrink-0" />
                  <span className="text-sm font-semibold tabular-nums text-destructive" data-testid="recording-timer">{formatTimer(recSeconds)}</span>
                  <div className="flex items-end gap-1 h-5">
                    <span className="wave-bar" /><span className="wave-bar" /><span className="wave-bar" /><span className="wave-bar" /><span className="wave-bar" />
                  </div>
                  <span className="text-xs text-muted-foreground hidden sm:block">Listening… speak your question</span>
                  <div className="flex-1" />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => stopRecording(true)}
                        className="p-2 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        data-testid="cancel-recording-btn"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>Cancel</TooltipContent>
                  </Tooltip>
                  <Button
                    type="button"
                    size="icon"
                    onClick={() => stopRecording(false)}
                    className="h-9 w-9 rounded-xl shrink-0 transition-transform duration-200 active:scale-90"
                    data-testid="stop-recording-btn"
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                </div>
              ) : transcribing ? (
                /* Transcribing state */
                <div className="flex items-center gap-3 flex-1 h-14 animate-fade-in" data-testid="transcribing-ui">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span className="text-sm text-muted-foreground">Transcribing your voice…</span>
                </div>
              ) : (
                /* Normal state */
                <>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        disabled={uploading}
                        className={`p-2 rounded-xl transition-colors ${stagedImage ? 'bg-accent text-primary' : 'hover:bg-muted text-muted-foreground hover:text-foreground'}`}
                        data-testid="inline-upload-btn"
                      >
                        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>{stagedImage || hasImage ? "Replace image" : "Attach image"}</TooltipContent>
                  </Tooltip>
                  <input
                    ref={inputRef}
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder={stagedImage ? "Ask about this image..." : (SUBJECT_PLACEHOLDERS[currentSubject.id] || "Type your question...")}
                    className="flex-1 h-14 bg-transparent text-sm placeholder:text-muted-foreground focus:outline-none"
                    data-testid="question-input"
                    autoFocus
                  />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={startRecording}
                        className="p-2 rounded-xl hover:bg-accent text-muted-foreground hover:text-primary transition-colors"
                        data-testid="voice-input-btn"
                      >
                        <Mic className="h-4 w-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>Ask with your voice</TooltipContent>
                  </Tooltip>
                  <Button
                    type="submit"
                    size="icon"
                    disabled={!question.trim() || sending}
                    className="h-9 w-9 rounded-xl shrink-0 transition-transform duration-200 active:scale-90"
                    data-testid="send-btn"
                  >
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </Button>
                </>
              )}
            </div>
          </form>
        </div>
      </div>

      {/* Lightbox */}
      {hasImage && imageSrc && (
        <ImageLightbox open={lightboxOpen} onClose={() => setLightboxOpen(false)} imageSrc={imageSrc} />
      )}

      {/* Quiz dialog */}
      <QuizView open={quizOpen} onClose={setQuizOpen} sessionId={session.id} />

      {/* Off-screen PDF export view */}
      {exporting && (
        <div style={{ position: "fixed", left: "-10000px", top: 0 }} aria-hidden="true">
          <PdfExportView session={session} subjectName={currentSubject.name} innerRef={exportRef} />
        </div>
      )}
    </div>
  );
}
