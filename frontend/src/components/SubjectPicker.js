import { Code, Database } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const SUBJECT_OPTIONS = [
  { id: "dsa", name: "DSA", desc: "Data Structures & Algorithms", icon: Code },
  { id: "dbms", name: "DBMS", desc: "Database Management Systems", icon: Database },
];

export default function SubjectPicker({ open, onClose, onSelect }) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden" data-testid="subject-picker-dialog">
        <div className="px-6 pt-6 pb-2">
          <DialogTitle className="text-lg font-bold" style={{ fontFamily: 'Manrope, sans-serif' }} data-testid="subject-picker-title">
            Choose a Subject
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground mt-1">
            Select the subject you would like to study.
          </DialogDescription>
        </div>
        <div className="px-6 pb-6 pt-3 flex gap-3">
          {SUBJECT_OPTIONS.map((sub) => {
            const Icon = sub.icon;
            return (
              <button
                key={sub.id}
                onClick={() => {
                  onSelect(sub.id);
                  onClose(false);
                }}
                className="flex-1 group flex flex-col items-center gap-3 rounded-xl border-2 border-border bg-card p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:border-primary/40 active:scale-95"
                data-testid={`pick-subject-${sub.id}`}
              >
                <div className="h-11 w-11 rounded-xl bg-primary/10 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-all duration-200">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="text-center">
                  <p className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">{sub.name}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{sub.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
