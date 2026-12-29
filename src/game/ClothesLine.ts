import {
  CAR_SPLASH_CHANCE,
  CLOTHES,
  COVER_DRY_RATE,
  PUDDLE_TIME,
  SUN_DRY_TIME,
  WIND_LIGHT_DRY_SPEEDUP,
  WIND_STRONG_DROP_CHANCE,
  type ClothesType,
} from '../config';
import type { Rng } from '../core/rng';

/** dirty → (washed) wet → (dried) dry → (co-op only: folded on the table) folded. */
export type ClothesState = 'dirty' | 'wet' | 'dry' | 'folded';

export interface ClothesItem {
  id: number;
  type: ClothesType;
  state: ClothesState;
  /** How dry wet clothes were when taken off the line early (0..1); hung again they go on from there. */
  dried?: number;
  /** Black with exhaust fumes (until washed). */
  sooty?: boolean;
  /** Frozen solid (until washed): wet clothes that never dry. */
  iced?: boolean;
}

export interface LineSlot {
  col: number;
  row: number;
  item: ClothesItem | null;
  /** Seconds of drying left (already divided by tempo). */
  dryLeft: number;
  dryTotal: number;
}

/** Clothes lying on the lawn (blown or knocked off the line, or laid down by a player); pick them up with the action. */
export interface GroundItem {
  item: ClothesItem;
  col: number;
  row: number;
  /** Slot it fell from (for the falling animation); -1: a player laid it down. */
  fromSlot: number;
}

/** A piece of laundry anywhere in a yard (`store`: in a basket or a pile). */
export interface PlacedLaundry {
  where: 'line' | 'ground' | 'store' | 'paws';
  item: ClothesItem;
  col: number;
  row: number;
}

/** Removes the matching elements of an array in place. */
export function dropAll<T>(items: T[], gone: (item: T) => boolean): void {
  items.splice(0, items.length, ...items.filter((i) => !gone(i)));
}

export type WindState = 'none' | 'light' | 'strong';

/** Where clothes knocked off the line land: the row in front of the line, within these columns. */
export interface DropArea {
  row: number;
  minCol: number;
  maxCol: number;
}

/**
 * A drying line in a garden with the weather around it: clothes hanging on the slots dry over time,
 * rain soaks them, wind dries them faster or blows them onto the lawn, the sun dries them at once,
 * and the obstacles (bird, ball, car splashes) hit them. Shared by both game modes.
 */
export class ClothesLine {
  readonly slots: LineSlot[];
  readonly ground: GroundItem[] = [];
  raining = false;
  /** The sun is out: wet clothes on the line dry within SUN_DRY_TIME. */
  sunny = false;
  /** Seconds the rain puddles in front of the yard still last after the rain. */
  puddleLeft = 0;
  wind: WindState = 'none';
  /** The cover is out over the line. */
  covered = false;
  /** Paid pigeons keep the bird, the ball and the splashes away. */
  guarded = false;
  /** Seconds left of an announced or running event the cover helps against. */
  private threatLeft = 0;

  /** `rng`: which clothes the obstacles hit. */
  constructor(
    private readonly rng: Rng,
    private readonly tempo: number,
    slotCells: { col: number; row: number }[],
    private readonly drop: DropArea,
    /** Whether rain leaves puddles that passing cars splash through. */
    private readonly puddles = true,
  ) {
    this.slots = slotCells.map(({ col, row }) => ({ col, row, item: null, dryLeft: 0, dryTotal: 1 }));
  }

  /** Puddles lie on the road during the rain and for a while after it; passing cars splash through them. */
  get hasPuddle(): boolean {
    return (this.raining && this.puddles) || this.puddleLeft > 0;
  }

  /** Clean clothes hang uncovered and something is coming: covering the line is the most urgent thing to do. */
  get needsCover(): boolean {
    return !this.covered && this.threatLeft > 0 && this.occupiedSlots((item) => item.state !== 'dirty' && !item.iced).length > 0;
  }

