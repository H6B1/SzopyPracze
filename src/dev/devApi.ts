import type Phaser from 'phaser';
import { type ClothesType, type ObstacleType } from '../config';
import { FRIEND_ANIMALS, type FriendAnimal } from '../game/animals';
import type { ClothesState } from '../game/YardModel';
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
  start(key: string): void;
  /** Game speed multiplier for the match (1 = normal; e.g. 4 for slow test browsers). */
  speed(k: number): void;
  /** Starts an event now, whether switched on or not: 'rain' | 'sun' | 'friend' | 'bird' | 'ball' | 'windLight' | 'windStrong'. */
  event(type: DevEvent, options?: { duration?: number; jobs?: number; animal?: FriendAnimal }): void;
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
        'szopy.speed(4)                         match speed multiplier',
        'szopy.event("sun" | "friend" | "rain" | "bird" | "ball" | "windLight" | "windStrong", { duration, jobs, animal })',
        `                                       animals: ${FRIEND_ANIMALS.join(', ')}`,
        'szopy.hang(player, slot, "shirt", "dry")  clothes on the line',
        'szopy.basket(player, 2)                wet clothes in the clean basket',
        'szopy.time(30)                         seconds left',
        'szopy.state()                          models snapshot',
      ].join('\n'),
    scene: () => game.scene.getScenes(true).map((s) => s.sys.settings.key).pop() ?? '',
    start: (key) => {
      game.scene.getScenes(true).forEach((s) => s.scene.stop());
      game.scene.start(key);
    },
    speed: (k) => {
      match().timeScale = k;
    },
    event: (type, options = {}) => {
      const { animal, ...rest } = options;
      const look = animal ? FRIEND_ANIMALS.indexOf(animal) : undefined;
      if (type === 'windLight' || type === 'windStrong') {
        match().forceObstacle('wind', { ...rest, strength: type === 'windLight' ? 'light' : 'strong' });
      } else {
        match().forceObstacle(type, { ...rest, ...(look !== undefined ? { look } : {}) });
      }
    },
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
    state: () =>
      match().models.map((m) => ({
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
      })),
  };
  window.szopy = api;
  console.info('szopy dev API ready: szopy.help()');
}
