const UNITS = { m: 60_000, h: 3_600_000, d: 86_400_000 };
export function parseDuration(value) {
  const match = String(value).trim().toLowerCase().match(/^(\d+)\s*([mhd])$/);
  if (!match) throw new Error('Use a duration such as `45m`, `2h`, or `1d`.');
  const minutes = (Number(match[1]) * UNITS[match[2]]) / 60_000;
  if (minutes < 1 || minutes > 7 * 24 * 60) throw new Error('Duration must be between 1 minute and 7 days.');
  return { label: value, minutes };
}
export function parseInterval(value) {
  const parsed = parseDuration(value);
  if (parsed.minutes < 5) throw new Error('Check-in interval must be at least 5 minutes.');
  return parsed.minutes;
}
export function formatDate(date) { return `<t:${Math.floor(new Date(date).getTime() / 1000)}:f>`; }
export function formatDuration(minutes) { return minutes % 60 === 0 ? `${minutes / 60}h` : `${minutes}m`; }
