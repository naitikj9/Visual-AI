import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import apiClient from "@/lib/api";
import MessageBubble from "@/components/MessageBubble";
import { Loader2, GraduationCap, ArrowRight, Link2Off } from "lucide-react";

const SUBJECT_NAMES = { general: "General", dsa: "DSA", dbms: "DBMS", ml: "ML", os: "OS", cn: "CN" };

function CenteredLoader() {
  return (
    <div className="h-screen flex items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
    </div>
  );
}

function SharedNotFound() {
  return (
    <div className="h-screen flex flex-col items-center justify-center gap-4 p-6" data-testid="shared-not-found">
      <div className="h-14 w-14 rounded-2xl bg-muted flex items-center justify-center">
        <Link2Off className="h-7 w-7 text-muted-foreground" />
      </div>
      <p className="font-display text-lg font-bold">This shared link doesn't exist</p>
      <p className="text-sm text-muted-foreground">It may have been removed or the link is incorrect.</p>
      <Link to="/" className="text-primary text-sm font-semibold hover:underline inline-flex items-center gap-1">
        Go to VisualAI <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}

function SharedHeader() {
  return (
    <header className="sticky top-0 z-10 border-b bg-background/70 backdrop-blur-xl">
      <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-primary flex items-center justify-center shadow-sm shadow-primary/20">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/>
              <circle cx="12" cy="12" r="3"/>
            </svg>
          </div>
          <span className="font-display font-bold text-sm tracking-tight">
            Visual<span className="text-primary">AI</span>
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60 bg-muted px-2 py-0.5 rounded-full ml-1">
            Shared
          </span>
        </div>
        <Link
          to="/"
          className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
          data-testid="shared-cta-link"
        >
          Try VisualAI <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </header>
  );
}

export default function SharedView() {
  const { shareId } = useParams();
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    apiClient
      .get(`/shared/${shareId}`)
      .then((res) => {
        setSession(res.data);
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  }, [shareId]);

  if (status === "loading") return <CenteredLoader />;
  if (status === "error") return <SharedNotFound />;

  const imageSrc = session.image_base64
    ? `data:${session.image_mime || "image/jpeg"};base64,${session.image_base64}`
    : null;

  return (
    <div className="min-h-screen bg-background" data-testid="shared-view">
      <SharedHeader />

      <main className="max-w-3xl mx-auto px-4 py-8">
        {/* Session info */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider bg-accent text-accent-foreground px-2.5 py-1 rounded-full">
              <GraduationCap className="h-3 w-3" />
              {SUBJECT_NAMES[session.subject] || session.subject}
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-balance" data-testid="shared-title">
            {session.title}
          </h1>
        </div>

        {imageSrc && (
          <div className="mb-8">
            <div className="inline-block rounded-2xl overflow-hidden border bg-muted/30 max-w-sm">
              <img src={imageSrc} alt="Study material" className="max-h-64 object-contain" data-testid="shared-image" />
            </div>
          </div>
        )}

        <div className="space-y-6" data-testid="shared-messages">
          {(session.messages || []).map((msg) => (
            <MessageBubble key={msg.id} message={msg} />
          ))}
        </div>

        <footer className="mt-14 pt-6 border-t text-center">
          <p className="text-xs text-muted-foreground">
            This is a read-only shared session from{" "}
            <Link to="/" className="text-primary font-semibold hover:underline">VisualAI</Link>
            {" "}— your personal AI tutor.
          </p>
        </footer>
      </main>
    </div>
  );
}
