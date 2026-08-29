import { useState, useRef } from "react";
import apiClient from "@/lib/api";
import { toast } from "sonner";

const MAX_IMAGE_SIZE_MB = 10;
const MAX_IMAGE_SIZE_BYTES = MAX_IMAGE_SIZE_MB * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function useImageAttachment(sessionId) {
  const [uploading, setUploading] = useState(false);
  const [stagedImage, setStagedImage] = useState(null);
  const fileRef = useRef(null);

  const processFile = (file) => {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast.error("Please upload a JPEG, PNG, or WebP image");
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      toast.error(`Image must be under ${MAX_IMAGE_SIZE_MB}MB`);
      return;
    }
    const reader = new FileReader();
    reader.onload = async (e) => {
      const fullDataUrl = e.target.result;
      const base64 = fullDataUrl.split(",")[1];
      setStagedImage({ dataUrl: fullDataUrl, base64, mime: file.type });
      setUploading(true);
      try {
        await apiClient.post(`/sessions/${sessionId}/image`, {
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

  return {
    uploading,
    stagedImage,
    fileRef,
    handleFileChange,
    pickFile: () => fileRef.current?.click(),
    clearStaged: () => setStagedImage(null),
  };
}
