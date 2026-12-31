// Central balance/config file. Tweak values here and reload to test.
// Times are in seconds (before dividing by the game tempo multiplier).

export const GAME_WIDTH = 1920;
export const GAME_HEIGHT = 1080;

// ---- Session options (selectable on the start screen) ----
export const MATCH_DURATIONS_MIN = [2, 3, 5] as const;
// Difficulty levels shown in the menu (easy, normal, hard, expert): each is a tempo multiplier
// that divides action times (washing, drying, obstacle intervals). Labels: 'difficulty.<index>' in i18n.
export const TEMPO_OPTIONS = [0.75, 1, 2.5, 5] as const;
export const DEFAULT_MATCH_DURATION_MIN = 2;
export const DEFAULT_TEMPO = 1;
export const MAX_PLAYERS = 4;
export const PLAYER_OPTIONS = [1, 2, 3, 4] as const; // versus
/** Game modes chosen on the first screen: everyone for themselves, or one shared team score. */
export const GAME_MODES = ['versus', 'coop'] as const;
export type GameMode = (typeof GAME_MODES)[number];
/** Modes still in progress: shown on the mode screen, but can't be chosen yet. */
export const LOCKED_MODES: readonly GameMode[] = [];
export const AVAILABLE_LANGUAGES = ['en', 'pl'] as const;
export const DEFAULT_LANGUAGE = 'pl';

// ---- Garden / laundry ----
export const LINE_SLOTS = 3; // clothespin places on the drying line per player
export const WASH_TIME = 3; // helper's constant washing time
export const BASKET_SPAWN_INTERVAL = 4; // new dirty item appears in the basket every N s
export const BASKET_MAX_ITEMS = 4; // dirty basket capacity
export const FIRST_SPAWN_DELAY = 1; // s before the first dirty item appears
export const START_WET_ITEMS = 3; // washed clothes waiting in the clean basket at the start, so nobody waits for the first wash
export const TOSS_TIME = 0.8; // s a new dirty item flies from the house window into the dirty basket (visual, not affected by tempo)

// Garden cells of the stations: [col, row]. Row 0 is next to the house, the door is in column GATE_COL.
export const DIRTY_BASKET_CELL = [0, 0] as const; // left of the door
export const CLEAN_BASKET_CELL = [2, 0] as const; // right of the door
export const DRY_CRATE_CELL = [4, 3] as const; // front right corner: dry clothes are handed in here for points
export const COVER_CELL = [4, 1] as const; // by the right pole of the front line, where the crank is (it covers both lines)
export const PLAYER_START_CELL = [2, 2] as const; // in the open (the gate would hide the raccoon), a step from the clean basket

// ---- Helper (washes automatically) ----
export const HELPER_SPEED = 2.5; // cells per second (multiplied by tempo)

