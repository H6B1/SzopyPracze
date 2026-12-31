import Phaser from 'phaser';
import { VIEW } from '../core/view';
import {
  COOP_BREAD_CELL,
  COOP_CHUTE_CELL,
  COOP_KIDS_COUNT,
  COOP_RACK_CELL,
  COOP_READY_BASKET_CELL,
  COOP_WASHER_CELL,
  COOP_WIRE_ROWS,
  MOVE_TIME,
  RACCOON_COLORS,
} from '../config';
import { LANE_Y } from '../scene/drawStreet';
import { FENCE_Y } from '../scene/layout';
import { KID_SPECS } from './raccoons';
import { audio } from '../audio/AudioEngine';
import { coopLineGroundY, floorDepth, type CoopAnchors } from '../scene/drawCoop';
import { PAL } from '../scene/palette';
import { UI, UI_FONT } from '../ui/theme';
import type { ClothesItem } from './ClothesLine';
import { BREAD_TABLE_SIZE, COOP_TEX, RACK_SIZE, WASHER_SIZE } from './coopTextures';
import { type CoopEvent, type CoopModel } from './CoopModel';
import { eventWord } from '../i18n';
import { CoverView } from './CoverView';
import { GateView } from './GateView';
import { Guide } from './Guide';
import type { Task } from './tasks';
import { LOOK } from '../scene/season';
import { ICE_TINT, SOOT_TINT, TEX, WET_TINT } from './textures';
import { BUS_DOOR_DX, BUS_W } from './vehicles';
import type { CellPos } from './YardModel';

type Cell = readonly [number, number];

const LAWN_SPREAD = 16; // px between clothes lying in one cell
const CARRY_OFFSET_Y = -122; // carried item above the raccoon's head
const BASKET_SPOTS = [
  [-16, -26, -12],
  [16, -28, 14],
  [0, -36, -4],
  [2, -22, 8],
  [-24, -18, -24],
]; // clean clothes poking out of a carried basket
const PILE_SHOWN = 5; // clothes drawn in a pile (the badge tells the rest)
const PILE_OFFSETS = [
  [-16, 0, -14],
  [14, -4, 18],
  [-2, -12, 4],
  [-12, -20, -22],
  [10, -26, 12],
];
const STEAM_EVERY = 0.12;
const RING_R = 30; // washing progress ring above the washer
const BUS_DEPTH = 1302; // like the school bus of the ball obstacle: in the near lane, below the touch pads
const KID_Y = FENCE_Y + 22; // feet on the sidewalk
const KID_GAP = 0.05; // part of the arrival between two kids
// parts of the arrival (0..1, see CoopModel.arrival): the bus pulls up, each kid hops out, walks to the stairs, climbs, vanishes upstairs
const BUS_IN = 0.1;
const BUS_OUT = [0.28, 0.5] as const;
const KID_HOP = [0.1, 0.17] as const;
const KID_WALK = [0.17, 0.68] as const; // gate, garden, doors, room
const KID_CLIMB = [0.68, 0.83] as const;
const GATE_OPEN = [0.14, 0.34] as const; // the last kid is through by then
const KID_FADE = 0.05;
const BADGE_DEPTH = 880; // count badges stay readable over the walls (below the progress bars)


/** The point `k` (0..1) of the way along a path of straight segments. */
function pointOnPath(path: { x: number; y: number }[], k: number): { x: number; y: number } {
  const lengths = path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.y - path[i].y));
  let left = k * lengths.reduce((a, b) => a + b, 0);
  let i = 0;
  while (i < lengths.length - 1 && left > lengths[i]) left -= lengths[i++];
  const u = lengths[i] ? Math.min(1, left / lengths[i]) : 1;
  return { x: path[i].x + (path[i + 1].x - path[i].x) * u, y: path[i].y + (path[i + 1].y - path[i].y) * u };
}

