import { describe, expect, it } from 'vitest';
import { formatDuration, isoDurationToMinutes } from '../src/lib/duration';

describe('durations', () => {
  it.each([
    ['PT15M', '15 min'],
    ['PT1H', '1 hr'],
    ['PT90M', '1 hr 30 min'],
    ['PT2H5M', '2 hrs 5 min'],
    ['P1DT2H', '1 day 2 hrs'],
    ['P0DT0H45M', '45 min'],
    ['PT0S', undefined],
    ['30 minutes', '30 minutes'],
    [undefined, undefined],
  ])('formatDuration(%s) = %s', (input, expected) => {
    expect(formatDuration(input)).toBe(expected);
  });

  it('rejects non-ISO strings', () => {
    expect(isoDurationToMinutes('PT')).toBeUndefined();
    expect(isoDurationToMinutes('about an hour')).toBeUndefined();
  });
});
