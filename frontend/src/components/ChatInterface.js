import { useState, useRef, useEffect } from "react";
import apiClient from "@/lib/api";
import { Send, Loader2, ZoomIn, Upload, BookOpen, ChevronDown, Code, Database, Brain, Cpu, Wifi, X } from "lucide-react";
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

export default function ChatInterface({ session, subjects, onRefresh, onUpdateSubject }) {
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [pendingMsg, setPendingMsg] = useState(null); // optimistic user message
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  // Staged image: preview near input, not yet shown in chat
  const [stagedImage, setStagedImage] = useState(null); // { dataUrl, base64, mime }
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const fileRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => { scrollToBottom(); }, [session?.messages]);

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
      // Stage locally for preview near input
      setStagedImage({ dataUrl: fullDataUrl, base64, mime: file.type });
      // Upload to backend so AI can reference it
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

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    if (file) processFile(file);
  };

  const removeStagedImage = () => {
    setStagedImage(null);
  };

  const handleAsk = async (e) => {
    e.preventDefault();
    if (!question.trim() || sending) return;
    const q = question.trim();
    setQuestion("");
    setStagedImage(null);
    // Show user message in chat immediately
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
  // Combine server messages with the optimistic pending user message
  const messages = pendingMsg ? [...serverMessages, pendingMsg] : serverMessages;
  const imageSrc = hasImage ? `data:${session.image_mime || 'image/jpeg'};base64,${session.image_base64}` : null;
  // Show image in chat only after a message has been sent (no staged preview)
  const showImageInChat = hasImage && !stagedImage && messages.length > 0;
  const currentSubject = subjects.find(s => s.id === session.subject) || { id: "dsa", name: "DSA" };
  const SubjectIcon = SUBJECT_ICONS[currentSubject.id] || BookOpen;

  return (
    <div className="flex flex-col h-full overflow-hidden" data-testid="chat-interface">
      {/* Top bar — subject only */}
      <div className="border-b bg-background/90 backdrop-blur-sm px-4 py-2 flex items-center gap-3" data-testid="chat-top-bar">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-lg text-xs font-semibold" data-testid="subject-selector-btn">
              <SubjectIcon className="h-3.5 w-3.5" />
              {currentSubject.name}
              <ChevronDown className="h-3 w-3 opacity-50" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56 max-h-80 overflow-y-auto" data-testid="subject-dropdown">
            {subjects.map((sub) => {
              const Icon = SUBJECT_ICONS[sub.id] || BookOpen;
              const isActive = sub.active !== false;
              return (
                <DropdownMenuItem
                  key={sub.id}
                  onClick={() => isActive && onUpdateSubject(session.id, sub.id)}
                  disabled={!isActive}
                  className={`${session.subject === sub.id ? "bg-primary/5 font-medium" : ""} ${!isActive ? "opacity-50 cursor-not-allowed" : ""}`}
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
      </div>

      {/* Chat messages area */}
      <ScrollArea className="flex-1">
        <div className="max-w-3xl mx-auto p-4 md:p-6 space-y-5">
          {/* Image shown in chat ONLY after user has sent a message */}
          {showImageInChat && (
            <div className="animate-fade-in-up" data-testid="chat-image-display">
              <div className="inline-block rounded-xl overflow-hidden border bg-muted/30 cursor-pointer transition-all duration-200 hover:shadow-lg max-w-xs" onClick={() => setLightboxOpen(true)}>
                <img src={imageSrc} alt="Uploaded" className="max-h-52 object-contain" />
              </div>
              <div className="flex items-center gap-2 mt-1.5">
                <button onClick={() => setLightboxOpen(true)} className="text-[11px] text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1" data-testid="zoom-image-btn">
                  <ZoomIn className="h-3 w-3" /> View full size
                </button>
              </div>
            </div>
          )}

          {/* Welcome prompt */}
          {messages.length === 0 && !stagedImage && !hasImage && (
            <div className="text-center py-12 animate-fade-in-up" data-testid="ask-prompt">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                <SubjectIcon className="h-7 w-7 text-primary" />
              </div>
              <p className="text-base font-semibold text-foreground mb-1">{currentSubject.name} Tutor</p>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">
                Type your question below to begin. You may also attach an image for visual analysis.
              </p>
            </div>
          )}

          {/* Messages */}
          {messages.length > 0 && (
            <div className="space-y-6" data-testid="messages-container">
              {messages.map((msg, idx) => {
                const prev = messages[idx - 1];
                // Add a visual separator when a new user question starts after an AI response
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
                  <div className="h-8 w-8 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 ring-1 ring-primary/5">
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

      {/* Bottom section: staged image preview + input */}
      <div className="border-t bg-background" data-testid="input-area">
        <div className="max-w-3xl mx-auto px-3 md:px-4">

          {/* Staged image thumbnail preview near input */}
          {stagedImage && (
            <div className="pt-3 pb-1 animate-fade-in-up" data-testid="staged-image-preview">
              <div className="inline-flex items-start gap-2 rounded-lg border bg-muted/30 p-2">
                <img
                  src={stagedImage.dataUrl}
                  alt="Staged"
                  className="h-16 w-16 object-cover rounded-md border"
                  data-testid="staged-image-thumb"
                />
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] text-muted-foreground">Image ready to send</span>
                  <button
                    onClick={removeStagedImage}
                    className="inline-flex items-center gap-1 text-[11px] text-destructive hover:text-destructive/80 transition-colors"
                    data-testid="remove-staged-image-btn"
                  >
                    <X className="h-3 w-3" /> Remove
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Hidden file input */}
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
            data-testid="file-input"
          />

          {/* Input bar */}
          <form onSubmit={handleAsk} className="py-3" data-testid="ask-form">
            <div className="flex items-center gap-2 rounded-xl border bg-background px-3 transition-all duration-200 input-glow focus-within:border-primary/40">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    className={`p-1.5 rounded-lg transition-colors ${stagedImage ? 'bg-primary/10 text-primary' : 'hover:bg-muted text-muted-foreground hover:text-foreground'}`}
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
                className="flex-1 h-12 bg-transparent text-sm placeholder:text-muted-foreground focus:outline-none"
                data-testid="question-input"
                autoFocus
              />
              <Button
                type="submit"
                size="icon"
                disabled={!question.trim() || sending}
                className="h-9 w-9 rounded-lg shrink-0 transition-all duration-200 active:scale-90"
                data-testid="send-btn"
              >
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
          </form>
        </div>
      </div>

      {/* Lightbox */}
      {hasImage && imageSrc && (
        <ImageLightbox open={lightboxOpen} onClose={() => setLightboxOpen(false)} imageSrc={imageSrc} />
      )}
    </div>
  );
}