/** Shows a piece of clothing: dirty, wet or dry. */
function setClothes(img: Phaser.GameObjects.Image, c: ClothesItem | null | undefined): void {
  img.setVisible(!!c);
  if (!c) return;
  const iced = c.iced && c.state !== 'dirty';
  img.setTexture(iced ? TEX.clothesIced(c.type) : TEX.clothes(c.type, c.state === 'dirty'));
  if (c.sooty) img.setTint(SOOT_TINT);
  else if (c.state === 'wet' && !iced) img.setTint(WET_TINT);
  else img.clearTint();
}

interface PlayerView {
  body: Phaser.GameObjects.Container;
  raccoon: Phaser.GameObjects.Image;
  /** Which raccoon it is. */
  look: number;
  /** The block of ice around a frozen one. */
  ice: Phaser.GameObjects.Image;
  /** For the pigeons, in the paw. */
  bread: Phaser.GameObjects.Image;
  /** Its jacket on the coat rack (only in winter). */
  hung: Phaser.GameObjects.Image | null;
  /** One dirty thing above the head. */
  dirty: Phaser.GameObjects.Image;
  /** The clean basket with its clothes poking out. */
  basket: Phaser.GameObjects.Container;
  clothes: Phaser.GameObjects.Image[];
  last: CellPos;
  color: number;
}

