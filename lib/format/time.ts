/**
 * lib/format/time.ts
 * 
 * Shared utilities for time and date formatting.
 */

export function formatRelativeTime(date: Date | string): string {
  const diffSeconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(date).getTime()) / 1000)
  );

  if (diffSeconds < 60) {
    return "just now";
  }
  if (diffSeconds < 3600) {
    return `${Math.floor(diffSeconds / 60)} min ago`;
  }
  if (diffSeconds < 86400) {
    return `${Math.floor(diffSeconds / 3600)} hr ago`;
  }
  return `${Math.floor(diffSeconds / 86400)} day(s) ago`;
}