// ---- Co-op: 2 to 4 players share one house (cut away, seen from above) and its garden; no helper ----
// One grid of COOP_COLS x COOP_ROWS cells: the room, the laundry room, then the garden (row 0 at the back).
export const COOP_PLAYER_OPTIONS = [2, 3, 4] as const;
/** Options that don't exist in co-op (the friend: the raccoons have each other). */
export const COOP_OPTIONS_OFF: readonly ObstacleOption[] = ['friend'];
/** Team points per minute of the match for 1, 2 and 3 stars at the end, for two players. */
export const COOP_STARS_PER_MIN = [8, 20, 35] as const; // easy on purpose: the players may be using a computer for the first time
/** What the house is like for a team: a bigger one gets more laundry, and a bigger washer and a second line to cope with it. */
export interface CoopTeam {
  stars: number; // stars need this many times the points
  laundry: number; // the kids come home this many times as often
  speed: number; // washing and drying are this many times as fast
  washer: number; // clothes in one wash
  basket: number; // clean clothes a raccoon carries at once
  lines: number; // drying lines, see COOP_WIRE_ROWS
}
const COOP_SMALL_TEAM: CoopTeam = { stars: 1, laundry: 1, speed: 1, washer: 3, basket: 4, lines: 1 };
/** Index: players. */
export const COOP_TEAMS: readonly CoopTeam[] = [
  COOP_SMALL_TEAM,
  COOP_SMALL_TEAM,
  COOP_SMALL_TEAM,
  { stars: 1.4, laundry: 1.45, speed: 1, washer: 5, basket: 5, lines: 2 },
  { stars: 1.75, laundry: 2.3, speed: 1.25, washer: 5, basket: 5, lines: 2 },
];
export const coopStarsPerMin = (players: number): number[] => COOP_STARS_PER_MIN.map((need) => Math.round(need * COOP_TEAMS[players].stars));
export const COOP_COLS = 12; // room 3, laundry room 3, garden 6 (the line keeps clear of the side fence)
export const COOP_ROWS = 4;
export const COOP_LAUNDRY_COL = 3; // first column of the laundry room (room: columns before it)
export const COOP_GARDEN_COL = 6; // first column of the garden (house: columns before it)
export const COOP_ROOM_DOOR_ROW = 2; // door between the room and the laundry room
export const COOP_GARDEN_DOOR_ROW = 3; // door between the laundry room and the garden
export const COOP_GATE_COL = 8; // column of the garden gate
export const COOP_WIRE_ROWS = [1, 0] as const; // the line everybody has, and the second one behind it for a bigger team
export const COOP_LINE_COLS = [7, 8, 9]; // clothespin places on each line
export const COOP_COVER_CELL = [10, 1] as const; // by the right pole of the front line, where the crank is (it covers both lines)
export const COOP_START = [[4, 2], [7, 3], [2, 2], [9, 3]] as const; // where the raccoons start
// Stations: [col, row]. Players can't step on them, they use them from a cell next to them.
export const COOP_READY_BASKET_CELL = [1, 3] as const; // dry clothes go in here for points
export const COOP_WASHER_CELL = [4, 0] as const;
export const COOP_STAIRS_COL = 0; // the stairs up run along the left wall of the room
export const COOP_STAIRS_TOP_ROW = 0; // ... from the back wall
export const COOP_STAIRS_BOTTOM_ROW = 2; // ... to the bottom step in this row (the cell in front of it is free floor)
// Dirty clothes lie in piles on the floor of the room (walk onto a pile and take one at a time)
export const COOP_CHUTE_CELL = [1, 0] as const; // the laundry chute from upstairs drops onto this pile
export const COOP_START_PILES = [[1, 0, 2], [2, 1, 3]] as const; // [col, row, items] at the start
// The kids come home on the school bus, run up the stairs and send their dirty clothes down the chute
export const COOP_KIDS_INTERVAL = 22; // s between the kids coming home (divided by tempo)
export const COOP_KIDS_COUNT = [2, 3] as const; // kids getting off the bus (min, max)
export const COOP_KIDS_ITEMS = [1, 2] as const; // dirty clothes per kid (min, max)
export const COOP_KIDS_TIME = 10; // s from the bus arriving to the clothes falling out of the chute (not affected by tempo)
export const COOP_DIRTY_MAX = 9; // the kids don't come home while this many dirty clothes lie on the floor
export const COOP_WASHER_START_DELAY = 0.6; // s after the last item went in, a full washer starts (also a part-full one with nothing more to wash)
export const COOP_WASH_TIME = 8; // s (divided by tempo)
export const COOP_POINTS_MULTIPLIER = 2; // dry clothes in the ready basket: clothes points times this

// ---- Friend (a help): another raccoon drops by, chats and does a few jobs for the player ----
export const FRIEND_JOBS_MIN = 1; // jobs done per visit (hanging, handing in, returning dirty clothes)
export const FRIEND_JOBS_MAX = 3;
export const FRIEND_SPEED = 2.2; // cells per second (multiplied by tempo)
export const FRIEND_CHAT_TIME = 1.6; // s of saying hello at the gate (not affected by tempo)
export const FRIEND_ACT_PAUSE = 0.35; // s at each basket, slot or crate (divided by tempo)
export const FRIEND_PATIENCE = 5; // s with nothing to do before going home (not affected by tempo)

// ---- Player movement ----
export const MOVE_TIME = 0.14; // s for one step animation (not affected by tempo)
export const MOVE_REPEAT = 0.17; // s between steps while a direction key is held

// ---- Clothes ----
export type ClothesType = 'socks' | 'shirt' | 'pants';

export interface ClothesConfig {
  points: number;
  dryTime: number;
}

export const CLOTHES: Record<ClothesType, ClothesConfig> = {
  socks: { points: 5, dryTime: 5 },
  shirt: { points: 10, dryTime: 7 },
  pants: { points: 15, dryTime: 10 },
};

