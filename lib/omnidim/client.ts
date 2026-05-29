/**
 * Server-only Omnidimension API client.
 * This file must NEVER be imported in client components — it uses secret env vars.
 */
import type {
  OmnidimCallLog,
  OmnidimCallLogsResponse,
  OmnidimPhoneNumber,
  OmnidimPhoneNumbersResponse,
  OmnidimBulkCallRequest,
  OmnidimBulkCallResponse,
  OmnidimCreateAgentRequest,
  OmnidimUpdateAgentRequest,
  OmnidimAgent,
} from "./types";

export interface OmnidimAgentsResponse {
  bots?: OmnidimAgent[];
  [key: string]: unknown;
}

const BASE_URL = process.env.OMNIDIM_BASE_URL ?? "https://backend.omnidim.io";
const API_KEY = process.env.OMNIDIM_API_KEY;

if (!API_KEY) {
  // Warn at module load time so it's obvious in server logs
  console.warn("[omnidim/client] OMNIDIM_API_KEY is not set — API calls will fail.");
}

function headers(): Record<string, string> {
  const apiKey = process.env.OMNIDIM_API_KEY;
  return {
    "Content-Type": "application/json",
    "Accept": "application/json",
    Authorization: `Bearer ${apiKey}`,
    "X-Api-Key": apiKey ?? "",
  };
}

/**
 * Fetch all call logs for a given agent, paginating through all pages.
 * Returns a flat array of call log objects.
 */
export async function fetchAgentCallLogs(
  agentId: string | number,
  opts: { pageSize?: number; maxPages?: number } = {}
): Promise<OmnidimCallLog[]> {
  const pageSize = opts.pageSize ?? 50;
  const maxPages = opts.maxPages ?? 20; // safety ceiling: max 1000 calls per sync

  const allCalls: OmnidimCallLog[] = [];
  let pageNo = 1;
  let hasMore = true;

  while (hasMore && pageNo <= maxPages) {
    const url = `${BASE_URL}/api/v1/calls/logs?pageno=${pageNo}&pagesize=${pageSize}&agentid=${agentId}`;

    let res: Response;
    try {
      res = await fetch(url, {
        method: "GET",
        headers: headers(),
        // Revalidate on every server request — not cached
        cache: "no-store",
      });
    } catch (err) {
      throw new Error(`[omnidim] Network error fetching call logs: ${String(err)}`);
    }

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(
        `[omnidim] Call logs API error ${res.status} ${res.statusText}: ${body}`
      );
    }

    const json: OmnidimCallLogsResponse = await res.json();

    // The API may return results under different keys — handle all variants
    const page: OmnidimCallLog[] =
      Array.isArray(json.call_log_data) ? json.call_log_data :
        Array.isArray(json.data) ? json.data :
          Array.isArray(json.results) ? json.results :
            Array.isArray(json.calls) ? json.calls :
              Array.isArray(json) ? (json as unknown as OmnidimCallLog[]) :
                [];

    allCalls.push(...page);

    // Stop if we got fewer results than requested (last page)
    hasMore = page.length === pageSize;
    pageNo++;
  }

  return allCalls;
}

export async function fetchPhoneNumbers(
  opts: { page?: number; pageSize?: number } = {}
): Promise<OmnidimPhoneNumber[]> {
  const page = opts.page ?? 1;
  const pageSize = opts.pageSize ?? 100;
  const url = `${BASE_URL}/api/v1/phone_number/list?page=${page}&page_size=${pageSize}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "GET",
      headers: headers(),
      cache: "no-store",
    });
  } catch (err) {
    throw new Error(`[omnidim] Network error fetching phone numbers: ${String(err)}`);
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `[omnidim] Phone numbers API error ${res.status} ${res.statusText}: ${body}`
    );
  }

  const json: OmnidimPhoneNumbersResponse = await res.json();

  if (Array.isArray(json.phone_numbers)) {
    return json.phone_numbers;
  }

  if (Array.isArray(json.data)) {
    return json.data;
  }

  if (Array.isArray(json.results)) {
    return json.results;
  }

  if (Array.isArray(json)) {
    return json as unknown as OmnidimPhoneNumber[];
  }

  return [];
}

/**
 * Assign an AI agent/bot to a specific phone number in Omnidimension.
 */
export async function assignAgentToPhoneNumber(
  phoneNumberId: string | number,
  agentId: string | number
): Promise<{ success: boolean; message?: string }> {
  const url = `${BASE_URL}/api/v1/phone_number/attach`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        Authorization: `Bearer ${process.env.OMNIDIM_API_KEY}`,
        "X-Api-Key": process.env.OMNIDIM_API_KEY ?? "",
      },
      body: JSON.stringify({
        phone_number_id: Number(phoneNumberId),
        agent_id: Number(agentId),
      }),
      cache: "no-store",
    });
  } catch (err) {
    throw new Error(`[omnidim] Network error assigning agent to phone number: ${String(err)}`);
  }

  const json = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(json.message ?? `[omnidim] Agent assignment failed (${res.status})`);
  }

  return { success: true, ...json };
}

/**
 * Fetch all agents/bots from the Omnidimension API.
 */
export async function fetchAgents(): Promise<OmnidimAgent[]> {
  const url = `${BASE_URL}/api/v1/agents`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "GET",
      headers: headers(),
      cache: "no-store",
    });
  } catch (err) {
    throw new Error(`[omnidim] Network error fetching agents: ${String(err)}`);
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `[omnidim] Agents list API error ${res.status} ${res.statusText}: ${body}`
    );
  }

  const json: OmnidimAgentsResponse = await res.json();
  
  if (Array.isArray(json.bots)) {
    return json.bots;
  }
  
  return [];
}

/**
 * Fetch a single agent/bot from the Omnidimension API.
 */
export async function getAgent(agentId: string | number): Promise<OmnidimAgent> {
  const url = `${BASE_URL}/api/v1/agents/${agentId}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "GET",
      headers: headers(),
      cache: "no-store",
    });
  } catch (err) {
    throw new Error(`[omnidim] Network error fetching agent ${agentId}: ${String(err)}`);
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `[omnidim] Agent fetch API error ${res.status} ${res.statusText}: ${body}`
    );
  }

  return await res.json() as OmnidimAgent;
}

