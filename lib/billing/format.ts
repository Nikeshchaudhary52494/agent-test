

/**
 * Formats a balance amount into a currency string based on the provided currency.
 */
export function formatBalanceToCurrency(balance: number, currency: string = "INR"): string {
  return new Intl.NumberFormat(currency === "USD" ? "en-US" : "en-IN", {
    style: "currency",
    currency: currency,
    maximumFractionDigits: 2,
  }).format(balance);
}

/**
 * Formats a balance amount to a human-readable string with currency symbol.
 * Use this when you just want "₹10.00" or "$0.10".
 */
export function formatCost(amount: number, currency: string = "INR"): string {
  return new Intl.NumberFormat(currency === "USD" ? "en-US" : "en-IN", {
    style: "currency",
    currency: currency,
    maximumFractionDigits: 2,
  }).format(amount);
}
