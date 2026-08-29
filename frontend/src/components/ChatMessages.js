import { useState } from "react";
import { ZoomIn } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import MessageBubble from "@/components/MessageBubble";
import ImageLightbox from "@/components/ImageLightbox";

function TypingIndicator({ SubjectIcon }) {
  return (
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
  );
}

export default function ChatMessages({ messages, sending, SubjectIcon, subjectName, imageSrc, showImage, showEmptyPrompt, endRef }) {
  const [lightboxOpen, setLightboxOpen] = useState(false);

  return (
    <ScrollArea className="flex-1">
      <div className="max-w-3xl mx-auto p-4 md:p-6 space-y-5" aria-live="polite">
        {showImage && (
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

        {showEmptyPrompt && (
          <div className="text-center py-12 animate-fade-in-up" data-testid="ask-prompt">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-accent flex items-center justify-center mb-4">
              <SubjectIcon className="h-7 w-7 text-primary" />
            </div>
            <p className="font-display text-base font-bold text-foreground mb-1">{subjectName} Tutor</p>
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
            {sending && <TypingIndicator SubjectIcon={SubjectIcon} />}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {imageSrc && (
        <ImageLightbox open={lightboxOpen} onClose={() => setLightboxOpen(false)} imageSrc={imageSrc} />
      )}
    </ScrollArea>
  );
}
