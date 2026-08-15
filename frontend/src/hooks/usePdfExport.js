import { useState, useRef, useEffect } from "react";
import { toast } from "sonner";

const EXPORT_RENDER_DELAY_MS = 400;
const MAX_FILENAME_LENGTH = 60;
const PDF_OPTIONS = {
  margin: [10, 8],
  image: { type: "jpeg", quality: 0.95 },
  html2canvas: { scale: 2, useCORS: true },
  jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
  pagebreak: { mode: ["css", "legacy"] },
};

function buildFilename(title) {
  const clean = (title || "visualai-chat").replace(/[^a-z0-9 \-_]/gi, "").trim().slice(0, MAX_FILENAME_LENGTH);
  return `${clean || "visualai-chat"}.pdf`;
}

export default function usePdfExport(session) {
  const [exporting, setExporting] = useState(false);
  const exportRef = useRef(null);

  const exportPdf = () => {
    if (!(session.messages || []).length) {
      toast.error("Nothing to export yet — ask a question first");
      return;
    }
    setExporting(true);
  };

  useEffect(() => {
    if (!exporting) return;
    const timer = setTimeout(async () => {
      try {
        const html2pdf = (await import("html2pdf.js")).default;
        await html2pdf()
          .set({ ...PDF_OPTIONS, filename: buildFilename(session.title) })
          .from(exportRef.current)
          .save();
        toast.success("PDF downloaded");
      } catch (err) {
        console.error("PDF export failed:", err);
        toast.error("Failed to export PDF");
      } finally {
        setExporting(false);
      }
    }, EXPORT_RENDER_DELAY_MS);
    return () => clearTimeout(timer);
  }, [exporting, session.title]);

  return { exporting, exportRef, exportPdf };
}