/**
 * Create a new AI agent/bot in Omnidimension.
 */
export async function createAgent(
  req: OmnidimCreateAgentRequest
): Promise<OmnidimAgent> {
  const url = `${BASE_URL}/api/v1/agents/create`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(req),
      cache: "no-store",
    });
  } catch (err) {
    throw new Error(`[omnidim] Network error creating agent: ${String(err)}`);
  }

  const json = await res.json();

  if (!res.ok) {
    throw new Error(json.error_description || json.message || `[omnidim] Agent creation failed (${res.status})`);
  }

  return {
    id: json.id,
    name: json.name || req.name,
  } as OmnidimAgent;
}

/**
 * Update an existing AI agent/bot in Omnidimension.
 */
export async function updateAgent(
  agentId: string | number,
  req: OmnidimUpdateAgentRequest
): Promise<OmnidimAgent> {
  const url = `${BASE_URL}/api/v1/agents/${agentId}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "PUT",
      headers: headers(),
      body: JSON.stringify(req),
      cache: "no-store",
    });
  } catch (err) {
    throw new Error(`[omnidim] Network error updating agent: ${String(err)}`);
  }

  const json = await res.json();

  if (!res.ok) {
    throw new Error(json.message ?? `[omnidim] Agent update failed (${res.status})`);
  }

  return json as OmnidimAgent;
}

/**
 * Delete an existing AI agent/bot in Omnidimension.
 */
export async function deleteAgent(
  agentId: string | number
): Promise<{ success: boolean; message?: string }> {
  const url = `${BASE_URL}/api/v1/agents/${agentId}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "DELETE",
      headers: headers(),
      cache: "no-store",
    });
  } catch (err) {
    throw new Error(`[omnidim] Network error deleting agent: ${String(err)}`);
  }

  const json = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(json.message ?? `[omnidim] Agent deletion failed (${res.status})`);
  }

  return { success: true, ...json };
}


/**
 * Create a new bulk call campaign using Omnidimension API.
 */
export async function createBulkCall(
  req: OmnidimBulkCallRequest
): Promise<OmnidimBulkCallResponse> {
  const url = `${BASE_URL}/api/v1/calls/bulk_call/create`;

  console.log(`[omnidim] Creating bulk call at: ${url}`);

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(req),
      cache: "no-store",
    });
  } catch (err) {
    throw new Error(`[omnidim] Network error creating bulk call: ${String(err)}`);
  }

  const json = await res.json();

  if (!res.ok || json.status === "error") {
    console.error("[omnidim] Bulk call creation failed. Status:", res.status, "Body:", JSON.stringify(json, null, 2));
    throw new Error(json.message || json.error || `[omnidim] Bulk call creation failed (${res.status})`);
  }

  return json as OmnidimBulkCallResponse;
}

/**
 * Dispatch a single, direct call using the Omnidimension Call API.
 * This is preferred for test calls as it doesn't create a campaign.
 */
export async function dispatchCall(req: {
  agent_id: number;
  to_number: string;
  from_number_id?: number;
  call_context?: Record<string, any>;
  post_call_actions?: OmnidimCreateAgentRequest["post_call_actions"];
}): Promise<{ success: boolean; call_id?: string; message?: string }> {
  const url = `${BASE_URL}/api/v1/calls/dispatch`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(req),
      cache: "no-store",
    });
  } catch (err) {
    throw new Error(`[omnidim] Network error dispatching call: ${String(err)}`);
  }

  const json = await res.json();

  if (!res.ok || json.status === "error") {
    throw new Error(json.message ?? `[omnidim] Call dispatch failed (${res.status})`);
  }

  return { 
    success: true, 
    call_id: json.call_id,
    ...json 
  };
}

