import { useState, useRef, useCallback } from "react";
import { Upload, ImageIcon, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const MAX_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function ImageUpload({ onUpload }) {
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const processFile = useCallback((file) => {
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
      const dataUrl = e.target.result;
      const base64 = dataUrl.split(",")[1];
      const mime = file.type;
      setPreview(dataUrl);
      setUploading(true);
      try {
        await onUpload(base64, mime);
      } catch {
        // error handled in parent
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  }, [onUpload]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) processFile(file);
  }, [processFile]);

  const handleChange = (e) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const clearPreview = () => {
    setPreview(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div data-testid="image-upload-zone">
      {preview ? (
        <div className="relative rounded-xl overflow-hidden border bg-muted/30 image-container">
          <img src={preview} alt="Preview" className="w-full max-h-[360px] object-contain" />
          {uploading && (
            <div className="absolute inset-0 bg-background/70 backdrop-blur-sm flex items-center justify-center">
              <div className="flex items-center gap-2.5 text-sm font-medium bg-card rounded-full px-5 py-2.5 shadow-lg border">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                Uploading...
              </div>
            </div>
          )}
          {!uploading && (
            <Button
              variant="secondary"
              size="icon"
              className="absolute top-3 right-3 rounded-full shadow-md h-8 w-8"
              onClick={clearPreview}
              aria-label="Remove image"
              data-testid="remove-preview-btn"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      ) : (
        <div
          className={`relative rounded-xl border-2 border-dashed p-8 md:p-10 text-center cursor-pointer transition-all duration-300 group ${
            dragging
              ? "drop-zone-active border-primary"
              : "border-border/70 hover:border-primary/30 hover:bg-primary/[0.02]"
          }`}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          data-testid="drop-zone"
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleChange}
            className="hidden"
            data-testid="file-input"
          />
          <div className="space-y-4">
            <div className={`mx-auto w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-300 ${
              dragging ? "bg-primary/10 scale-110" : "bg-muted group-hover:bg-primary/5"
            }`}>
              {dragging ? (
                <ImageIcon className="h-8 w-8 text-primary" />
              ) : (
                <Upload className="h-8 w-8 text-muted-foreground group-hover:text-primary/60 transition-colors duration-300" />
              )}
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground/80">
                {dragging ? "Drop your image here" : "Drop an image here or click to browse"}
              </p>
              <p className="text-xs text-muted-foreground mt-1.5">
                JPEG, PNG, or WebP &middot; Max 10MB
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
