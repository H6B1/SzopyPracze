import type Phaser from 'phaser';
import { DISASTER_TYPES, type ChainStage, type ClothesType, type DisasterType, type GameMode, type ObstacleType } from '../config';
import { session, saveSession, type SessionSettings } from '../core/session';
import { FRIEND_ANIMALS, type FriendAnimal } from '../game/animals';
import type { ClothesState } from '../game/YardModel';
import type { Dir } from '../game/YardModel';
import { applyModeTheme } from '../ui/theme';
import type { GameScene } from '../scenes/GameScene';

/**
 * Test API for development only: `window.szopy` in the browser console (and for Playwright tests).
 * main.ts loads this module only under `import.meta.env.DEV`, so it never gets into the production build.
 * Most calls need a running match (the Game scene).
 */
export interface DevApi {
  game: Phaser.Game;
  /** Lists the commands. */
  help(): string;
  /** Key of the scene on top (e.g. 'Mode', 'Menu', 'Game'). */
  scene(): string;
  /** Opens a scene right away, e.g. start('Game') skips the menus (uses the saved session). */
  start(key: string, data?: object): void;
  /** Sets the game mode of the session ('versus' | 'coop'); start('Game') then opens a match of it. */
  mode(mode: GameMode): void;
  /** Changes any session settings, e.g. setup({ mode: 'versus', playerCount: 1 }); start('Game') then uses them. */
  setup(settings: Partial<SessionSettings>): void;
  /** Co-op only: a raccoon (0 or 1) does its action, or steps ('up' | 'down' | 'left' | 'right'). */
  act(player: number, move?: Dir): void;
  /** Game speed multiplier for the match (1 = normal; e.g. 4 for slow test browsers). */
  speed(k: number): void;
  /** Starts an event now, whether switched on or not (`animal`: the same friend for everybody): 'rain' | 'sun' | 'friend' | 'bird' | 'ball' | 'windLight' | 'windStrong'. */
  event(type: DevEvent, options?: { duration?: number; jobs?: number; animal?: FriendAnimal }): void;
  /** Starts a natural disaster now (the DLC must be on: setup({ dlc: { ...dlc, disasters: true } }) or the DLC window). */
  disaster(type: DisasterType): void;
  /** Starts the chain reaction from a stage ('dogs' | 'gorilla' | 'gardener' | 'downpour' | 'turbo' | 'cows' | 'ufo'). */
  chain(stage: ChainStage): void;
  /** Hangs clothes on a line slot of a player (0-based), e.g. hang(0, 1, 'shirt', 'dry'). */
  hang(player: number, slot: number, type?: ClothesType, state?: ClothesState): void;
  /** Puts wet clothes into a player's clean basket. */
  basket(player: number, count?: number, type?: ClothesType): void;
  /** Seconds left in the match. */
  time(seconds: number): void;
  /** Scores, carried clothes, line, baskets and the friend of every player. */
  state(): unknown;
}

export type DevEvent = Exclude<ObstacleType, 'wind'> | 'windLight' | 'windStrong';

declare global {
  interface Window {
    szopy?: DevApi;
  }
}

