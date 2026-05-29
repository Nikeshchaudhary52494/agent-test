/**
 * Field mapping & transformation layer between Omnidimension call logs
 * and the existing Supabase schema + LeadJob frontend type.
 *
 * All functions are pure (no I/O) — easy to unit test.
 */
import type { OmnidimCallLog, OmnidimExtractedVariable } from "./types";
import type {
  LeadJob,
  CallStepDetail,
  LeadStepDetail,
  StepStatus,
} from "@/lib/types";

// ─────────────────────────────────────────────────────────
// Status mappings
// ─────────────────────────────────────────────────────────

/** Maps Omnidimension call status → leads.status (DB enum) */
export function mapToLeadStatus(
  omnidimStatus: string | undefined,
): "queued" | "calling" | "completed" | "failed" | "pending" {
  switch ((omnidimStatus ?? "").toLowerCase()) {
    case "completed":
    case "call_completed":
      return "completed";
    case "failed":
    case "call_failed":
    case "error":
      return "failed";
    case "no_answer":
    case "voicemail":
    case "voicemail_detected":
      return "pending";
    case "in_progress":
    case "ongoing":
      return "calling";
    case "queued":
    case "initiated":
      return "queued";
    default:
      return "pending";
  }
}

/** Maps Omnidimension call status → lead_activities.status (DB enum) */
export function mapToActivityStatus(
  omnidimStatus: string | undefined,
):
  | "pending"
  | "queued"
  | "in_progress"
  | "completed"
  | "failed"
  | "skipped"
  | "calling"
  | "no_answer"
  | "voicemail" {
  switch ((omnidimStatus ?? "").toLowerCase()) {
    case "completed":
    case "call_completed":
      return "completed";
    case "failed":
    case "call_failed":
    case "error":
      return "failed";
    case "in_progress":
    case "ongoing":
    case "call_started":
      return "calling";
    case "no_answer":
      return "no_answer";
    case "voicemail":
    case "voicemail_detected":
      return "voicemail";
    case "queued":
    case "initiated":
      return "queued";
    default:
      return "completed";
  }
}

// ─────────────────────────────────────────────────────────
// Phone normalization
// ─────────────────────────────────────────────────────────

/** Best-effort E.164 normalisation (adds +91 if 10 digits, or +1 if not already prefixed) */
export function normalizePhone(raw: string | undefined): string {
  if (!raw) return "";
  // Strip spaces, dashes, parens
  const stripped = raw.replace(/[\s\-().]/g, "");
  if (stripped.startsWith("+")) return stripped;
  if (stripped.length === 10) return `+91${stripped}`; // India default
  return `+${stripped}`;
}

// ─────────────────────────────────────────────────────────
// Field extraction helpers
// ─────────────────────────────────────────────────────────

/** Extract a value from extracted_variables — handles both object map and array formats */
export function getExtracted(
  vars: OmnidimExtractedVariable[] | Record<string, unknown> | undefined,
  key: string,
): string | null {
  if (!vars) return null;

  // Object shape: { "Customer Name": "Heena Arora", ... }
  if (!Array.isArray(vars)) {
    const lowerKey = key.toLowerCase();
    for (const [k, v] of Object.entries(vars)) {
      if (k.toLowerCase() === lowerKey && v && v !== "Not provided") {
        return String(v);
      }
    }
    return null;
  }

  // Array shape: [{ key: "Customer Name", value: "Heena Arora" }, ...]
  const found = vars.find((v) => v.key.toLowerCase() === key.toLowerCase());
  return found?.value && found.value !== "Not provided" ? found.value : null;
}

/** Resolve the phone number from possible field variants in a call log.
 * Falls back to a unique synthetic key if no real phone is present,
 * so every call is stored (not silently dropped).
 */
export function resolvePhone(call: OmnidimCallLog): string {
  const direction = (call.call_direction as string | undefined)?.toLowerCase();

  // For outbound calls: to_number is the customer's phone
  // For inbound calls: from_number is the customer's phone
  const candidates: (string | undefined)[] =
    direction === "inbound"
      ? [
          call.from_number as string,
          call.to_number as string,
          call.phone_number as string,
        ]
      : [
          call.to_number as string,
          call.from_number as string,
          call.phone_number as string,
        ];

  // Also check the generic phone field
  candidates.push(call.phone as string | undefined);

  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== "string") continue;
    const stripped = candidate.replace(/[\s\-().]/g, "");
    // Must look like a phone number: digits, +, and at least 7 chars
    if (/^[\d+]{7,15}$/.test(stripped)) {
      return normalizePhone(candidate);
    }
  }

  // No real phone found — use a synthetic unique key derived from the call ID.
  // This ensures the call is still stored (1 contact per call), not silently skipped.
  const callId = call.call_id ?? call.id ?? call.request_id;
  return `omnidim_${callId}`;
}

/** Resolve the contact name from extracted variables or fallback fields */
export function resolveContactName(call: OmnidimCallLog): string {
  const fromVars =
    getExtracted(call.extracted_variables, "Customer Name") ??
    getExtracted(call.extracted_variables, "customer name");
  if (fromVars) return fromVars;
  // Fallback to any name field on the call object
  return (
    (call.user_name as string | undefined) ??
    (call.contact_name as string | undefined) ??
    (call.customer_name as string | undefined) ??
    (call.name as string | undefined) ??
    "Unknown"
  );
}

