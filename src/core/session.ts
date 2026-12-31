import {
  DEFAULT_FPS,
  DEFAULT_MATCH_DURATION_MIN,
  DEFAULT_SEASON,
  SEASON_CHOICES,
  FPS_OPTIONS,
  GAME_MODES,
  LOCKED_MODES,
  COOP_OPTIONS_OFF,
  COOP_PLAYER_OPTIONS,
  DEFAULT_TEMPO,
  DLC_IDS, DLC_ON,
  MATCH_DURATIONS_MIN,
  HELP_OPTIONS,
  MAX_PLAYERS,
  OBSTACLE_OPTIONS,
  DEFAULT_RACCOONS,
  RACCOON_COUNT,
  TEMPO_OPTIONS,
  type DlcId,
  type GameMode,
  type ObstacleOption,
  type SeasonChoice,
} from '../config';
import { defaultKeys, readKeys, type KeyMap } from './keys';

export type ControlScheme = 'keyboard' | 'touch';

export interface PlayerSetup {
  controls: ControlScheme;
  raccoon: number; // index 0..RACCOON_COUNT-1
}

export interface SessionSettings {
  mode: GameMode;
  playerCount: number; // versus
  coopPlayerCount: number;
  players: PlayerSetup[]; // always MAX_PLAYERS entries; only the first activePlayerCount() are used
  /** Keyboard keys of every player, also of those who use touch. */
  keys: KeyMap[];
  durationMin: number;
  tempo: number;
  season: SeasonChoice;
  fps: number;
  musicOn: boolean;
  soundsOn: boolean;
  /** Which DLC are switched on, for both modes. */
  dlc: Record<DlcId, boolean>;
  /** The tutorial of each mode was read (or skipped) here: it doesn't open before a match any more. */
  tutorialSeen: Record<GameMode, boolean>;
  /** Which obstacles and helps happen in the game. */
  obstacles: Record<ObstacleOption, boolean>;
  /** The same for co-op, kept apart: there the obstacles are off unless somebody switches them on. */
  coopObstacles: Record<ObstacleOption, boolean>;
}

const STORAGE_KEY = 'szopy.fun.session'; // the main game lives on the same origin

/** A phone or a tablet: fingers only, no mouse (so most likely no keyboard either). */
export const touchOnly = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;

function defaults(): SessionSettings {
  return {
    mode: 'versus',
    playerCount: touchOnly ? 1 : 2,
    coopPlayerCount: COOP_PLAYER_OPTIONS[0],
    players: Array.from({ length: MAX_PLAYERS }, (_, i) => ({
      controls: (touchOnly ? 'touch' : 'keyboard') as ControlScheme,
      raccoon: DEFAULT_RACCOONS[i],
    })),
    keys: defaultKeys(),
    durationMin: DEFAULT_MATCH_DURATION_MIN,
    tempo: DEFAULT_TEMPO,
    season: DEFAULT_SEASON,
    fps: DEFAULT_FPS,
    musicOn: true,
    soundsOn: true,
    dlc: Object.fromEntries(DLC_IDS.map((id) => [id, DLC_ON.includes(id)])) as Record<DlcId, boolean>,
    tutorialSeen: { versus: false, coop: false },
    obstacles: Object.fromEntries([...OBSTACLE_OPTIONS, ...HELP_OPTIONS].map((o) => [o, true])) as Record<ObstacleOption, boolean>,
    coopObstacles: Object.fromEntries([...OBSTACLE_OPTIONS.map((o) => [o, false]), ...HELP_OPTIONS.map((o) => [o, true])]) as Record<ObstacleOption, boolean>,
  };
}

function load(): SessionSettings {
  const base = defaults();
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!raw) return base;
    if ((GAME_MODES as readonly string[]).includes(raw.mode) && !LOCKED_MODES.includes(raw.mode)) base.mode = raw.mode;
    if (Number.isInteger(raw.playerCount) && raw.playerCount >= 1 && raw.playerCount <= MAX_PLAYERS) {
      base.playerCount = raw.playerCount;
    }
    if ((COOP_PLAYER_OPTIONS as readonly number[]).includes(raw.coopPlayerCount)) base.coopPlayerCount = raw.coopPlayerCount;
    if ((MATCH_DURATIONS_MIN as readonly number[]).includes(raw.durationMin)) base.durationMin = raw.durationMin;
    if ((TEMPO_OPTIONS as readonly number[]).includes(raw.tempo)) base.tempo = raw.tempo;
    if ((SEASON_CHOICES as readonly string[]).includes(raw.season)) base.season = raw.season;
    if ((FPS_OPTIONS as readonly number[]).includes(raw.fps)) base.fps = raw.fps;
    base.keys = readKeys(raw.keys);
    if (typeof raw.musicOn === 'boolean') base.musicOn = raw.musicOn;
    if (typeof raw.soundsOn === 'boolean') base.soundsOn = raw.soundsOn;
    for (const id of DLC_IDS) if (typeof raw.dlc?.[id] === 'boolean') base.dlc[id] = raw.dlc[id];
    for (const m of GAME_MODES) base.tutorialSeen[m] = raw.tutorialSeen?.[m] === true;
    for (const o of Object.keys(base.obstacles) as ObstacleOption[]) {
      if (typeof raw.obstacles?.[o] === 'boolean') base.obstacles[o] = raw.obstacles[o];
      if (typeof raw.coopObstacles?.[o] === 'boolean') base.coopObstacles[o] = raw.coopObstacles[o];
    }
    if (Array.isArray(raw.players)) {
      raw.players.slice(0, MAX_PLAYERS).forEach((p: Partial<PlayerSetup>, i: number) => {
        if (p?.controls === 'keyboard' || p?.controls === 'touch') base.players[i].controls = p.controls;
        if (Number.isInteger(p?.raccoon) && p.raccoon! >= 0 && p.raccoon! < RACCOON_COUNT) {
          base.players[i].raccoon = p.raccoon!;
        }
      });
    }
  } catch {
    /* ignore corrupt storage */
  }
  return base;
}

/** Settings chosen on the start screen; shared with the game scene. */
export const session: SessionSettings = load();

/** How many raccoons play in the session's mode. */
export function activePlayerCount(): number {
  return session.mode === 'coop' ? session.coopPlayerCount : session.playerCount;
}

/** The obstacle switches of the session's mode. */
export function activeObstacles(): Record<ObstacleOption, boolean> {
  return session.mode === 'coop' ? session.coopObstacles : session.obstacles;
}

/** Whether an obstacle or help can happen in the session's mode. */
export function optionAvailable(option: ObstacleOption): boolean {
  return session.mode !== 'coop' || !COOP_OPTIONS_OFF.includes(option);
}

export function saveSession(): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}
