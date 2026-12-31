import type { Season } from '../config';

/** Things that go by another name in some season; the name is the key in `option.*`, `obstacle.*`, `info.*` and ICON. */
const NAMES: Partial<Record<Season, Record<string, string>>> = {
  summer: { ball: 'cityBus' },
  winter: { rain: 'snow', puddles: 'slush', ball: 'prank' },
};

/** What an obstacle or a help is called in a season (`random`: not known yet, so the usual name). */
export function seasonalName(kind: string, season: Season | 'random'): string {
  return (season !== 'random' && NAMES[season]?.[kind]) || kind;
}
