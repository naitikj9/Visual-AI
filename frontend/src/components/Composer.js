import { useState, useRef, useEffect } from "react";
import apiClient from "@/lib/api";
import { Send, Loader2, Upload, X, Mic, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { toast } from "sonner";

function formatTimer(s) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function Composer({
  question,
  setQuestion,
  onSubmit,
  sending,
  uploading,
  stagedImage,
  onRemoveStagedImage,
  onPickFile,
  hasImage,
  placeholder,
  inputRef,
}) {
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const cancelledRef = useRef(false);
  const timerRef = useRef(null);

  const transcribeBlob = async (blob) => {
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

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
      const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunksRef.current = [];
      cancelledRef.current = false;
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = () => {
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
        transcribeBlob(blob);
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

  // Cleanup on unmount: stop timer and any live recording
  useEffect(() => () => {
    clearInterval(timerRef.current);
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== "inactive") {
      cancelledRef.current = true;
      mr.stop();
    }
  }, []);

  return (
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
                  onClick={onRemoveStagedImage}
                  className="inline-flex items-center gap-1 text-[11px] text-destructive hover:text-destructive/80 transition-colors"
                  data-testid="remove-staged-image-btn"
                >
                  <X className="h-3 w-3" /> Remove
                </button>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={onSubmit} data-testid="ask-form">
          <div className={`flex items-center gap-1.5 rounded-2xl border bg-card px-3 shadow-sm transition-colors duration-200 input-glow ${recording ? "border-destructive/50 rec-ring" : "focus-within:border-primary/40"}`}>
            {recording ? (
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
              <div className="flex items-center gap-3 flex-1 h-14 animate-fade-in" data-testid="transcribing-ui">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span className="text-sm text-muted-foreground">Transcribing your voice…</span>
              </div>
            ) : (
              <>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={onPickFile}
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
                  placeholder={placeholder}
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
  );
}