// ---- Points for interactions (fixed, Overcooked style) ----
export const POINTS = {
  takeFromBasket: 1,
  hangOnLine: 1,
  collectDry: 0, // taking dry clothes off the line
  // handing dry clothes in at the crate awards CLOTHES[type].points
};

// ---- Seasons ----
// One season per match, the same for everybody: it sets how fast laundry dries, how the yards look
// and how often each obstacle and help happens.
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof SEASONS)[number];
/** Menu choices: a given season, or one drawn on the wheel when the match starts. */
export const SEASON_CHOICES = ['random', ...SEASONS] as const;
export type SeasonChoice = (typeof SEASON_CHOICES)[number];
export const DEFAULT_SEASON: SeasonChoice = 'random';

export interface SeasonRules {
  /** Drying speed of laundry on the line (1 = spring). */
  dryRate: number;
  /** Whether a rainbow comes out after the rain. */
  rainbow: boolean;
  /**
   * How often each obstacle and help happens compared to the others (1 = the usual).
   * All of them can happen in every season; the menu switches them off. In winter `rain` is snow.
   */
  chances: Record<Exclude<ObstacleOption, 'puddles' | 'rainbow'>, number>;
}

export const SEASON_RULES: Record<Season, SeasonRules> = {
  spring: { dryRate: 1, rainbow: true, chances: { bird: 3, rain: 1, ball: 1, windStrong: 0.5, windLight: 1, sun: 1, friend: 1 } },
  summer: { dryRate: 1.35, rainbow: false, chances: { bird: 1, rain: 3, ball: 1, windStrong: 0.5, windLight: 1, sun: 2, friend: 1 } },
  autumn: { dryRate: 0.75, rainbow: false, chances: { bird: 0.5, rain: 1, ball: 1, windStrong: 3, windLight: 0.5, sun: 0.5, friend: 1 } },
  winter: { dryRate: 0.55, rainbow: false, chances: { bird: 0.5, rain: 2, ball: 1, windStrong: 1.5, windLight: 0.5, sun: 0.3, friend: 1 } },
};

// ---- Season wheel (random season) ----
export const WHEEL_SPIN_TIME = 4; // s the wheel spins
export const WHEEL_RESULT_TIME = 2.5; // s the drawn season stays on screen (a tap goes on at once)

// ---- Obstacles ----
/** Scheduled weather and events; besides the obstacles also the helps (sun, a visiting friend). */
export type ObstacleType = 'ball' | 'bird' | 'rain' | 'wind' | 'sun' | 'friend';

