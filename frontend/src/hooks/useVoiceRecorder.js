import { useState, useRef, useEffect } from "react";
import apiClient from "@/lib/api";
import { toast } from "sonner";

const MIN_AUDIO_BLOB_BYTES = 800;
const TIMER_TICK_MS = 1000;

function buildRecordingBlob(chunks, mime) {
  const blob = new Blob(chunks, { type: mime || "audio/webm" });
  return blob.size >= MIN_AUDIO_BLOB_BYTES ? blob : null;
}

export default function useVoiceRecorder(onTranscribed) {
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const cancelledRef = useRef(false);
  const timerRef = useRef(null);
  const onTranscribedRef = useRef(onTranscribed);
  onTranscribedRef.current = onTranscribed;

  const transcribeBlob = async (blob) => {
    setTranscribing(true);
    try {
      const fd = new FormData();
      fd.append("file", blob, "voice.webm");
      const res = await apiClient.post("/transcribe", fd);
      const text = (res.data.text || "").trim();
      if (text) {
        onTranscribedRef.current(text);
      } else {
        toast.error("Couldn't hear anything — try again");
      }
    } catch (err) {
      toast.error(err.response?.data?.detail || "Transcription failed");
    } finally {
      setTranscribing(false);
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
        const blob = buildRecordingBlob(chunksRef.current, mime);
        if (!blob) {
          toast.error("Recording too short — try again");
          return;
        }
        transcribeBlob(blob);
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setRecording(true);
      setRecSeconds(0);
      timerRef.current = setInterval(() => setRecSeconds((s) => s + 1), TIMER_TICK_MS);
    } catch {
      toast.error("Microphone access denied — allow it in your browser settings");
    }
  };

  const stopRecording = (cancel = false) => {
    cancelledRef.current = cancel;
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== "inactive") mr.stop();
  };

  // Cleanup on unmount: stop timer and any live recording (refs are stable, no deps needed)
  useEffect(() => () => {
    clearInterval(timerRef.current);
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== "inactive") {
      cancelledRef.current = true;
      mr.stop();
    }
  }, []);

  return { recording, transcribing, recSeconds, startRecording, stopRecording };
}
