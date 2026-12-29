import {
  DEFAULT_FPS,
  DEFAULT_MATCH_DURATION_MIN,
  FPS_OPTIONS,
  GAME_MODES,
  LOCKED_MODES,
  COOP_OPTIONS_OFF,
  COOP_PLAYERS,
  DEFAULT_TEMPO,
  DLC_IDS,
  MATCH_DURATIONS_MIN,
  HELP_OPTIONS,
  MAX_PLAYERS,
  OBSTACLE_OPTIONS,
  RACCOON_COUNT,
  TEMPO_OPTIONS,
  type DlcId,
  type GameMode,
  type ObstacleOption,
} from '../config';

export type ControlScheme = 'keyboard' | 'touch';

export interface PlayerSetup {
  controls: ControlScheme;
  raccoon: number; // index 0..RACCOON_COUNT-1
}

export interface SessionSettings {
  mode: GameMode;
  playerCount: number;
  players: PlayerSetup[]; // always MAX_PLAYERS entries; only the first playerCount are used
  durationMin: number;
  tempo: number;
  fps: number;
  musicOn: boolean;
  soundsOn: boolean;
  /** Which DLC are switched on, for both modes. */
  dlc: Record<DlcId, boolean>;
  /** Somebody has played with the tutorial here: next time skipping it is preselected. */
  tutorialSeen: boolean;
  /** Which obstacles and helps happen in the game. */
  obstacles: Record<ObstacleOption, boolean>;
  /** The same for co-op, kept apart: there the obstacles are off unless somebody switches them on. */
  coopObstacles: Record<ObstacleOption, boolean>;
}

const STORAGE_KEY = 'szopy.session';

/** A phone or a tablet: fingers only, no mouse (so most likely no keyboard either). */
const touchOnly = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;

function defaults(): SessionSettings {
  return {
    mode: 'versus',
    playerCount: touchOnly ? 1 : 2,
    players: Array.from({ length: MAX_PLAYERS }, (_, i) => ({
      controls: (touchOnly ? 'touch' : 'keyboard') as ControlScheme,
      raccoon: i % RACCOON_COUNT,
    })),
    durationMin: DEFAULT_MATCH_DURATION_MIN,
    tempo: DEFAULT_TEMPO,
    fps: DEFAULT_FPS,
    musicOn: true,
    soundsOn: true,
    dlc: Object.fromEntries(DLC_IDS.map((id) => [id, false])) as Record<DlcId, boolean>,
    tutorialSeen: false,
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
    if ((MATCH_DURATIONS_MIN as readonly number[]).includes(raw.durationMin)) base.durationMin = raw.durationMin;
    if ((TEMPO_OPTIONS as readonly number[]).includes(raw.tempo)) base.tempo = raw.tempo;
    if ((FPS_OPTIONS as readonly number[]).includes(raw.fps)) base.fps = raw.fps;
    if (typeof raw.musicOn === 'boolean') base.musicOn = raw.musicOn;
    if (typeof raw.soundsOn === 'boolean') base.soundsOn = raw.soundsOn;
    for (const id of DLC_IDS) if (typeof raw.dlc?.[id] === 'boolean') base.dlc[id] = raw.dlc[id];
    if (typeof raw.tutorialSeen === 'boolean') base.tutorialSeen = raw.tutorialSeen;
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

/** How many raccoons play: co-op is always for two. */
export function activePlayerCount(): number {
  return session.mode === 'coop' ? COOP_PLAYERS : session.playerCount;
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
