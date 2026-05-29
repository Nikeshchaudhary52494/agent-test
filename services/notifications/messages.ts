import type { BalanceAlertType } from "@/lib/types";

export function formatSlackMessage(
  type: BalanceAlertType,
  account_id: string,
  payload: any,
  accountName?: string
): string {
  const name = accountName || `Account (${account_id.slice(0, 8)})`;

  switch (type) {
    case "restricted_low_balance":
      return [
        `🚨 *Restricted Balance Alert*`,
        ``,
        `Used *${payload.restrictedUsed}* of *${payload.limit}* restricted balance.`,
        `Please add balance or complete payment to avoid interruption.`,
      ].join("\n");

    case "global_low_balance":
      return [
        `⚠️ *Low Balance Alert*`,
        ``,
        `Remaining balance: *${payload.remaining}*`,
        `Please add balance to avoid interruption.`,
      ].join("\n");

    default:
      return [
        `🔔 *Alert* for *${name}*`,
        ``,
        (type as any).replace(/_/g, " "),
      ].join("\n");
  }
}

export function formatEmailMessage(
  type: BalanceAlertType,
  account_id: string,
  payload: any,
  accountName?: string
): string {
  const name = accountName || `Account (${account_id.slice(0, 8)})`;
  const isRestricted = type === "restricted_low_balance";
  const title = isRestricted ? "Restricted Balance Alert" : "Low Balance Alert";
  const icon = isRestricted ? "🚨" : "⚠️";

  const content = isRestricted
    ? `<p style="font-size: 16px; color: #4B5563; line-height: 1.6;">Your account</strong> has used <span style="font-weight: 600; color: #DC2626;">${payload.restrictedUsed}</span> of its <span style="font-weight: 600;">${payload.limit}</span> restricted balance.</p>
       <p style="font-size: 16px; color: #4B5563; line-height: 1.6;">Please add balance or complete pending payments to avoid any service interruption.</p>`
    : `<p style="font-size: 16px; color: #4B5563; line-height: 1.6;">Your account</strong> is running low on balance. You currently have <span style="font-weight: 600; color: #F59E0B;">${payload.remaining}</span> remaining.</p>
       <p style="font-size: 16px; color: #4B5563; line-height: 1.6;">Top up your balance now to ensure uninterrupted usage.</p>`;

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #E5E7EB; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
      <div style="background-color: ${isRestricted ? '#FEF2F2' : '#FFFBEB'}; padding: 32px 24px; text-align: center; border-bottom: 1px solid ${isRestricted ? '#FEE2E2' : '#FEF3C7'};">
        <div style="font-size: 48px; margin-bottom: 16px;">${icon}</div>
        <h1 style="margin: 0; font-size: 24px; font-weight: 700; color: ${isRestricted ? '#991B1B' : '#92400E'};">${title}</h1>
      </div>
      
      <div style="padding: 32px 24px;">
        <h2 style="margin-top: 0; font-size: 18px; color: #111827; font-weight: 600;">Hello there,</h2>
        ${content}
      </div>
      
      <div style="background-color: #F8FAFC; padding: 24px; text-align: center; border-top: 1px solid #E5E7EB;">
        <p style="margin: 0; font-size: 14px; color: #64748B;">
          <strong>ThinklyLabs Automated System</strong><br/>
        </p>
      </div>
    </div>
  `;
}