  /** The danger is over and the cover only keeps the sun off the wet clothes: time to roll it back. */
  get needsUncover(): boolean {
    return this.covered && this.threatLeft === 0 && !this.hasPuddle && this.occupiedSlots((item) => item.state === 'wet' && !item.iced).length > 0;
  }

  /** An event the cover helps against comes (and passes) within `seconds`. */
  threaten(seconds: number): void {
    this.threatLeft = Math.max(this.threatLeft, seconds);
  }

  /** One turn of the crank: unrolls the cover or rolls it back. Rain that falls meanwhile soaks the uncovered clothes. */
  turnCrank(): 'cover' | 'uncover' {
    this.covered = !this.covered;
    if (this.raining && !this.covered) this.soak();
    return this.covered ? 'cover' : 'uncover';
  }

  update(dt: number): void {
    this.threatLeft = Math.max(0, this.threatLeft - dt);
    if (this.puddleLeft > 0) this.puddleLeft = Math.max(0, this.puddleLeft - dt);
    const shade = this.covered ? COVER_DRY_RATE : this.raining ? 0 : 1;
    const dryRate = shade * (this.wind === 'light' ? WIND_LIGHT_DRY_SPEEDUP : 1); // the wind blows under the cover too
    this.slots.forEach((s, i) => {
      if (!s.item) return;
      if (this.wind === 'strong' && this.rng.next() < 1 - Math.pow(1 - WIND_STRONG_DROP_CHANCE, dt)) {
        this.dropFromSlot(i, 1); // blown to the right, with the wind
        return;
      }
      if (s.item.state === 'wet' && !s.item.iced) {
        s.dryLeft -= this.sunny && !this.covered ? (dt * s.dryTotal) / SUN_DRY_TIME : dt * dryRate;
        if (s.dryLeft <= 0) {
          s.dryLeft = 0;
          s.item.state = 'dry';
        }
      }
    });
  }

  slotAt(col: number, row: number): LineSlot | undefined {
    return this.slots.find((s) => s.col === col && s.row === row);
  }

  /** Index of the topmost item lying on the lawn in this cell, or -1. */
  groundAt(col: number, row: number): number {
    let g = this.ground.length - 1;
    while (g >= 0 && (this.ground[g].col !== col || this.ground[g].row !== row)) g--;
    return g;
  }

  /** Puts clothes on a line slot: wet ones start drying (or go on, when they were taken down early), dry ones just hang. */
  hangOn(slot: LineSlot, item: ClothesItem): void {
    slot.item = item;
    slot.dryTotal = CLOTHES[item.type].dryTime / this.tempo;
    slot.dryLeft = item.state === 'wet' ? slot.dryTotal * (1 - (item.dried ?? 0)) : 0;
    delete item.dried;
  }

  /** Takes the clothes off a slot (there must be some). */
  takeOff(slot: LineSlot): ClothesItem {
    const item = slot.item!;
    slot.item = null;
    if (item.state === 'wet') item.dried = 1 - slot.dryLeft / slot.dryTotal;
    return item;
  }

  /** A player lays clothes down on the ground. */
  layDown(item: ClothesItem, col: number, row: number): void {
    this.ground.push({ item, col, row, fromSlot: -1 });
  }

  // ---- obstacles and weather ----

  private occupiedSlots(filter: (item: ClothesItem) => boolean = () => true): number[] {
    return this.slots.flatMap((s, i) => (s.item && filter(s.item) ? [i] : []));
  }

  private pickSlot(filter?: (item: ClothesItem) => boolean): number | null {
    const options = this.occupiedSlots(filter);
    return options.length ? this.rng.pick(options) : null;
  }

  /** A car drives by in the lane next to the sidewalk: harmless unless there's a puddle. */
  splashByCar(): number[] {
    if (!this.hasPuddle || this.covered || this.guarded) return [];
    const hit = this.occupiedSlots((item) => item.state !== 'dirty').filter(() => this.rng.next() < CAR_SPLASH_CHANCE);
    for (const i of hit) this.slots[i].item!.state = 'dirty';
    return hit;
  }

