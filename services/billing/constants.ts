/**
 * Billing constants for the Thinkly platform (Balance-based model).
 *
 * Signup bonus:
 *   ₹60 free balance
 */

/** Balance given to every new organization on signup (₹60) */
export const SIGNUP_BONUS_BALANCE = 60;
export const SIGNUP_BONUS_CREDITS = SIGNUP_BONUS_BALANCE;

/** 1 minute = ₹6.00 */
export const PLATFORM_PRICE_PER_MINUTE = 6.00;

/** Utility to compute duration in minutes (useful for logging/UI) */
export function computeDurationMinutes(durationSeconds: number): number {
    return parseFloat((Math.max(0, durationSeconds) / 60).toFixed(2));
}

/** 1 credit = 1 minute of call time */
export function computeCreditsUsed(durationSeconds: number): number {
    return computeDurationMinutes(durationSeconds);
}

/** Compute cost based on minutes used */
export function computeCallCostInr(minutesUsed: number): number {
    return Math.round(minutesUsed * PLATFORM_PRICE_PER_MINUTE * 100) / 100;
}