export const OBSTACLE_TYPES: readonly ObstacleType[] = ['ball', 'bird', 'rain', 'wind', 'sun', 'friend'];
/** Obstacles and helps that can be switched on/off in the menu (all on by default). */
export type ObstacleOption = 'rain' | 'puddles' | 'bird' | 'ball' | 'windStrong' | 'windLight' | 'sun' | 'friend' | 'rainbow';
export const OBSTACLE_OPTIONS: readonly ObstacleOption[] = ['rain', 'puddles', 'bird', 'ball', 'windStrong'];
export const HELP_OPTIONS: readonly ObstacleOption[] = ['windLight', 'sun', 'friend', 'rainbow']; // things that make the game easier
export const OBSTACLE_MIN_INTERVAL = 10; // s between obstacles (divided by tempo)
export const OBSTACLE_MAX_INTERVAL = 25;
export const OBSTACLE_WARNING_TIME = 4; // s of warning before the effect (divided by tempo): time to run to the crank and cover the line
export const SAME_OBSTACLES_FOR_ALL = true; // same obstacle sequence/timing for every player
export const SAME_CLOTHES_FOR_ALL = true; // same clothes order for every player
// Cover over the drying line: the action at the crank unrolls it, another one rolls it back; it stays as it was left.
// It keeps off rain, birds and splashes; the wind and the ball still get to the laundry. It also keeps off the sun.
export const COVER_DRY_RATE = 0.5; // drying speed under the cover (1 = in the open)
export const FIRST_OBSTACLE_DELAY = 15; // s before the first obstacle (divided by tempo)
export const CAR_SPLASH_CHANCE = 0.35; // chance that each hung item gets splashed (dirty) by a car driving through a puddle
export const RAIN_DURATION = 6; // s (divided by tempo); clothes don't dry while it rains
// Sun (a help): the sky is usually cloudy; now and then the sun comes out and dries the clothes on the line at once
export const SUN_DURATION = 5; // s (divided by tempo) the sun shines
export const SUN_DRY_TIME = 0.6; // s for wet clothes on the line to dry fully in the sun (not affected by tempo)
// Rainbow (a help): stands in the sky for a while after the rain; laundry handed in meanwhile is worth more
export const RAINBOW_DURATION = 10; // s (not affected by tempo)
export const RAINBOW_MULTIPLIER = 2;
// Street traffic: cars drive by all the time and are harmless, except through rain puddles
export const TRAFFIC_CROSS_TIME = { far: 2.2, near: 2.6 }; // s to cross the screen per lane (far lane: next to the sidewalk)
export const SLOW_VEHICLE = 1.7; // how many times longer bikes, tractors etc. take to cross (far lane only)
export const TRAFFIC_INTERVAL_MIN = 3; // s between cars in one lane (not affected by tempo)
export const TRAFFIC_INTERVAL_MAX = 8;
export const PUDDLE_TIME = 10; // s puddles stay on the road after the rain; far-lane cars splash the yards then
// Winter has no puddles: snow stays on the road and doesn't bother the cars, but soon after the snowfall a plough
// clears it and throws it over the fences; laundry without a cover is soaked again. Switched with the puddles.
export const PLOUGH_DELAY = 3; // s from the end of the snowfall to the plough (not affected by tempo)
export const PLOUGH_LANE_GAP = 2.2; // s the lane stays empty behind the slow plough
export const BIRD_CROSS_TIME = 4; // s for the bird to fly across (visual)
export const BALL_FLIGHT_TIME = 0.9; // s (visual)
export const BUS_ARRIVE_TIME = 2.6; // s for the school bus to pull up (visual); the kids then hop out and kick the ball
export const KIDS_PLAY_TIME = 2.4; // s the kids play on the sidewalk before kicking the ball over the fence; a raccoon in front of the gate scares them away

// ---- DLC: extras that change the whole game, all off by default (switched on in the DLC window of the menus) ----
export const DLC_IDS = ['disasters', 'cracow', 'winter', 'pigeons', 'foam', 'chain'] as const;
export type DlcId = (typeof DLC_IDS)[number];
/** On without anybody asking. */
export const DLC_ON: readonly DlcId[] = ['chain'];

// ---- DLC: Cracow (smog outdoors: washed clothes are black again as soon as they leave the house) ----
export const SMOG_ALPHA = 0.6; // how dark the smog is (0..1)
export const SMOG_PUFFS = 34; // clouds of smoke drifting in it

// ---- DLC: winter season (Arctic frost outdoors: washed clothes freeze and never dry) ----
// In versus the raccoons wear their jackets all the time. In co-op they take one from the coat rack before going out;
// it goes back when they come in. A raccoon outdoors without a jacket freezes until the friend pulls it home.
export const COOP_RACK_CELL = [5, 2] as const; // the coat rack, by the garden door
export const COOP_WINTER_START = [[4, 2], [4, 3], [2, 2], [2, 3]] as const; // all the raccoons start in the house
export const COOP_FREEZE_TIME = 1; // s outdoors without a jacket before a raccoon turns into ice (not affected by tempo)
export const COOP_THAW_TIME = 3; // s in the house before it can move again
export const COOP_ALL_FROZEN_TIME = 6; // s after which both raccoons, frozen outdoors, are put back into the house: there is nobody left to help
export const SNOWFLAKES = 130;

// ---- DLC: pigeon mafia (pay them in bread and they fly away; or else the line and the clean basket get dirty) ----
// Not affected by tempo; the cover doesn't help: they walk in under it.
export const PIGEON_FIRST = 12; // s before the first visit
export const PIGEON_INTERVAL = [28, 38] as const; // s from one visit to the next
export const PIGEON_PATIENCE = 16; // s they wait for the bread: time to fetch it from the house
export const BREAD_TIME = 1.5; // versus: s the raccoon looks for bread in the house
export const COOP_BREAD_CELL = [3, 0] as const; // co-op: the table with bread, beside the washer
export const PIGEON_CELLS = [[0, 2], [2, 2], [3, 2], [0, 3], [2, 3]] as const; // where the boss may stand: lawn with no other use
export const COOP_PIGEON_CELLS = [[7, 2], [9, 2], [10, 2], [10, 3]] as const;

