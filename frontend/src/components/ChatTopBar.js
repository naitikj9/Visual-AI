import { BookOpen, ChevronDown, Code, Database, Brain, Cpu, Wifi, Share2, FileDown, ListChecks, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";

export const SUBJECT_ICONS = {
  general: BookOpen, dsa: Code, dbms: Database, ml: Brain, os: Cpu, cn: Wifi,
};

function ActionButton({ onClick, disabled, loading, icon: Icon, label, tooltip, testId }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          onClick={onClick}
          disabled={disabled}
          className="h-8 gap-1.5 rounded-full text-xs font-semibold transition-all duration-200 hover:border-primary/50 hover:text-primary"
          data-testid={testId}
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Icon className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{label}</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}

export default function ChatTopBar({ subjects, currentSubject, onSelectSubject, onQuiz, onShare, onExport, sharing, exporting }) {
  const SubjectIcon = SUBJECT_ICONS[currentSubject.id] || BookOpen;

  return (
    <div className="border-b bg-background/70 backdrop-blur-xl px-4 py-2 flex items-center justify-between gap-2" data-testid="chat-top-bar">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-full text-xs font-semibold" data-testid="subject-selector-btn">
            <SubjectIcon className="h-3.5 w-3.5 text-primary" />
            {currentSubject.name}
            <ChevronDown className="h-3 w-3 opacity-50" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56 max-h-80 overflow-y-auto rounded-xl" data-testid="subject-dropdown">
          {subjects.map((sub) => {
            const Icon = SUBJECT_ICONS[sub.id] || BookOpen;
            const isActive = sub.active !== false;
            return (
              <DropdownMenuItem
                key={sub.id}
                onClick={() => isActive && onSelectSubject(sub.id)}
                disabled={!isActive}
                className={`rounded-lg ${currentSubject.id === sub.id ? "bg-accent font-medium" : ""} ${!isActive ? "opacity-50 cursor-not-allowed" : ""}`}
                data-testid={`subject-option-${sub.id}`}
              >
                <div className="flex items-center gap-2.5 w-full">
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  <div className="flex-1">
                    <p className="text-sm font-medium">{sub.name}</p>
                    <p className="text-[10px] text-muted-foreground">{sub.desc}</p>
                  </div>
                  {!isActive && <span className="text-[9px] text-muted-foreground/50 font-medium">Soon</span>}
                </div>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>

      <div className="flex items-center gap-1.5">
        <ActionButton onClick={onQuiz} icon={ListChecks} label="Quiz Me" tooltip="Generate a quiz from this session" testId="quiz-btn" />
        <ActionButton onClick={onShare} disabled={sharing} loading={sharing} icon={Share2} label="Share" tooltip="Copy a public share link" testId="share-btn" />
        <ActionButton onClick={onExport} disabled={exporting} loading={exporting} icon={FileDown} label="PDF" tooltip="Export chat as PDF" testId="export-pdf-btn" />
      </div>
    </div>
  );
}