export function installDevApi(game: Phaser.Game): void {
  const match = (): GameScene => {
    const scene = game.scene.getScene('Game') as GameScene;
    if (!scene?.sys.isActive() && !scene?.sys.isPaused()) throw new Error('szopy: start a match first (szopy.start("Game"))');
    return scene;
  };
  const model = (player: number) => {
    const m = match().models[player];
    if (!m) throw new Error(`szopy: no player ${player}`);
    return m;
  };
  let nextId = 100000;

  const api: DevApi = {
    game,
    help: () =>
      [
        'szopy.scene()                          current scene',
        'szopy.start("Game")                    open a scene (Game: a match with the saved session)',
        'szopy.mode("coop")                     game mode for the next start("Game")',
        'szopy.setup({ playerCount: 1 })        any session settings for the next start("Game")',
        'szopy.act(0) / szopy.act(1, "right")   co-op: action or a step of a raccoon',
        'szopy.speed(4)                         match speed multiplier',
        'szopy.event("sun" | "friend" | "rain" | "bird" | "ball" | "windLight" | "windStrong", { duration, jobs, animal })',
        `                                       animals: ${FRIEND_ANIMALS.join(', ')}`,
        `szopy.disaster("flood")                 ${DISASTER_TYPES.join(', ')}`,
        'szopy.chain("dogs")                    chain reaction from a stage',
        'szopy.hang(player, slot, "shirt", "dry")  clothes on the line',
        'szopy.basket(player, 2)                wet clothes in the clean basket',
        'szopy.time(30)                         seconds left',
        'szopy.state()                          models snapshot',
      ].join('\n'),
    scene: () => game.scene.getScenes(true).map((s) => s.sys.settings.key).pop() ?? '',
    start: (key, data = {}) => {
      game.scene.getScenes(true).forEach((s) => s.sys.settings.key !== key && s.scene.stop()); // start() restarts a running scene itself
      game.scene.start(key, data);
    },
    mode: (mode) => {
      session.mode = mode;
      saveSession();
    },
    setup: (settings) => {
      Object.assign(session, structuredClone(settings));
      applyModeTheme(session.mode);
    },
    act: (player, move) => {
      const coop = match().coopModel;
      if (!coop) throw new Error('szopy: not a co-op match');
      if (move) coop.move(player, move);
      else coop.action(player);
    },
    speed: (k) => {
      match().timeScale = k;
    },
    event: (type, options = {}) => {
      if (type === 'windLight' || type === 'windStrong') {
        match().forceObstacle('wind', { ...options, strength: type === 'windLight' ? 'light' : 'strong' });
      } else {
        match().forceObstacle(type, options);
      }
    },
    disaster: (type) => match().forceDisaster(type),
    chain: (stage) => match().forceChain(stage),
    hang: (player, slot, type = 'shirt', state = 'wet') => {
      const m = model(player);
      const s = m.slots[slot];
      if (!s) throw new Error(`szopy: no slot ${slot}`);
      m.hangOn(s, { id: nextId++, type, state });
      if (state !== 'wet') s.dryLeft = 0;
    },
    basket: (player, count = 1, type = 'shirt') => {
      for (let i = 0; i < count; i++) model(player).cleanBasket.push({ id: nextId++, type, state: 'wet' });
    },
    time: (seconds) => {
      match().timeLeft = seconds;
    },
    state: () => {
      const coop = match().coopModel;
      if (coop) {
        const item = (i: { type: string; state: string } | null | undefined) => (i ? `${i.type}:${i.state}` : null);
        return {
          score: coop.score,
          players: coop.players.map((p) => ({ ...p.pos, carrying: p.carrying.map(item), jacket: p.jacket, frozen: p.frozen })),
          piles: coop.piles.map((p) => ({ col: p.col, row: p.row, items: p.items.map(item) })),
          washer: { state: coop.washerState, items: coop.washer.map(item) },
          slots: coop.line.slots.map((s) => item(s.item)),
          ground: coop.line.ground.length,
        };
      }
      return match().models.map((m) => ({
        score: m.score,
        carrying: m.carrying,
        slots: m.slots.map((s) => (s.item ? `${s.item.type}:${s.item.state}` : null)),
        cleanBasket: m.cleanBasket.length,
        dirtyBasket: m.dirtyBasket.length,
        ground: m.ground.length,
        friend: m.friend && { animal: m.friend.animal, phase: m.friend.phase, carrying: m.friend.carrying },
        sunny: m.sunny,
        raining: m.raining,
        wind: m.wind,
      }));
    },
  };
  window.szopy = api;
  console.info('szopy dev API ready: szopy.help()');
}