// ---- DLC: foam party (too much detergent: foam comes out of the house and fills everything) ----
// Not affected by tempo. Foam is slippery (a step into it slides one cell further) and rinses dirty laundry on the line and the lawn.
export const FOAM_FIRST = 15; // s before the first party
export const FOAM_INTERVAL = [32, 42] as const; // s from one party to the next
export const FOAM_TIME = 14; // s until the foam starts to go down
export const FOAM_SPREAD = 0.3; // s for the foam to get one cell further
export const FOAM_RISE_TIME = 1.2; // s for a cell to fill up
export const FOAM_REGROW_TIME = 6; // s for a trodden path to fill up again
export const FOAM_FALL_TIME = 2; // s for the foam to go down at the end

// ---- DLC: chain reaction (each stage changes the lawn and that sets off the next one) ----
export const CHAIN_STAGES = ['dogs', 'gorilla', 'gardener', 'downpour', 'turbo', 'cows', 'ufo'] as const;
export type ChainStage = (typeof CHAIN_STAGES)[number];
/** All times in seconds, not affected by tempo. */
export const CHAIN = {
  chance: 0.85, // that a match has a chain reaction at all (there is one at most: it ends with the house gone)
  /** It starts at a random time between these, early enough for the whole chain to fit into the match. */
  earliest: 8,
  length: 112, // the longest it takes from the warning to the shot
  minTimeLeft: 40, // none starts by itself this close to the end of the match
  warning: 2.5, // the announcement before every stage
  minTime: 10, // a stage lasts at least this long, even with its goal reached
  pace: 12, // the animals work so fast that a goal takes about this long
  /** A stage that runs this long moves on by itself (the lawn is changed as if the goal was reached). */
  timeLimit: { dogs: 17, gorilla: 16, gardener: 18, downpour: 15, turbo: 11, cows: 20, ufo: 13 } satisfies Record<ChainStage, number>,
  dogs: [3, 5], // how many (min, max)
  cows: [3, 6],
  digGoal: 0.6, // part of the lawn the dogs dig up
  manureGoal: 0.8, // part of the holes the gorilla covers
  grassLeft: 0.2, // part of the tall grass left when the UFO comes
  puddles: 0.3, // part of the lawn that is a puddle in the downpour
  /** Extra s before the next step on such a cell. */
  slow: { hole: 0.3, tall: 0.45 },
  /** s a player can't do anything. */
  stun: { manure: 1.2, gardener: 0.8, debris: 1 },
  shooPause: 4, // s the gardener leaves a chased player alone
  /**
   * The laser: the target is marked this long before the shot, then the whole house is gone: a crater is left
   * (half axes in px), no new laundry comes and nothing can be washed; what is outdoors can still be dried and handed in.
   */
  house: { markTime: 2, crater: { rx: 185, ry: 50 }, debris: 5, debrisTime: 4 },
} as const;

// ---- DLC: natural disasters ----
// Not balanced on purpose: every now and then something absurd wrecks everything. Not affected by tempo, and no cover helps.
export const DISASTER_TYPES = ['birds', 'tornado', 'diesel', 'locusts', 'sandstorm', 'flood', 'neighbour'] as const;
export type DisasterType = (typeof DISASTER_TYPES)[number];
export const FIRST_DISASTER_DELAY = 12; // s before the first disaster is announced
export const DISASTER_MIN_INTERVAL = 6; // s of peace between disasters
export const DISASTER_MAX_INTERVAL = 12;
export const DISASTER_WARNING_TIME = 3; // s from the announcement (the eagle's screech, the siren) to the disaster
export const DISASTER_DURATION: Record<DisasterType, number> = { birds: 7, tornado: 8, diesel: 7, locusts: 9, sandstorm: 9, flood: 10, neighbour: 15 }; // s
/** s after the start when a disaster hits everything at once (the tornado hits each yard when it gets there). */
export const DISASTER_STRIKE = { birds: 5, diesel: 2.5, flood: 2.5 } as const;
export const DISASTER_HIT_INTERVAL = { birds: 0.35, locusts: 0.9, sandstorm: 1 } as const; // s between single pieces of laundry hit
export const DISASTER_SHOVE_INTERVAL = { sandstorm: 0.9, flood: 1.1, tornado: 0.35, neighbour: 0.6 } as const; // s between shoves of the raccoons
export const LOCUST_BITE_INTERVAL = 1; // s between bites of a raccoon that isn't hiding in the house
export const LOCUST_BITE_POINTS = 2; // points lost per bite (never below 0)
export const NEIGHBOUR_SPEED = 2.4; // cells per second
export const NEIGHBOUR_LEAVE_TIME = 3.5; // s before the end when the neighbour staggers home
export const NEIGHBOUR_SPILL = 3; // pieces pulled out of a basket at once