  /** Bird: picks one random spot (line slot) to drop on, whatever hangs there (or nothing). */
  birdAim(): number {
    return Math.floor(this.rng.next() * this.slots.length);
  }

  /** The bird's dropping lands on a slot: the item there gets dirty (unless it was taken down meanwhile). */
  birdHit(slot: number): boolean {
    const item = this.slots[slot].item;
    if (!item || item.state === 'dirty' || this.covered || this.guarded) return false;
    item.state = 'dirty';
    return true;
  }

  /** Ball: knocks one hung item onto the lawn. */
  ballHit(): number | null {
    if (this.guarded) return null;
    const i = this.pickSlot();
    if (i !== null) this.dropFromSlot(i, 0);
    return i;
  }

  /** Rain soaks everything again (drying restarts) and stops drying while it lasts, unless the line is covered. */
  setRain(on: boolean): void {
    this.raining = on;
    if (!on) {
      this.puddleLeft = this.puddles ? PUDDLE_TIME : 0;
      return;
    }
    if (!this.covered) this.soak();
  }

  /** Foam: dirty clothes on the line and the lawn are clean and wet again in the cells it covers. */
  rinse(covers: (cell: { col: number; row: number }) => boolean): void {
    const rinsed = (item: ClothesItem) => {
      item.state = 'wet';
      delete item.sooty;
    };
    for (const s of this.slots) {
      if (s.item?.state !== 'dirty' || !covers(s)) continue;
      rinsed(s.item);
      s.dryLeft = s.dryTotal;
    }
    for (const g of this.ground) if (g.item.state === 'dirty' && covers(g)) rinsed(g.item);
  }

  /** Unpaid pigeons: everything on the line gets dirty, covered or not. */
  bombard(): void {
    for (const { item } of this.slots) {
      if (!item) continue;
      item.state = 'dirty';
      delete item.dried;
    }
  }

  /** Makes everything clean on the line and the lawn wet through. */
  soak(): void {
    for (const s of this.slots) {
      if (s.item && s.item.state !== 'dirty') {
        s.item.state = 'wet';
        s.dryLeft = s.dryTotal;
      }
    }
    for (const { item, col } of this.ground) {
      if (col < this.drop.minCol || item.state === 'dirty') continue; // under a roof (the co-op house)
      item.state = 'wet';
      delete item.dried;
    }
  }

  /** Something thrown about lands on the lawn in front of the line. */
  spill(item: ClothesItem, col: number): void {
    this.ground.push({ item, col: Math.max(this.drop.minCol, Math.min(this.drop.maxCol, col)), row: this.drop.row, fromSlot: -1 });
  }

  /** Whether a column belongs to the garden (in co-op the house comes first). */
  inGarden(col: number): boolean {
    return col >= this.drop.minCol;
  }

  /** Everything on the line and the lawn, and where it is. */
  laundry(): PlacedLaundry[] {
    return [
      ...this.slots.flatMap(({ item, col, row }) => (item ? [{ where: 'line' as const, item, col, row }] : [])),
      ...this.ground.map(({ item, col, row }) => ({ where: 'ground' as const, item, col, row })),
    ];
  }

  /** Takes these pieces off the line and the lawn for good. */
  removeLaundry(gone: ReadonlySet<ClothesItem>): void {
    for (const s of this.slots) if (s.item && gone.has(s.item)) s.item = null;
    dropAll(this.ground, (g) => gone.has(g.item));
  }

  setWind(strength: WindState): void {
    this.wind = strength;
  }

  /** Sun: everything wet on the line (also what gets hung meanwhile) dries almost at once. */
  setSun(on: boolean): void {
    this.sunny = on;
  }

  /** Item falls onto the lawn in front of its slot (`dx`: extra columns to the side). Clean clothes are wet again. */
  private dropFromSlot(i: number, dx: number): void {
    const s = this.slots[i];
    const item = s.item!;
    s.item = null;
    if (item.state === 'dry') item.state = 'wet';
    const col = Math.max(this.drop.minCol, Math.min(this.drop.maxCol, s.col + dx));
    this.ground.push({ item, col, row: this.drop.row, fromSlot: i });
  }
}
