import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

export default function ImageLightbox({ open, onClose, imageSrc }) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-[90vw] md:max-w-4xl p-1.5 bg-card/95 backdrop-blur-xl border-border/50 shadow-2xl" data-testid="image-lightbox">
        <DialogTitle className="sr-only">Image Preview</DialogTitle>
        <DialogDescription className="sr-only">Full size preview of the uploaded image</DialogDescription>
        <div className="rounded-lg overflow-hidden bg-muted/20">
          <img
            src={imageSrc}
            alt="Full size preview"
            className="w-full h-auto max-h-[80vh] object-contain"
            data-testid="lightbox-image"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
