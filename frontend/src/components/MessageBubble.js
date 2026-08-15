import { useState, useCallback } from "react";
import { User, Bot, Copy, Check, CodeXml, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneLight, oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import { useTheme } from "@/contexts/ThemeContext";

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = useCallback((e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [text]);

  return (
    <span
      role="button"
      tabIndex={0}
      onClick={handleCopy}
      onKeyDown={(e) => e.key === "Enter" && handleCopy(e)}
      className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
      data-testid="copy-code-btn"
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {copied ? "Copied" : "Copy"}
    </span>
  );
}

function CodeBlock({ inline, className, children, ...props }) {
  const [expanded, setExpanded] = useState(false);
  const { theme } = useTheme();
  const match = /language-(\w+)/.exec(className || "");
  const codeText = String(children).replace(/\n$/, "");

  if (!inline && (match || codeText.includes("\n"))) {
    const lang = match ? match[1] : "text";
    return (
      <div className="rounded-lg border border-border/80 overflow-hidden my-3 shadow-sm" data-testid="code-block">
        {/* Collapsed: show a button to reveal code */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center justify-between w-full px-3.5 py-2.5 bg-muted/60 hover:bg-muted/80 transition-colors text-left"
          data-testid="toggle-code-btn"
        >
          <div className="flex items-center gap-2">
            <CodeXml className="h-3.5 w-3.5 text-primary" />
            <span className="text-[12px] font-semibold text-foreground/80">{lang.toUpperCase()} Code</span>
          </div>
          <div className="flex items-center gap-2">
            {expanded && <CopyButton text={codeText} />}
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            )}
          </div>
        </button>

        {/* Expanded: show syntax-highlighted code */}
        {expanded && (
          <SyntaxHighlighter
            style={theme === "dark" ? oneDark : oneLight}
            language={lang}
            PreTag="div"
            customStyle={{
              margin: 0,
              padding: "0.875rem 1rem",
              fontSize: "0.82rem",
              lineHeight: 1.6,
              background: theme === "dark" ? "hsl(240 4% 8%)" : "hsl(210 40% 98.5%)",
              borderRadius: 0,
              borderTop: "1px solid hsl(var(--border))",
            }}
            codeTagProps={{ style: { fontFamily: "'JetBrains Mono', monospace" } }}
            {...props}
          >
            {codeText}
          </SyntaxHighlighter>
        )}
      </div>
    );
  }

  return <code className={className} {...props}>{children}</code>;
}

export default function MessageBubble({ message }) {
  const isUser = message.role === "user";

  return (
    <div
      className={cn("flex gap-3", isUser ? "justify-end" : "justify-start")}
      data-testid={`message-${message.id}`}
    >
      {!isUser && (
        <div className="h-8 w-8 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 mt-0.5 ring-1 ring-primary/5">
          <Bot className="h-4 w-4 text-primary" />
        </div>
      )}

      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
          isUser
            ? "bg-primary text-primary-foreground rounded-br-md shadow-sm shadow-primary/10"
            : "bg-card text-foreground rounded-bl-md border border-border/60 shadow-sm"
        )}
        data-testid={`message-bubble-${message.role}`}
      >
        {isUser ? (
          <p className="leading-relaxed">{message.text}</p>
        ) : (
          <div className="ai-message-content">
            <ReactMarkdown
              components={{
                code: CodeBlock,
                h1: ({ children }) => <h1 className="font-bold text-base mt-4 mb-1.5">{children}</h1>,
                h2: ({ children }) => <h2 className="font-semibold text-[0.94rem] mt-4 mb-1.5">{children}</h2>,
                h3: ({ children }) => <h3 className="font-semibold text-sm mt-3 mb-1">{children}</h3>,
                p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                ul: ({ children }) => <ul className="pl-5 mb-2 list-disc space-y-0.5">{children}</ul>,
                ol: ({ children }) => <ol className="pl-5 mb-2 list-decimal space-y-0.5">{children}</ol>,
                li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                hr: () => <hr className="my-3 border-border/40" />,
                table: ({ children }) => (
                  <div className="overflow-x-auto my-3">
                    <table className="min-w-full text-xs border border-border/60 rounded-lg overflow-hidden">{children}</table>
                  </div>
                ),
                th: ({ children }) => <th className="px-3 py-2 bg-muted/50 text-left font-semibold border-b border-border/60">{children}</th>,
                td: ({ children }) => <td className="px-3 py-2 border-b border-border/30">{children}</td>,
              }}
            >
              {message.text}
            </ReactMarkdown>
          </div>
        )}
      </div>

      {isUser && (
        <div className="h-8 w-8 rounded-xl bg-foreground/[0.06] flex items-center justify-center shrink-0 mt-0.5 ring-1 ring-foreground/5">
          <User className="h-4 w-4 text-foreground/60" />
        </div>
      )}
    </div>
  );
}