/**
 * Add a single contact to an existing Omnidim Dynamic Campaign.
 * The campaign must already exist and be in 'in_progress' or 'waiting' state.
 * Omnidim will dial immediately if active, or queue if auto-paused (outside hours).
 *
 * POST /api/v1/calls/bulk_call/{campaignId}/add_contact
 */
export async function addContactToDynamicCampaign(
  omnidimCampaignId: string | number,
  contact: {
    to_number: string;                          // E.164 format, e.g. "+918525654125"
    custom_variables?: Record<string, string>;  // Injected into agent prompt
    metadata?: Record<string, string>;          // Stored for tracking; hidden from agent
  }
): Promise<{ status: string; campaign_status: string; line_id: number }> {
  const url = `${BASE_URL}/api/v1/calls/bulk_call/${omnidimCampaignId}/add_contact`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(contact),
      cache: "no-store",
    });
  } catch (err) {
    throw new Error(`[omnidim] Network error adding contact to dynamic campaign: ${String(err)}`);
  }

  const json = await res.json();

  if (!res.ok || json.status === "error") {
    throw new Error(json.message ?? `[omnidim] addContact failed (${res.status})`);
  }

  return json as { status: string; campaign_status: string; line_id: number };
}

/**
 * Control an existing Omnidim Bulk Campaign — pause or resume.
 * PUT /api/v1/calls/bulk_call/{campaignId}
 */
export async function controlBulkCampaign(
  omnidimCampaignId: string | number,
  action: "pause" | "resume"
): Promise<{ success: boolean; message?: string }> {
  const url = `${BASE_URL}/api/v1/calls/bulk_call/${omnidimCampaignId}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "PUT",
      headers: headers(),
      body: JSON.stringify({ action }),
      cache: "no-store",
    });
  } catch (err) {
    throw new Error(`[omnidim] Network error controlling bulk campaign: ${String(err)}`);
  }

  const json = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(json.message ?? `[omnidim] controlBulkCampaign failed (${res.status})`);
  }

  return { success: true, ...json };
}

/**
 * Fetch the current live status and progress summary of an existing Omnidim Bulk Campaign.
 * GET /api/v1/bulk-call/{campaignId}/live-status
 */
export async function getBulkCampaign(
  omnidimCampaignId: string | number
): Promise<{ 
  status: string; 
  bulk_call_id: number;
  campaign_status: "in_progress" | "scheduled" | "completed" | "failed" | "paused" | "archived";
  summary?: {
    total_contacts: number;
    queued: number;
    in_progress: number;
    completed: number;
    failed: number;
    [key: string]: number;
  };
  [key: string]: unknown;
}> {
  const url = `${BASE_URL}/api/v1/bulk-call/${omnidimCampaignId}/live-status`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "GET",
      headers: headers(),
      cache: "no-store",
    });
  } catch (err) {
    throw new Error(`[omnidim] Network error fetching bulk campaign live-status: ${String(err)}`);
  }

  const json = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(json.message ?? `[omnidim] getBulkCampaign live-status failed (${res.status})`);
  }

  return json;
}

/**
 * Delete an existing Omnidim Bulk Campaign.
 * DELETE /api/v1/calls/bulk_call/{campaignId}
 */
export async function deleteBulkCall(
  omnidimCampaignId: string | number
): Promise<{ success: boolean; message?: string }> {
  const url = `${BASE_URL}/api/v1/calls/bulk_call/${omnidimCampaignId}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "DELETE",
      headers: headers(),
      cache: "no-store",
    });
  } catch (err) {
    throw new Error(`[omnidim] Network error deleting bulk call: ${String(err)}`);
  }

  const json = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(json.message ?? `[omnidim] deleteBulkCall failed (${res.status})`);
  }

  return { success: true, ...json };
}

/**
 * Fetch all bulk call campaigns from Omnidimension.
 * GET /api/v1/calls/bulk_call
 */
export async function fetchBulkCampaigns(
  opts: { page?: number; pageSize?: number } = {}
): Promise<any[]> {
  const page = opts.page ?? 1;
  const pageSize = opts.pageSize ?? 50;
  const url = `${BASE_URL}/api/v1/calls/bulk_call?page=${page}&page_size=${pageSize}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "GET",
      headers: headers(),
      cache: "no-store",
    });
  } catch (err) {
    throw new Error(`[omnidim] Network error fetching bulk campaigns: ${String(err)}`);
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`[omnidim] Bulk campaigns list error ${res.status}: ${body}`);
  }

  const json = await res.json();
  return json.data || json.results || (Array.isArray(json) ? json : []);
}