/** Resolve agent name from extracted variables or call field */
export function resolveAgentName(call: OmnidimCallLog): string | null {
  const fromVars =
    getExtracted(call.extracted_variables, "Agent Name") ??
    getExtracted(call.extracted_variables, "agent name");
  return (
    fromVars ??
    (call.bot_name as string | undefined) ??
    (call.agent_name as string | undefined) ??
    null
  );
}

/** Resolve the transcript (field name varies by API version) */
export function resolveTranscript(call: OmnidimCallLog): string {
  const raw =
    (call.call_conversation as string | undefined) ??
    (call.transcript as string | undefined) ??
    (call.full_conversation as string | undefined) ??
    "";

  if (!raw) return "";

  return raw
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/LLM:\s*/gi, "Agent: ")
    .replace(/User:\s*/gi, "User: ")
    .replace(/^\n+/, "") // Remove leading newlines
    .trim();
}

/** Resolve the summary */
export function resolveSummary(call: OmnidimCallLog): string {
  return (
    (call.sentiment_analysis_details as string | undefined) ??
    (call.summary as string | undefined) ??
    (call.call_summary as string | undefined) ??
    ""
  );
}

/** Resolve duration in seconds */
export function resolveDuration(call: OmnidimCallLog): number {
  if (call.call_duration_in_seconds !== undefined) {
    return Math.floor(call.call_duration_in_seconds);
  }

  if (typeof call.call_duration === "number") return Math.floor(call.call_duration);
  if (typeof call.call_duration === "string") return Math.floor(parseFloat(call.call_duration));
  
  return 0;
}

/** Format duration seconds → "Xm Ys" display string */
export function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds === undefined || seconds === 0) return "—";
  // Use Math.ceil to match audio player rounding and ensure consistent billing
  const totalSeconds = Math.ceil(seconds);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}m ${s}s`;
}

/** Resolve the call's unique identifier for idempotency */
export function resolveCallId(call: OmnidimCallLog): string {
  return String(
    call.call_id ?? call.id ?? `omnidim_${Date.now()}_${Math.random()}`,
  );
}

/** Resolve call status from possible field variants */
export function resolveStatus(call: OmnidimCallLog): string {
  return (
    (call.call_status as string | undefined) ??
    (call.status as string | undefined) ??
    "completed"
  );
}

/** Resolve start time as ISO string */
export function resolveStartTime(call: OmnidimCallLog): string | null {
  return (
    (call.time_of_call as string | undefined) ??
    (call.start_time as string | undefined) ??
    (call.created_at as string | undefined) ??
    null
  );
}

/** Resolve end time as ISO string */
export function resolveEndTime(call: OmnidimCallLog): string | null {
  return (
    (call.end_time as string | undefined) ??
    (call.updated_at as string | undefined) ??
    null
  );
}

// ─────────────────────────────────────────────────────────
// LeadJob mapper (for the frontend shape)
// ─────────────────────────────────────────────────────────

/**
 * Maps a raw Omnidimension call log into the LeadJob shape
 * expected by the existing UI components.
 */
export function mapOmnidimCallToLeadJob(call: OmnidimCallLog): LeadJob {
  const omnidimStatus = resolveStatus(call);
  const leadStatus = mapToLeadStatus(omnidimStatus);
  const duration = resolveDuration(call);
  const transcript = resolveTranscript(call);
  const callId = resolveCallId(call);
  const startTime = resolveStartTime(call);

  // Map call step
  const callStep: CallStepDetail = {
    status: leadStatus as StepStatus,
    timestamp: startTime
      ? new Date(startTime).toLocaleString("en-IN", {
          timeZone: "Asia/Kolkata",
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : undefined,
    duration:
      formatDuration(duration) !== "—" ? formatDuration(duration) : undefined,
    transcript: transcript || undefined,
  };

  // Post-call steps — default to skipped/pending based on overall status
  const postCallStatus: StepStatus =
    leadStatus === "completed"
      ? "completed"
      : leadStatus === "failed"
        ? "skipped"
        : "pending";

  const postCallStep: LeadStepDetail = { status: postCallStatus };

  // lastUpdated — human-relative format
  const endTime = resolveEndTime(call);
  const lastUpdatedRaw = endTime ?? startTime;
  const lastUpdated = lastUpdatedRaw
    ? formatRelativeTime(new Date(lastUpdatedRaw))
    : "unknown";

  return {
    id: callId,
    name: resolveContactName(call),
    phone: resolvePhone(call),
    source: "Omnidimension",
    agentId:
      typeof call.agent_id !== "undefined" ? String(call.agent_id) : undefined,
    agentLabel: resolveAgentName(call) ?? undefined,
    lastUpdated,
    call: callStep,
    crm: { ...postCallStep },
    whatsapp: { ...postCallStep },
    email: { ...postCallStep },
    rawMetadata: {
      omnidim_call_id: callId,
      omnidim_agent_id: call.agent_id,
      summary: resolveSummary(call),
      sentiment: (call.sentiment ?? call.call_sentiment) as string | undefined,
      extracted_info: call.extracted_info ?? {},
      recording_url: call.recording_url,
    },
  };
}

// ─────────────────────────────────────────────────────────
// Relative time helper
// ─────────────────────────────────────────────────────────

function formatRelativeTime(date: Date): string {
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days = Math.floor(diff / 86_400_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (hours < 24) return `${hours} hr ago`;
  return `${days} day${days > 1 ? "s" : ""} ago`;
}
