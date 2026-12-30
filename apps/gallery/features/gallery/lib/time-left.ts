const HOUR = 3_600_000;

export function timeLeft(expiresAt: string, now = Date.now()) {
  const hours = Math.ceil((Date.parse(expiresAt) - now) / HOUR);
  if (hours > 48) return `${Math.ceil(hours / 24)} days`;
  return hours === 1 ? "1 hour" : `${hours} hours`;
}
