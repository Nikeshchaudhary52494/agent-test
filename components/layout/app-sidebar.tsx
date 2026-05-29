"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import {
  TrendingUp,
  Users,
  Phone,
  Plug,
  LogOut,
  Mic,
  ChevronRight,
  Loader2,
  Bot,
  Settings,
  Megaphone,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";

const NAV_ITEMS = [
  { title: "Voice Agents", href: "/voice-agents", icon: Bot },
  { title: "Analytics", href: "/analytics", icon: TrendingUp },
  { title: "Bulk Campaigns", href: "/campaigns", icon: Megaphone },
  { title: "Call History", href: "/call-history", icon: Users },
  { title: "Phone Numbers", href: "/phone-numbers", icon: Phone },
] as const;

export function AppSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const supabase = createClient();
  const [user, setUser] = useState<User | null>(null);
  const [isLoadingUser, setIsLoadingUser] = useState(true);

  useEffect(() => {
    async function fetchUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUser(user);
      setIsLoadingUser(false);
    }
    fetchUser();
  }, [supabase.auth]);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        toast.error("Logout failed", { description: error.message });
      } else {
        router.push("/login?auth=logged-out");
      }
    } catch (error) {
      toast.error("An unexpected error occurred during logout");
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <Sidebar collapsible="icon" className="overflow-hidden border-r border-border/40 bg-zinc-50/50">
      {/* ── Brand ── */}
      <SidebarHeader className="h-14 px-4 py-0 justify-center">
        <div className="flex items-center gap-4 group-data-[collapsible=icon]:justify-center">
          <div className="flex flex-col leading-tight group-data-[collapsible=icon]:hidden">
            <span className="font-bold text-lg tracking-tight text-zinc-900">Thinkly</span>
            <span className="text-[9px] text-zinc-400 font-bold tracking-[0.1em] uppercase">Voice AI</span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarSeparator className="mx-0 w-full opacity-30" />

      {/* ── Navigation ── */}
      <SidebarContent className="py-3">
        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] uppercase tracking-widest text-muted-foreground/60 px-3 mb-1">
            Platform
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  pathname.startsWith(item.href + "/");

                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={item.title}
                      className={cn(
                        "h-9 gap-3 rounded-lg transition-all duration-200",
                        isActive
                          ? "bg-[#1DAFC6]/14 !text-foreground font-medium shadow-sm [&_svg]:!text-foreground"
                          : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
                      )}
                    >
                      <Link href={item.href}>
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0 transition-transform duration-200",
                            isActive && "text-foreground",
                          )}
                        />
                        <span className="text-xs">{item.title}</span>
                        {isActive && (
                          <ChevronRight className="ml-auto h-3 w-3 !text-foreground/60" />
                        )}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarSeparator className="mx-0 w-full opacity-30" />

      {/* ── Footer / Account ── */}
      <SidebarFooter className="p-4 pt-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="w-full h-14 rounded-xl border border-transparent hover:border-border/40 hover:bg-accent/40 transition-all duration-200 data-[state=open]:bg-accent/50 data-[state=open]:border-border/60 group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:justify-center px-2"
            >
              <div className="flex items-center gap-3 w-full px-1">
                {isLoadingUser ? (
                  <div className="flex items-center gap-3 w-full">
                    <Skeleton className="h-9 w-9 rounded-xl shrink-0" />
                    <div className="flex flex-col gap-1.5 flex-1 group-data-[collapsible=icon]:hidden">
                      <Skeleton className="h-3 w-20" />
                      <Skeleton className="h-2 w-28" />
                    </div>
                  </div>
                ) : user ? (
                  <>
                    <div className="relative shrink-0">
                      <Avatar className="h-9 w-9 shrink-0 rounded-xl ring-2 ring-background shadow-sm">
                        <AvatarFallback className="rounded-xl bg-gradient-to-br from-[#1DAFC6] to-[#16899a] text-white text-xs font-bold">
                          {user.email?.charAt(0).toUpperCase() || "U"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-background bg-emerald-500" />
                    </div>
                    <div className="flex flex-col items-start leading-tight min-w-0 group-data-[collapsible=icon]:hidden">
                      <span className="text-[13px] font-semibold truncate w-full text-left text-foreground">
                        {user.email?.split("@")[0]}
                      </span>
                      <span className="text-[10px] text-muted-foreground/70 truncate w-full text-left font-medium">
                        {user.email}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <Avatar className="h-9 w-9 shrink-0 rounded-xl">
                      <AvatarFallback className="rounded-xl bg-primary text-primary-foreground text-xs font-bold">
                        SK
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col items-start leading-tight min-w-0 group-data-[collapsible=icon]:hidden">
                      <span className="text-[13px] font-semibold truncate w-full text-left">Saksham</span>
                      <span className="text-[10px] text-muted-foreground truncate w-full text-left">
                        saksham@example.com
                      </span>
                    </div>
                  </>
                )}
                <div className="ml-auto p-1.5 rounded-lg bg-muted/40 group-data-[collapsible=icon]:hidden">
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 transition-transform duration-300 group-data-[state=open]:rotate-90" />
                </div>
              </div>
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-[240px] rounded-2xl p-2 border-border/40 shadow-2xl shadow-black/10 animate-in fade-in-0 zoom-in-95"
            side="right"
            align="end"
            sideOffset={12}
          >
            <div className="px-2 py-3 mb-1">
              <div className="flex items-center gap-3">
                <Avatar className="h-10 w-10 rounded-xl">
                  <AvatarFallback className="rounded-xl bg-gradient-to-br from-[#1DAFC6] to-[#16899a] text-white text-sm font-bold">
                    {user?.email?.charAt(0).toUpperCase() || "U"}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col leading-tight min-w-0">
                  <span className="text-sm font-bold text-foreground truncate">
                    {user?.email?.split("@")[0]}
                  </span>
                  <span className="text-[11px] text-muted-foreground truncate font-medium">
                    {user?.email}
                  </span>
                </div>
              </div>
            </div>
            
            <DropdownMenuSeparator className="bg-border/40 mx-1" />
            
            <div className="grid gap-1 py-1">
              <DropdownMenuItem asChild>
                <Link href="/settings" className="flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer hover:bg-accent/60 transition-colors">
                  <div className="p-1.5 rounded-lg bg-[#1DAFC6]/10 text-[#1DAFC6]">
                    <Settings className="h-4 w-4" />
                  </div>
                  <span className="text-[13px] font-medium">Account Settings</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/integrations" className="flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer hover:bg-accent/60 transition-colors">
                  <div className="p-1.5 rounded-lg bg-[#1DAFC6]/10 text-[#1DAFC6]">
                    <Plug className="h-4 w-4" />
                  </div>
                  <span className="text-[13px] font-medium">Integrations</span>
                </Link>
              </DropdownMenuItem>
            </div>
            
            <DropdownMenuSeparator className="bg-border/40 mx-1" />
            
            <DropdownMenuItem
              className="mt-1 flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive transition-colors"
              onClick={handleLogout}
              disabled={isLoggingOut}
            >
              <div className="p-1.5 rounded-lg bg-[#1DAFC6]/10 text-[#1DAFC6]">
                {isLoggingOut ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogOut className="h-4 w-4" />
                )}
              </div>
              <span className="text-[13px] font-bold">
                {isLoggingOut ? "Signing out..." : "Log out"}
              </span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
