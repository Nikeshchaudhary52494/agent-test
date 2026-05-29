import type { PhoneNumber } from "@/lib/types";
import type { OmnidimPhoneNumber } from "./types";

function parseExpiryDate(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  const [datePart, timePart] = value.trim().split(" ");
  if (!datePart || !timePart) {
    return null;
  }

  const [month, day, year] = datePart.split("/").map(Number);
  const [hour, minute, second] = timePart.split(":").map(Number);
  if (
    [month, day, year, hour, minute, second].some((part) => Number.isNaN(part))
  ) {
    return null;
  }

  return new Date(year, month - 1, day, hour, minute, second);
}

function mapPhoneType(number: OmnidimPhoneNumber): PhoneNumber["type"] {
  if (number.can_message) {
    return "Both";
  }

  // Thinkly is primarily an outbound platform. We only map as Inbound 
  // if explicitly labeled as such in the Omnidim dashboard.
  const name = typeof number.name === "string" ? number.name.toLowerCase() : "";
  if (name.includes("inbound")) {
    return "Inbound";
  }

  return "Outbound";
}

function mapPhoneStatus(number: OmnidimPhoneNumber): PhoneNumber["status"] {
  const expiryDate = parseExpiryDate(number.expiry_date);
  if (expiryDate && expiryDate.getTime() < Date.now()) {
    return "Inactive";
  }

  return "Active";
}

function mapPhoneLabel(number: OmnidimPhoneNumber): string {
  const name = typeof number.name === "string" ? number.name.trim() : "";
  const phone = typeof number.phone_number === "string" ? number.phone_number.trim() : "";

  if (name && name !== phone) {
    return name;
  }

  const location = typeof number.location === "string" ? number.location.trim() : "";
  const source = typeof number.number_source === "string" ? number.number_source.trim() : "";
  const provider = typeof number.number_provider === "string" ? number.number_provider.trim() : "";

  return [location, source || provider].filter(Boolean).join(" ") || "Omnidimension Number";
}

function mapAssignedAgents(
  number: OmnidimPhoneNumber,
  agentMap?: Map<string, { id: string; name: string }>
): {
  assignedAgentIds: string[];
  assignedAgentLabels: string[];
} {
  if (number.active_bot_id) {
    const omnidimId = String(number.active_bot_id);
    const platformAgent = agentMap?.get(omnidimId);

    if (platformAgent) {
      return {
        assignedAgentIds: [platformAgent.id],
        assignedAgentLabels: [platformAgent.name],
      };
    }

    return {
      assignedAgentIds: [omnidimId],
      assignedAgentLabels: [`Bot #${omnidimId}`],
    };
  }

  return {
    assignedAgentIds: [],
    assignedAgentLabels: [],
  };
}

export function mapOmnidimPhoneNumberToUi(
  number: OmnidimPhoneNumber,
  agentMap?: Map<string, { id: string; name: string }>
): PhoneNumber | null {
  const phone = typeof number.phone_number === "string" ? number.phone_number.trim() : "";
  if (!phone) {
    return null;
  }

  const assignedAgents = mapAssignedAgents(number, agentMap);

  return {
    id: String(number.id),
    number: phone,
    label: mapPhoneLabel(number),
    type: mapPhoneType(number),
    status: mapPhoneStatus(number),
    assignedAgentIds: assignedAgents.assignedAgentIds,
    assignedAgentLabels: assignedAgents.assignedAgentLabels,
    monthlyMinutes: 0,
    healthScore: typeof number.health_score === "number" ? number.health_score : (Number(number.health_score) || 0),
  };
}

export function summarizePhoneNumbers(numbers: PhoneNumber[]) {
  const total = numbers.length;
  const active = numbers.filter((number) => number.status === "Active").length;
  const inbound = numbers.filter((number) => number.type === "Inbound").length;
  const outbound = numbers.filter((number) => number.type === "Outbound").length;
  const totalMinutes = numbers.reduce((sum, number) => sum + number.monthlyMinutes, 0);

  return {
    total,
    active,
    inbound,
    outbound,
    totalMinutes,
  };
}
