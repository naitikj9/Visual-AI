import { Send, Loader2, Upload, X, Mic, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import useVoiceRecorder from "@/hooks/useVoiceRecorder";

const SECONDS_PER_MINUTE = 60;
const FOCUS_DELAY_MS = 100;

function formatTimer(s) {
  return `${Math.floor(s / SECONDS_PER_MINUTE)}:${String(s % SECONDS_PER_MINUTE).padStart(2, "0")}`;
}

function RecordingBar({ seconds, onCancel, onConfirm }) {
  return (
    <div className="flex items-center gap-3 flex-1 h-14 animate-fade-in" data-testid="recording-ui">
      <span className="rec-dot h-3 w-3 rounded-full bg-destructive shrink-0" />
      <span className="text-sm font-semibold tabular-nums text-destructive" data-testid="recording-timer">{formatTimer(seconds)}</span>
      <div className="flex items-end gap-1 h-5">
        <span className="wave-bar" /><span className="wave-bar" /><span className="wave-bar" /><span className="wave-bar" /><span className="wave-bar" />
      </div>
      <span className="text-xs text-muted-foreground hidden sm:block">Listening… speak your question</span>
      <div className="flex-1" />
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={onCancel}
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
        onClick={onConfirm}
        className="h-9 w-9 rounded-xl shrink-0 transition-transform duration-200 active:scale-90"
        data-testid="stop-recording-btn"
      >
        <Check className="h-4 w-4" />
      </Button>
    </div>
  );
}

function TranscribingBar() {
  return (
    <div className="flex items-center gap-3 flex-1 h-14 animate-fade-in" data-testid="transcribing-ui">
      <Loader2 className="h-4 w-4 animate-spin text-primary" />
      <span className="text-sm text-muted-foreground">Transcribing your voice…</span>
    </div>
  );
}

function StagedImagePreview({ stagedImage, onRemove }) {
  return (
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
            onClick={onRemove}
            className="inline-flex items-center gap-1 text-[11px] text-destructive hover:text-destructive/80 transition-colors"
            data-testid="remove-staged-image-btn"
          >
            <X className="h-3 w-3" /> Remove
          </button>
        </div>
      </div>
    </div>
  );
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
  const { recording, transcribing, recSeconds, startRecording, stopRecording } = useVoiceRecorder((text) => {
    setQuestion((prev) => (prev ? prev + " " : "") + text);
    setTimeout(() => inputRef.current?.focus(), FOCUS_DELAY_MS);
  });

  const idle = !recording && !transcribing;

  return (
    <div className="bg-gradient-to-t from-background via-background to-transparent pt-2" data-testid="input-area">
      <div className="max-w-3xl mx-auto px-3 md:px-4 pb-4">
        {stagedImage && <StagedImagePreview stagedImage={stagedImage} onRemove={onRemoveStagedImage} />}

        <form onSubmit={onSubmit} data-testid="ask-form">
          <div className={`flex items-center gap-1.5 rounded-2xl border bg-card px-3 shadow-sm transition-colors duration-200 input-glow ${recording ? "border-destructive/50 rec-ring" : "focus-within:border-primary/40"}`}>
            {recording && (
              <RecordingBar
                seconds={recSeconds}
                onCancel={() => stopRecording(true)}
                onConfirm={() => stopRecording(false)}
              />
            )}
            {!recording && transcribing && <TranscribingBar />}
            {idle && (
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
