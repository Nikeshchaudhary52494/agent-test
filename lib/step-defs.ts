import { PhoneCall, Database, MessageCircle, Mail, Hash } from "lucide-react";

export const STEP_DEFS = [
  { key: "call" as const,     label: "Call",      icon: PhoneCall     },
  { key: "crm" as const,      label: "CRM Save",  icon: Database      },
  { key: "whatsapp" as const, label: "WhatsApp",  icon: MessageCircle },
  { key: "email" as const,    label: "Email",     icon: Mail          },
];
