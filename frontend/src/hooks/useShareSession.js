import { useState } from "react";
import apiClient from "@/lib/api";
import { toast } from "sonner";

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

export default function useShareSession(sessionId) {
  const [sharing, setSharing] = useState(false);

  const share = async () => {
    setSharing(true);
    try {
      const res = await apiClient.post(`/sessions/${sessionId}/share`);
      const link = `${window.location.origin}/share/${res.data.share_id}`;
      await copyToClipboard(link);
      toast.success("Share link copied to clipboard", { description: link });
    } catch {
      toast.error("Failed to create share link");
    } finally {
      setSharing(false);
    }
  };

  return { sharing, share };
}
