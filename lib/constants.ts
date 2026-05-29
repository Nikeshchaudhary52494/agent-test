import type {
  FunnelStepData,
  Integration,
  IntegrationStats,
} from "./types";

/* ─── Navigation ─────────────────────────────────────────── */
export const NAV_ITEMS = [
  { title: "Voice Agents",  href: "/voice-agents",  icon: "Mic" },
  { title: "Leads Log",     href: "/call-history",         icon: "Users" },
  { title: "Phone Numbers", href: "/phone-numbers", icon: "Phone" },
  { title: "Integrations",  href: "/integrations",  icon: "Plug" },
  { title: "Settings",      href: "/settings",      icon: "Settings" },
] as const;

export const TOPBAR_ACTIONS: Record<string, { label: string; toastMsg: string; disabled?: boolean; disabledMsg?: string } | null> = {
  "/voice-agents":  null,
  "/phone-numbers": null,
  "/integrations":  null,
  "/settings":      null,
};

/* ─── Conversion Funnel (Mock - To be migrated to API) ─── */
export const FUNNEL_STEPS: FunnelStepData[] = [
  { label: "Leads Imported",   count: 847, icon: "FileDown",       color: "text-violet-400",  bg: "bg-violet-400/10" },
  { label: "Calls Completed",  count: 623, dropOff: 26.4, icon: "PhoneCall",  color: "text-blue-400",    bg: "bg-blue-400/10"   },
  { label: "CRM Saved",        count: 580, dropOff: 6.9,  icon: "Database",   color: "text-emerald-400", bg: "bg-emerald-400/10" },
  { label: "WhatsApp Sent",    count: 541, dropOff: 6.7,  icon: "MessageCircle", color: "text-green-400", bg: "bg-green-400/10" },
];

/* ─── Integration Success Stats (Mock - To be migrated to API) ─── */
export const INTEGRATION_STATS: IntegrationStats[] = [
  { name: "CRM",       icon: "Database",       attempts: 623, successes: 580, failures: 43, color: "text-emerald-400", bg: "bg-emerald-400/10" },
  { name: "WhatsApp",  icon: "MessageCircle",  attempts: 580, successes: 541, failures: 39, color: "text-green-400",   bg: "bg-green-400/10"   },
  { name: "Email",     icon: "Mail",           attempts: 541, successes: 498, failures: 43, color: "text-blue-400",    bg: "bg-blue-400/10"    },
  { name: "Slack",     icon: "Hash",           attempts: 498, successes: 462, failures: 36, color: "text-violet-400",  bg: "bg-violet-400/10"  },
];

/* ─── Integrations Catalog ───────────────────────────────── */
export const INTEGRATIONS: Integration[] = [
  { id: "1", name: "Email",         description: "Receive alert notifications directly to your inbox",    category: "Alerts",      connected: false, icon: "Mail"        },
  { id: "2", name: "Slack",         description: "Team notifications and real-time call alerts",          category: "Messaging",   connected: true,  icon: "MessageSquare" },
  { id: "3", name: "HubSpot",       description: "Sync leads and contacts to your CRM automatically",    category: "CRM",         connected: true,  icon: "Users"         },
  { id: "4", name: "Salesforce",    description: "Enterprise CRM integration for lead management",        category: "CRM",         connected: false, icon: "Building2"     },
  { id: "5", name: "Teams",         description: "Microsoft Teams communication and alert sync",          category: "Messaging",   connected: false, icon: "MessageSquare" },
  { id: "6", name: "CRM Webhook",   description: "Push completed call data and AI insights to any CRM in real time", category: "Data Export", connected: false, icon: "Webhook" },
];
