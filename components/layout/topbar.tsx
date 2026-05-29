"use client";

import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Plus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { TOPBAR_ACTIONS } from "@/lib/constants";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { WalletDropdown } from "./wallet-dropdown";

const PAGE_TITLES: Record<string, string> = {
  "/analytics": "Analytics",
  "/campaigns": "Bulk Campaigns",
  "/call-history": "Call History",
  "/phone-numbers": "Phone Numbers",
  "/integrations": "Integrations",
  "/voice-agents": "Voice Agents",
  "/settings": "Settings",
};

export function Topbar() {
  const pathname = usePathname();

  // Match the most specific route first
  const matchedTitle = Object.entries(PAGE_TITLES)
    .sort((a, b) => b[0].length - a[0].length)
    .find(([route]) => pathname === route || pathname.startsWith(route + "/"))?.[1];

  // Dynamic fallback: extract the first segment if no mapping found
  const fallbackTitle = pathname === "/" 
    ? "Overview" 
    : pathname.split("/")[1]?.replace(/-/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()) || "Overview";

  const title = matchedTitle ?? fallbackTitle;

  const action =
    Object.entries(TOPBAR_ACTIONS)
      .sort((a, b) => b[0].length - a[0].length)
      .find(
        ([route]) => pathname === route || pathname.startsWith(route + "/"),
      )?.[1] ?? null;

  function handleAction() {
    if (!action || action.disabled) return;
    toast.success(action.toastMsg, {
      description: "Feature coming soon — stay tuned!",
      duration: 3000,
    });
  }

  const actionButton = action && (
    <Button
      size="sm"
      disabled={action.disabled}
      className={`gap-2 shrink-0 bg-black text-white hover:bg-black hover:text-white cursor-pointer dark:bg-white dark:text-black dark:hover:bg-white dark:hover:text-black border-0 shadow-sm ${
        action.disabled ? "opacity-50 cursor-not-allowed pointer-events-none" : ""
      }`}
      onClick={handleAction}
    >
      <Plus className="h-3.5 w-3.5" />
      {action.label}
    </Button>
  );

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border/50 bg-background/80 backdrop-blur-md px-4">
      <SidebarTrigger className="text-muted-foreground hover:text-foreground -ml-1" />

      {/* Spacer to push actions to the right */}
      <div className="flex-1" />

      {/* Context-aware action */}
      <div className="flex items-center gap-3">
        <WalletDropdown />
        {action && action.disabled ? (
          <TooltipProvider>
            <Tooltip delayDuration={0}>
              <TooltipTrigger asChild>
                <div className="cursor-not-allowed">
                  {actionButton}
                </div>
              </TooltipTrigger>
              <TooltipContent align="end">
                <p>{action.disabledMsg}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : (
          actionButton
        )}
      </div>
    </header>
  );
}