/** Draws the co-op house and garden's dynamic objects from the CoopModel every frame. */
export class CoopView {
  private readonly players: PlayerView[];
  /** Show each player what to do next. */
  readonly guides: Guide[];
  private readonly covers: CoverView[];
  private readonly gate: GateView;
  private readonly top: Phaser.GameObjects.Graphics; // progress bars and rings, above everything
  private readonly slotItems: Phaser.GameObjects.Image[];
  private readonly groundItems = new Map<number, Phaser.GameObjects.Image>();
  private pileImages: Phaser.GameObjects.GameObject[] = [];
  private pileKey = '';
  private readonly drum: Phaser.GameObjects.Image[];
  private readonly porthole: { x: number; y: number };
  private readonly washerTop: { x: number; y: number };
  private readonly fill: Phaser.GameObjects.Graphics; // the washer's dots: how much is in
  private readonly bus: Phaser.GameObjects.Image;
  private readonly kids: Phaser.GameObjects.Image[];
  private arrivalsSeen = 0;
  /** What stands in the house and goes down with it. */
  private readonly indoorThings: Phaser.GameObjects.Image[] = [];
  private readonly readyBasket: Phaser.GameObjects.Image;
  private kidsOut = false;
  private chuteDrops = 0;
  private washerWas = 'open';
  private time = 0;
  private steamLeft = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly model: CoopModel,
    private readonly anchors: CoopAnchors,
    raccoons: number[],
    winter = false,
  ) {
    this.top = scene.add.graphics().setDepth(900);

    // stations stand on the front middle of their cell
    const washer = this.station(COOP_WASHER_CELL, COOP_TEX.washer, WASHER_SIZE);
    const basketAt = this.cell(COOP_READY_BASKET_CELL);
    this.readyBasket = scene.add.image(basketAt.x, basketAt.y + 10, COOP_TEX.readyBasket).setOrigin(0.5, 0.92).setDepth(floorDepth(basketAt.x, basketAt.y + 10));

    // washer: clothes tumbling behind the porthole, dots above it telling how much is in
    this.porthole = { x: washer.x + WASHER_SIZE.porthole.x - WASHER_SIZE.foot.x, y: washer.y + WASHER_SIZE.porthole.y - WASHER_SIZE.foot.y };
    this.washerTop = { x: washer.x + 12, y: washer.y - WASHER_SIZE.foot.y + 10 };
    this.drum = Array.from({ length: model.team.washer }, () =>
      scene.add.image(this.porthole.x, this.porthole.y, TEX.clothes('shirt')).setScale(0.42).setVisible(false).setDepth(floorDepth(washer.x, washer.y, 0.1)),
    );
    this.fill = scene.add.graphics().setDepth(901);

    // clothes on the lines
    this.slotItems = anchors.lineSlots.map((s) =>
      scene.add.image(s.pegX, s.pegY + 6, TEX.clothes('shirt')).setOrigin(0.5, 0).setVisible(false).setDepth(coopLineGroundY(anchors.grid, COOP_WIRE_ROWS.findIndex((row) => row === s.row)) + 0.5),
    );

    this.covers = anchors.covers.map((cover, k) => new CoverView(scene, cover, coopLineGroundY(anchors.grid, k) + 0.6));
    this.gate = new GateView(scene, anchors.fx.gate);

    // the kids coming home on the school bus (shown while the model has an arrival)
    this.bus = scene.add.image(0, LANE_Y.near, TEX.bus(LOOK.bus)).setOrigin(0.5, 0.81).setDepth(BUS_DEPTH).setVisible(false);
    this.kids = Array.from({ length: COOP_KIDS_COUNT[1] }, (_, i) => scene.add.image(0, 0, TEX.kid(i % KID_SPECS.length)).setOrigin(0.5, 1).setVisible(false));

    // the coat rack with a jacket for each raccoon
    const rack = winter ? this.station(COOP_RACK_CELL, COOP_TEX.rack, RACK_SIZE) : null;

    if (model.pigeons) this.station(COOP_BREAD_CELL, COOP_TEX.breadTable, BREAD_TABLE_SIZE);

    // the two raccoons
    this.players = model.players.map((p, i) => {
      const dirty = scene.add.image(0, CARRY_OFFSET_Y, TEX.clothes('shirt')).setOrigin(0.5, 1).setVisible(false);
      const clothes = BASKET_SPOTS.map(([dx, dy, angle]) => scene.add.image(dx, dy, TEX.clothes('shirt')).setScale(0.62).setAngle(angle).setVisible(false));
      const basket = scene.add
        .container(0, CARRY_OFFSET_Y, [...clothes, scene.add.image(0, 0, TEX.basketClean).setOrigin(0.5, 0.92).setScale(0.62)])
        .setVisible(false);
      const raccoon = scene.add.image(0, 4, TEX.raccoon(raccoons[i])).setOrigin(0.5, 0.95);
      const ice = scene.add.image(0, 10, COOP_TEX.ice).setOrigin(0.5, 1).setVisible(false);
      const bread = scene.add.image(-28, -34, COOP_TEX.bread).setScale(0.8).setVisible(false);
      const hook = RACK_SIZE.hooks[i];
      const hung = rack && scene.add
        .image(rack.x + hook.x - RACK_SIZE.foot.x, rack.y + hook.y - RACK_SIZE.foot.y, COOP_TEX.jacket)
        .setOrigin(0.5, 0.05)
        .setTint(RACCOON_COLORS[raccoons[i]])
        .setDepth(floorDepth(rack.x, rack.y, 0.1));
      const body = scene.add.container(0, 0, [
        scene.add.image(0, 0, TEX.shadow),
        raccoon,
        ice,
        dirty,
        basket,
        bread,
      ]);
      const at = this.cellPos(p.pos);
      body.setPosition(at.x, at.y);
      return { body, raccoon, look: raccoons[i], ice, bread, hung, dirty, basket, clothes, last: { ...p.pos }, color: RACCOON_COLORS[raccoons[i]] };
    });

    this.guides = this.players.map((v, i) => new Guide(scene, model, i, anchors.grid, v.color, (task) => this.above(task)));
  }

  private cell([col, row]: Cell): { x: number; y: number } {
    return this.anchors.grid.cellCenter(col, row);
  }

  private cellPos(c: CellPos): { x: number; y: number } {
    return this.anchors.grid.cellCenter(c.col, c.row);
  }

  /** A station image standing on the front middle of its cell; returns that foot point. */
  private station([col, row]: Cell, texture: string, size: { w: number; h: number; foot: { x: number; y: number } }): { x: number; y: number } {
    const at = this.anchors.grid.corner(col + 0.5, row + 1);
    const foot = { x: at.x + 6, y: at.y - 4 };
    const image = this.scene.add
      .image(foot.x, foot.y, texture)
      .setOrigin(size.foot.x / size.w, size.foot.y / size.h)
      .setDepth(floorDepth(foot.x, foot.y));
    this.indoorThings.push(image);
    return foot;
  }

  /** The UFO took the house: everything in it is gone, the ready basket stands in the garden. */
  ruinHouse(): void {
    this.indoorThings.forEach((o) => o.setVisible(false));
    this.players.forEach((v) => v.hung?.setAlpha(0));
    const at = this.cell(this.model.readyCell);
    const depth = floorDepth(at.x, at.y + 10);
    this.readyBasket.setPosition(at.x, at.y + 10).setDepth(depth);
  }

  update(dt: number): void {
    this.time += dt;
    const m = this.model;

    m.players.forEach((p, i) => {
      const v = this.players[i];
      if (p.pos.col !== v.last.col || p.pos.row !== v.last.row) {
        v.last = { ...p.pos };
        const to = this.cellPos(p.pos);
        this.scene.tweens.killTweensOf(v.body);
        this.scene.tweens.add({ targets: v.body, x: to.x, y: to.y, duration: MOVE_TIME * 1000, ease: 'Sine.easeOut' });
      }
      v.body.setDepth(floorDepth(v.body.x, v.body.y, 0.2));
      v.raccoon.setTexture(p.jacket ? TEX.raccoonWinter(v.look) : TEX.raccoon(v.look));
      if (p.frozen) v.raccoon.setTint(ICE_TINT);
      else v.raccoon.clearTint();
      v.ice.setVisible(p.frozen);
      v.bread.setVisible(m.pigeons?.breadWith === i);
      v.hung?.setVisible(!p.jacket);
      const dirty = p.carrying.length === 1 && p.carrying[0].state === 'dirty'; // a basket that got dirty stays a basket
      setClothes(v.dirty, dirty ? p.carrying[0] : null);
      v.basket.setVisible(!dirty && p.carrying.length > 0);
      v.clothes.forEach((img, k) => setClothes(img, dirty ? null : p.carrying[k]));
    });

    m.line.slots.forEach((s, i) => {
      const img = this.slotItems[i];
      setClothes(img, s.item);
      img.setAngle(s.item?.state === 'dry' ? Math.sin(this.time * 6) * 6 : 0);
    });

    this.covers.forEach((cover) => cover.update(m.line.covered));
    this.syncPiles();
    this.syncGround();
    this.syncWasher();
    this.syncKids();
    this.gate.update(m.gate.open || this.kidsAtGate);
    this.syncChute();
    this.guides.forEach((guide) => guide.update(dt));
    this.drawOverlay();
    this.updateSteam(dt);
  }

  /** Piles of clothes on the floor: rebuilt when anything in them changes. */
  private syncPiles(): void {
    const key = this.model.piles.map((p) => `${p.col},${p.row}:${p.items.map((i) => `${i.id}${i.state[0]}${i.sooty ? 's' : ''}${i.iced ? 'i' : ''}`).join('.')}`).join('|');
    if (key === this.pileKey) return;
    this.pileKey = key;
    this.pileImages.forEach((o) => o.destroy());
    this.pileImages = [];
    for (const pile of this.model.piles) {
      const at = this.cell([pile.col, pile.row]);
      const depth = floorDepth(at.x, at.y, 0.1); // under a raccoon in the same cell (0.2), with room for the stack and badge
      pile.items.slice(-PILE_SHOWN).forEach((item, k) => {
        const [dx, dy, angle] = PILE_OFFSETS[k];
        const img = this.scene.add.image(at.x + dx, at.y + 14 + dy, TEX.clothes('shirt')).setOrigin(0.5, 0.8).setScale(0.72).setAngle(angle).setDepth(depth + k * 0.005);
        setClothes(img, item);
        this.pileImages.push(img);
      });
      if (pile.items.length > 1) {
        const count = this.scene.add.text(0, 1, String(pile.items.length), { fontFamily: UI_FONT, fontSize: '24px', color: UI.inkCss, fontStyle: 'bold' }).setOrigin(0.5);
        const badge = this.scene.add.container(at.x + 34, at.y - 34, [this.scene.add.image(0, 0, TEX.badge).setScale(0.85), count]).setDepth(BADGE_DEPTH);
        this.pileImages.push(badge);
      }
    }
  }

  /** Clothes on the lawn: new ones fall from their peg, picked-up ones disappear. */
  private syncGround(): void {
    const present = new Set<number>();
    for (const g of this.model.line.ground) {
      present.add(g.item.id);
      let img = this.groundItems.get(g.item.id);
      if (!img) {
        const at = this.cellPos(g);
        const to = { x: at.x + ((g.item.id % 3) - 1) * LAWN_SPREAD, y: at.y }; // several in one cell stay visible
        const from = g.fromSlot < 0 ? { x: at.x, y: at.y - 100 } : { x: this.anchors.lineSlots[g.fromSlot].pegX, y: this.anchors.lineSlots[g.fromSlot].pegY + 6 }; // off the line or out of the paws
        const angle = (g.item.id % 2 ? 1 : -1) * 70;
        img = this.scene.add.image(from.x, from.y, TEX.clothes(g.item.type)).setOrigin(0.5, 0.5).setDepth(floorDepth(to.x, to.y, 0.1));
        this.scene.tweens.add({ targets: img, x: to.x, y: to.y - 8, angle, scale: 0.85, duration: 450, ease: 'Bounce.easeOut' });
        this.groundItems.set(g.item.id, img);
      }
      setClothes(img, g.item);
    }
    for (const [id, img] of this.groundItems) {
      if (present.has(id)) continue;
      img.destroy();
      this.groundItems.delete(id);
    }
  }

  /** Clothes in the drum (tumbling while it washes), the dose count, and a bottle asking for detergent. */
  private syncWasher(): void {
    const m = this.model;
    const washing = m.washerState === 'washing';
    if (m.washerState === 'done' && this.washerWas === 'washing') audio.play('washDone');
    this.washerWas = m.washerState;
    this.drum.forEach((img, k) => {
      const item: ClothesItem | undefined = m.washer[k];
      setClothes(img, item);
      if (!item) return;
      const a = (washing ? this.time * 7 : 0.4) + (k * Math.PI * 2) / m.team.washer;
      const r = washing ? 13 : 10;
      img.setPosition(this.porthole.x + Math.cos(a) * r, this.porthole.y + 6 + Math.sin(a) * r * (washing ? 1 : 0.5)).setAngle(washing ? (a * 180) / Math.PI : 0);
    });
    this.fill.clear();
    if (m.washerState !== 'open' || m.houseGone) return;
    for (let k = 0; k < m.team.washer; k++) {
      const x = this.washerTop.x + 10 + (k - (m.team.washer - 1) / 2) * 30;
      const y = this.washerTop.y - 22;
      this.fill.fillStyle(k < m.washer.length ? PAL.teal : 0xffffff, 1).fillCircle(x, y, 12);
      this.fill.lineStyle(4, UI.ink, 1).strokeCircle(x, y, 12);
    }
  }

  /** A school bus of the arriving kids stands or drives in the street. */
  get busInStreet(): boolean {
    return this.bus.visible && this.bus.x < VIEW.right + BUS_W / 2;
  }

  /** The gate swings open for the kids coming home and shuts behind them. */
  private get kidsAtGate(): boolean {
    const a = this.model.arrival;
    const t = a ? 1 - a.left / a.total : 0;
    return t > GATE_OPEN[0] && t < GATE_OPEN[1];
  }

  /**
   * The bus pulls up at the garden gate, the kids hop out, walk through the gate, the garden and the doors
   * to the stairs and vanish upstairs.
   */
  private syncKids(): void {
    const a = this.model.arrival;
    this.bus.setVisible(!!a);
    if (!a) {
      this.kids.forEach((k) => k.setVisible(false));
      return;
    }
    if (this.model.arrivals !== this.arrivalsSeen) {
      this.arrivalsSeen = this.model.arrivals;
      this.kidsOut = false;
      audio.play('busHorn');
    }
    const t = 1 - a.left / a.total;
    const part = (from: number, to: number) => Phaser.Math.Clamp((t - from) / (to - from), 0, 1);
    const lerp = (p: { x: number; y: number }, q: { x: number; y: number }, k: number) => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k });
    const route = this.anchors.kidsRoute;
    const gate = route[0];
    const stopX = gate.x + 40 - BUS_DOOR_DX;
    const busX =
      t < BUS_IN
        ? VIEW.left - BUS_W + (stopX - VIEW.left + BUS_W) * Phaser.Math.Easing.Cubic.Out(part(0, BUS_IN))
        : stopX + (VIEW.right + BUS_W - stopX) * Phaser.Math.Easing.Cubic.In(part(BUS_OUT[0], BUS_OUT[1]));
    this.bus.setX(busX);
    if (!this.kidsOut && t >= KID_HOP[0]) {
      this.kidsOut = true;
      audio.play('kids');
    }
    const busDoor = { x: stopX + BUS_DOOR_DX, y: LANE_Y.near - 40 };
    this.kids.forEach((kid, i) => {
      const d = i * KID_GAP;
      const visible = i < a.kids && t >= KID_HOP[0] + d && t < KID_CLIMB[1] + d + KID_FADE;
      kid.setVisible(visible);
      if (!visible) return;
      const curb = { x: gate.x, y: KID_Y };
      let at: { x: number; y: number };
      let ground: number;
      if (t < KID_WALK[0] + d) {
        const k = part(KID_HOP[0] + d, KID_HOP[1] + d);
        at = lerp(busDoor, curb, k);
        at.y -= Math.abs(Math.sin(Math.PI * 3 * k)) * 20;
        ground = k < 0.5 ? BUS_DEPTH - 1 : KID_Y;
      } else if (t < KID_CLIMB[0] + d) {
        const k = part(KID_WALK[0] + d, KID_WALK[1] + d);
        at = pointOnPath([curb, ...route], k);
        ground = at.y;
        at = { x: at.x, y: at.y - Math.abs(Math.sin(Math.PI * 24 * k)) * 7 };
      } else {
        const u = part(KID_CLIMB[0] + d, KID_CLIMB[1] + d);
        const step = this.anchors.stairs(u);
        at = { x: step.x, y: step.y - Math.abs(Math.sin(Math.PI * 10 * u)) * 6 }; // a little hop on each step
        ground = step.groundY;
      }
      kid.setPosition(at.x, at.y).setDepth(ground > 1000 ? ground : floorDepth(at.x, ground, 0.2));
      kid.setAlpha(1 - part(KID_CLIMB[1] + d, KID_CLIMB[1] + d + KID_FADE));
    });
  }

  /** A puff at the chute mouth whenever clothes fall out of it. */
  private syncChute(): void {
    if (this.model.chuteDrops === this.chuteDrops) return;
    this.chuteDrops = this.model.chuteDrops;
    audio.play('chute');
    const from = this.anchors.chute;
    const to = this.cell(COOP_CHUTE_CELL);
    for (let k = 0; k < 3; k++) {
      const img = this.scene.add.image(from.x, from.y, TEX.clothes(['socks', 'shirt', 'pants'][k] as 'socks', true)).setScale(0.6).setDepth(floorDepth(to.x, to.y, 1));
      this.scene.tweens.add({
        targets: img,
        x: to.x + (k - 1) * 14,
        y: to.y + 4,
        angle: (k - 1) * 160,
        duration: 380,
        delay: k * 90,
        ease: 'Quad.easeIn',
        onComplete: () => img.destroy(),
      });
    }
  }

  /** Drying bars and the washing ring. */
  private drawOverlay(): void {
    const top = this.top.clear();
    const m = this.model;

    const bar = (x: number, y: number, k: number, color: number) => {
      const w = 56;
      top.fillStyle(UI.ink, 0.6).fillRoundedRect(x - w / 2 - 3, y - 3, w + 6, 14, 6);
      top.fillStyle(0xffffff, 1).fillRoundedRect(x - w / 2, y, w, 8, 4);
      top.fillStyle(color, 1).fillRoundedRect(x - w / 2, y, Math.max(8, w * k), 8, 4);
    };
    m.line.slots.forEach((s, i) => {
      if (s.item?.state !== 'wet' || s.item.iced) return;
      const peg = this.anchors.lineSlots[i];
      bar(peg.pegX, peg.pegY - 26, 1 - s.dryLeft / s.dryTotal, m.line.raining && !m.line.covered ? 0x9aa5ab : PAL.teal);
    });

    // the rope a frozen friend is pulled by
    m.players.forEach(({ pulledBy }, i) => {
      if (pulledBy === null) return;
      const [a, b] = [this.players[i].body, this.players[pulledBy].body];
      top.lineStyle(9, UI.ink, 1).lineBetween(a.x, a.y - 40, b.x, b.y - 40).lineStyle(5, PAL.mustard, 1).lineBetween(a.x, a.y - 40, b.x, b.y - 40);
    });

    if (m.washerState === 'washing') {
      const { x, y } = { x: this.washerTop.x + 10, y: this.washerTop.y - 30 };
      top.fillStyle(0xffffff, 0.95).fillCircle(x, y, RING_R);
      top.lineStyle(4, UI.ink, 1).strokeCircle(x, y, RING_R);
      const k = 1 - m.washLeft / m.washTotal;
      top.lineStyle(7, PAL.teal, 1).beginPath().arc(x, y, RING_R - 7, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2).strokePath();
    }
  }

  /** Where a guide's arrow points: just over the clothes on the line, the washer, the basket or what lies on the floor. */
  private above({ col, row, kind }: Task): { x: number; y: number } {
    if (kind === 'cover' || kind === 'uncover') return { x: this.anchors.fx.cover.x1, y: this.anchors.fx.cover.y - 26 };
    if (kind === 'openGate' || kind === 'scare' || kind === 'hide') return { x: this.cell([col, row]).x, y: this.cell([col, row]).y - 130 };
    const slot = this.anchors.lineSlots.find((s) => s.col === col && s.row === row);
    if (slot) return { x: slot.pegX, y: slot.pegY - 32 };
    if (col === COOP_WASHER_CELL[0] && row === COOP_WASHER_CELL[1]) return { x: this.washerTop.x + 10, y: this.washerTop.y - 40 };
    const at = this.cell([col, row]);
    if (kind === 'jacket' || kind === 'fetchBread' || kind === 'payPigeons' || kind === 'rescue') return { x: at.x, y: at.y - 130 };
    return { x: at.x, y: at.y - 58 };
  }

  /** In the sun, steam rises from the wet clothes on the line while they dry. */
  private updateSteam(dt: number): void {
    if (!this.model.line.sunny || this.model.line.covered) return;
    this.steamLeft -= dt;
    if (this.steamLeft > 0) return;
    this.steamLeft = STEAM_EVERY;
    this.model.line.slots.forEach((s, i) => {
      if (s.item?.state !== 'wet' || s.item.iced) return;
      const peg = this.anchors.lineSlots[i];
      const puff = this.scene.add
        .circle(peg.pegX + Phaser.Math.FloatBetween(-20, 20), peg.pegY + Phaser.Math.FloatBetween(10, 40), Phaser.Math.FloatBetween(7, 12), 0xffffff, 0.75)
        .setDepth(899);
      this.scene.tweens.add({
        targets: puff,
        y: puff.y - Phaser.Math.FloatBetween(60, 95),
        x: puff.x + Phaser.Math.FloatBetween(-12, 12),
        scale: 1.9,
        alpha: 0,
        duration: 700,
        ease: 'Sine.easeOut',
        onComplete: () => puff.destroy(),
      });
    });
  }

  /** Floating "+N" over the raccoon that scored. */
  showEvent(e: CoopEvent): void {
    const word = eventWord(e.kind);
    if (e.points <= 0 && !word) return;
    const at = this.cellPos(e);
    const text = this.scene.add
      .text(at.x, at.y - 120, word ?? `+${e.points}`, { fontFamily: UI_FONT, fontSize: '56px', color: '#ffe08a', fontStyle: 'bold', stroke: UI.inkCss, strokeThickness: 8 })
      .setOrigin(0.5)
      .setDepth(1200);
    this.scene.tweens.add({ targets: text, y: text.y - 70, alpha: 0, duration: 1100, ease: 'Cubic.easeOut', onComplete: () => text.destroy() });
  }
}
