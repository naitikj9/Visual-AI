import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";

export default function MobileHeader({ onOpenMenu }) {
  return (
    <div className="flex md:hidden items-center gap-3 px-3 py-2.5 border-b bg-background/90 backdrop-blur-md">
      <Button
        variant="ghost"
        size="icon"
        className="h-9 w-9 rounded-xl"
        onClick={onOpenMenu}
        aria-label="Open menu"
        data-testid="mobile-menu-btn"
      >
        <Menu className="h-5 w-5" />
      </Button>
      <div className="flex items-center gap-2">
        <div className="h-6 w-6 rounded-md bg-primary flex items-center justify-center">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/>
            <circle cx="12" cy="12" r="3"/>
          </svg>
        </div>
        <span className="font-display font-bold text-sm tracking-tight">Visual<span className="text-primary">AI</span></span>
      </div>
    </div>
  );
}
