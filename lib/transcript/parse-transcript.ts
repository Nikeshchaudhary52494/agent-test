export type ParsedMessage = {
  id: string;
  sender: "bot" | "user";
  message: string;
  /**
   * Present in some providers, but UI may choose
   * to hide it when missing or disabled.
   */
  timestamp?: string;
};

export type TranscriptTurn = {
  sender: "bot" | "user";
  message: string;
  timestamp?: string;
};

const BOT_LABELS = new Set([
  "agent",
  "assistant",
  "ai",
  "bot",
  "llm",
  "system",
]);

function normalizeSpeaker(raw: string): string {
  // Speaker labels can come wrapped like "['LLM" or "\"User\"" depending on provider.
  // Normalize aggressively so we can reliably classify bot vs user.
  return raw
    .trim()
    .replace(/^[\s"'[\]()`]+/g, "")
    .replace(/[\s"'[\]()`]+$/g, "")
    .toLowerCase();
}

function inferSenderFromSpeaker(speaker: string): "bot" | "user" {
  const s = normalizeSpeaker(speaker);
  return BOT_LABELS.has(s) ? "bot" : "user";
}

function isJsonArrayLike(text: string): boolean {
  const t = text.trim();
  return t.startsWith("[") && t.endsWith("]");
}

function safeJsonParse(text: string): unknown | undefined {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function isJsonStringLike(text: string): boolean {
  const t = text.trim();
  return t.length >= 2 && t.startsWith("\"") && t.endsWith("\"");
}

function unescapeCommon(text: string): string {
  // Many providers store the conversation as plain text containing literal
  // escape sequences (e.g. "\\nUser: ...\\nLLM: ..."). Convert those into
  // real newlines/tabs so the parser can split turns correctly.
  return text
    .replaceAll("\\r\\n", "\n")
    .replaceAll("\\n", "\n")
    .replaceAll("\\r", "\n")
    .replaceAll("\\t", "\t");
}

function coerceTranscriptText(rawTranscript: unknown): string {
  if (typeof rawTranscript !== "string") return "";
  const trimmed = rawTranscript.trim();
  if (!trimmed) return "";

  // Some providers send transcript as a JSON stringified string.
  // Example: "\"User: ...\\nLLM: ...\""
  if (isJsonStringLike(trimmed)) {
    const parsed = safeJsonParse(trimmed);
    if (typeof parsed === "string" && parsed.trim()) {
      return parsed;
    }
  }

  // Some providers send transcript as a JSON stringified array of strings.
  // Example: "[\"User: ...\\nLLM: ...\"]"
  if (isJsonArrayLike(trimmed)) {
    const parsed = safeJsonParse(trimmed);
    if (Array.isArray(parsed)) {
      const parts = parsed
        .map((p) => (typeof p === "string" ? p : ""))
        .filter(Boolean);
      if (parts.length) return parts.join("\n");
    }

    // Fallback: some providers use a non-JSON array-like string with single quotes:
    // Example: "['LLM: ...\\nUser: ...']"
    // Treat it as a single string element.
    const inner = trimmed.slice(1, -1).trim();
    if (inner) {
      const unwrapped = inner
        .replace(/^'+/, "")
        .replace(/'+$/, "")
        .replace(/^"+/, "")
        .replace(/"+$/, "");
      if (unwrapped.trim()) return unwrapped;
    }
  }

  // If it's plain text, still normalize literal escapes.
  return rawTranscript;
}

type Acc = {
  speaker: string;
  sender: "bot" | "user";
  lines: string[];
  timestamp?: string;
};

function flush(acc: Acc | null, out: ParsedMessage[]) {
  if (!acc) return;
  const message = acc.lines.join("\n").trim();
  if (!message) return;
  out.push({
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${out.length}-${Date.now()}`,
    sender: acc.sender,
    message,
    timestamp: acc.timestamp,
  });
}

/**
 * Parses a raw transcript into chat messages.
 *
 * Supports:
 * - Plain text with speaker prefixes (e.g. "User: ...", "LLM: ...", "Agent: ...")
 * - JSON-stringified arrays of strings containing the conversation.
 */
export function parseTranscript(rawTranscript: unknown): ParsedMessage[] {
  const text = unescapeCommon(coerceTranscriptText(rawTranscript));
  if (!text) return [];

  const lines = text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trimEnd());

  const out: ParsedMessage[] = [];
  let acc: Acc | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Format: "Speaker: message"
    // Allow leading wrappers like "['LLM:" or "\"User:" that appear in some provider payloads.
    const m = /^[\s"'[\]()`]*([^:]{1,64}):\s*(.*)$/.exec(trimmed);
    if (m) {
      const speaker = m[1].trim();
      const body = (m[2] ?? "").replace(/[\s"'[\]]+$/g, "");
      flush(acc, out);
      acc = {
        speaker,
        sender: inferSenderFromSpeaker(speaker),
        lines: body ? [body] : [],
      };
      continue;
    }

    // Continuation line (no speaker prefix): append to current message.
    if (!acc) {
      // If the transcript starts with an unlabeled line, treat it as user speech.
      // Many providers prepend the first user utterance without a "User:" label.
      acc = { speaker: "User", sender: "user", lines: [trimmed] };
    } else {
      acc.lines.push(trimmed);
    }
  }

  flush(acc, out);

  // If we couldn't parse into multiple messages, still return a single bubble.
  if (out.length === 0 && text.trim()) {
    return [
      {
        id:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `0-${Date.now()}`,
        sender: "bot",
        message: text.trim(),
      },
    ];
  }

  return out;
}

function normalizeForMatch(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}

function buildTurnsFromInteractions(interactions: unknown[]): TranscriptTurn[] {
  const turns: TranscriptTurn[] = [];

  for (const item of interactions) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const timestamp =
      typeof obj.time_of_call === "string" && obj.time_of_call.trim()
        ? obj.time_of_call.trim()
        : undefined;

    const user = typeof obj.user_query === "string" ? obj.user_query.trim() : "";
    const bot = typeof obj.bot_response === "string" ? obj.bot_response.trim() : "";

    // Omnidim interaction rows represent a user utterance followed by a bot response.
    // Keep this order so timestamps align with parsed transcript turns.
    if (user) turns.push({ sender: "user", message: user, timestamp });
    if (bot) turns.push({ sender: "bot", message: bot, timestamp });
  }

  return turns;
}

/**
 * Parses transcript and enriches timestamps from provider interactions[] (if present).
 * This does NOT change how messages are parsed; it only fills ParsedMessage.timestamp.
 */
export function parseTranscriptWithInteractions(
  rawTranscript: unknown,
  interactions: unknown[] | undefined
): ParsedMessage[] {
  const messages = parseTranscript(rawTranscript);
  if (!interactions || interactions.length === 0 || messages.length === 0) return messages;

  const turns = buildTurnsFromInteractions(interactions);
  if (turns.length === 0) return messages;

  let turnIdx = 0;
  for (const msg of messages) {
    // Find the next matching turn with same sender.
    while (turnIdx < turns.length && turns[turnIdx].sender !== msg.sender) turnIdx++;
    if (turnIdx >= turns.length) break;

    // Best-effort: if text is reasonably similar, attach timestamp and advance.
    const a = normalizeForMatch(msg.message);
    const b = normalizeForMatch(turns[turnIdx].message);
    if (a && b && (a === b || a.includes(b) || b.includes(a))) {
      msg.timestamp = turns[turnIdx].timestamp;
      turnIdx++;
      continue;
    }

    // If not similar, still attach the timestamp for that sender turn to preserve order.
    msg.timestamp = turns[turnIdx].timestamp;
    turnIdx++;
  }

  return messages;
}

