import { computeMountainLight } from './mountain-alpenglow';
import type { HouseId } from './market/types';

/**
 * The line across the top of a house page, from the canyon as it is right now.
 *
 * Snow, river flow, and alpenglow are each omitted when they were not read. A failed read is never
 * rewritten as a clear day. Motion is off when the guest asked for reduced motion.
 */

export type CanyonNow = {
  line: string;
  motion: 'still' | 'drift';
};

export function canyonNow(input: {
  house: HouseId;
  date: string;
  snowInches: number | null;
  riverCfs: number | null;
  alert: string | null;
  reducedMotion: boolean;
}): CanyonNow {
  const parts: string[] = [];
  const light = computeMountainLight(input.date, input.house);
  if (light) parts.push(light.alpenglowLine);
  if (input.snowInches !== null && input.snowInches >= 1) {
    parts.push(`Sundance is forecast to get ${input.snowInches} inches in the next 48 hours.`);
  }
  if (input.house === 'river' && input.riverCfs !== null) {
    parts.push(`The Provo River at Vivian Park is reading ${input.riverCfs} cfs.`);
  }
  if (input.alert) parts.push(input.alert);
  if (parts.length === 0) {
    parts.push('The live canyon report could not be read. This is not a clear-weather forecast.');
  }
  return {
    line: parts.join(' '),
    motion: input.reducedMotion ? 'still' : 'drift',
  };
}