// ---- Controls ----
/** Default keys of each player (KeyboardEvent.code); players can change them in the settings. */
export const KEY_BINDINGS = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', action: 'Space' },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', action: 'Enter' },
  { up: 'KeyI', down: 'KeyK', left: 'KeyJ', right: 'KeyL', action: 'KeyH' },
  { up: 'Numpad8', down: 'Numpad5', left: 'Numpad4', right: 'Numpad6', action: 'Numpad0' },
] as const;

// ---- Touch controls (one pad per touch player along the bottom of the screen) ----
export const TOUCH_MULTI_SCALE_MAX = 1.5; // on small screens the pads grow (see scene/gameLayout.ts), but not over this when players share the screen
export const TOUCH_BUTTON_SIZE = 100; // direction buttons (diameter)
export const TOUCH_BUTTON_SPACING = 74; // distance of a direction button from the pad center
export const TOUCH_DEAD_ZONE = 18; // px around the cross center that press no direction (the whole cross is one touch area)
export const TOUCH_ACTION_SLOP = 24; // px of extra touch area around the action button
export const TOUCH_ACTION_SIZE = 164; // action button (diameter)
export const TOUCH_PAD_ALPHA = 0.8;

// ---- Raccoons ----
export const RACCOON_COUNT = 20;
/** Raccoons of players 1-4 before anyone chooses: two boys and two girls. */
export const DEFAULT_RACCOONS = [0, 10, 19, 11];
// Signature color of each raccoon: outfit, highlights, touch pad ring, HUD.
export const RACCOON_COLORS = [
  0xb8a9c9, 0xf4a6a6, 0xa6d8f4, 0xf4d9a6, 0xa6f4c3,
  0xf4a6e1, 0xd0f4a6, 0xf4c1a6, 0xa6b5f4, 0xe6e6a6,
  0xe58080, 0x8fd3e8, 0xb98ae0, 0xffb7d5, 0x7fa8f0,
  0xffd75e, 0xa9b7c4, 0xff9f80, 0xcf9f6a, 0x84cf7a,
] as const;

// ---- Garden grid (players move cell by cell, like chess) ----
export const GARDEN_COLS = 5;
export const GARDEN_ROWS = 4; // row 0 is next to the house, the last row is next to the fence
export const WIRE_ROW = 1; // row the drying line runs along
export const GATE_COL = 1; // column of the gate and of the path to the door (keep 0..2 so the house fits in the yard)

// ---- Wind (light wind dries faster, strong wind blows clothes off the line) ----
export const WIND_DURATION_MIN = 6; // s
export const WIND_DURATION_MAX = 10; // s
export const WIND_LIGHT_DRY_SPEEDUP = 1.5; // drying speed multiplier during light wind
export const WIND_STRONG_DROP_CHANCE = 0.25; // chance per second that a hung item is blown off in strong wind

// ---- Clouds ----
export const CLOUD_COUNT = 6;
export const CLOUD_SHAPE_COUNT = 10; // random cloud shapes generated at startup
export const CLOUD_DRIFT_SPEED = 5; // px/s without wind
export const CLOUD_WIND_PUSH_LIGHT = 70; // extra px/s in light wind
export const CLOUD_WIND_PUSH_STRONG = 260; // extra px/s in strong wind

// ---- Audio (everything is synthesized in code) ----
export const MUSIC_VOLUME = 0.14; // 0..1
export const SFX_VOLUME = 0.5; // 0..1
export const TIME_TICK_FROM = 10; // s left when the clock starts ticking

// ---- Frame rate ----
export const FPS_OPTIONS = [30, 60] as const;
export const DEFAULT_FPS = 60;
