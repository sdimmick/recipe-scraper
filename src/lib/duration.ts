import { cleanText } from './text';

const ISO_DURATION =
  /^P(?:(\d+(?:\.\d+)?)Y)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)W)?(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i;

/** Parse an ISO-8601 duration (e.g. PT1H30M) to whole minutes. Returns undefined if not ISO. */
export function isoDurationToMinutes(value: string): number | undefined {
  const m = ISO_DURATION.exec(value.trim());
  if (!m || value.trim().toUpperCase() === 'P' || value.trim().toUpperCase() === 'PT')
    return undefined;
  const n = (i: number) => Number(m[i] ?? 0);
  // Years/months are approximated; they basically never appear in recipe times.
  const days = n(1) * 365 + n(2) * 30 + n(3) * 7 + n(4);
  return Math.round(days * 1440 + n(5) * 60 + n(6) + n(7) / 60);
}

function plural(n: number, unit: string): string {
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}

/** "PT1H30M" → "1 hr 30 min". Non-ISO strings are cleaned and passed through. Zero → undefined. */
export function formatDuration(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const minutes = isoDurationToMinutes(value);
  if (minutes === undefined) return cleanText(value) || undefined;
  if (minutes <= 0) return undefined;
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const parts: string[] = [];
  if (days) parts.push(plural(days, 'day'));
  if (hours) parts.push(plural(hours, 'hr'));
  if (mins) parts.push(`${mins} min`);
  return parts.join(' ');
}
