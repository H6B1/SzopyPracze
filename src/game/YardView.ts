import Phaser from 'phaser';
import { CLEAN_BASKET_CELL, DIRTY_BASKET_CELL, DRY_CRATE_CELL, MOVE_TIME, RACCOON_COLORS, TOSS_TIME } from '../config';
import { lineGroundY, type YardAnchors } from '../scene/drawYard';
import { PAL } from '../scene/palette';
import { UI, UI_FONT } from '../ui/theme';
import { TEX, WET_TINT } from './textures';
import type { Friend } from './Friend';
import type { CellPos, ClothesItem, YardEvent, YardModel } from './YardModel';

const BASKET_SHOWN_ITEMS = 3;
const TARGET_WIDTH = 5; // px of the pulsing outline of useful cells
const TARGET_ALPHA_MID = 0.75; // pulsing alpha: mid +- swing
const TARGET_ALPHA_SWING = 0.25;
const TARGET_UNDERLAY_ALPHA = 0.7; // dark outline under the bright one, relative to it
const TARGET_COLOR = 0xff6a00; // vivid orange: the complement-ish of the green grass, unlike the pastel player colors
const TARGET_FILL_ALPHA = 0.22; // soft glow inside the cell, relative to the pulse
const TOSS_ARC = 90; // px the tossed laundry rises above the straight line
const BUBBLE_Y = -150; // the friend's speech bubble above the head
const BUBBLE_H = 56;
const STEAM_EVERY = 0.12; // s between steam puffs from each wet item drying in the sun

/** Clothes shown in a basket plus a round badge with the item count. */
interface BasketView {
  items: Phaser.GameObjects.Image[];
  badge: Phaser.GameObjects.Container;
  count: Phaser.GameObjects.Text;
  rim: { x: number; y: number };
  depth: number;
}
const CARRY_OFFSET_Y = -122; // carried item above the raccoon's head (and hat)

/** Depth for things standing on the ground: lower on screen = closer = drawn on top. */
const groundDepth = (y: number) => y;

function setClothes(img: Phaser.GameObjects.Image, item: ClothesItem | null): void {
  img.setVisible(!!item);
  if (!item) return;
  img.setTexture(TEX.clothes(item.type, item.state === 'dirty'));
  if (item.state === 'wet') img.setTint(WET_TINT);
  else img.clearTint();
}

/** Draws one yard's dynamic objects from its YardModel every frame. */
export class YardView {
  private readonly player: Phaser.GameObjects.Container;
  private readonly carried: Phaser.GameObjects.Image;
  private readonly helper: Phaser.GameObjects.Container;
  private readonly helperItem: Phaser.GameObjects.Image;
  private readonly dirtyBasket: BasketView;
  private readonly cleanBasket: BasketView;
  private readonly tossed = new Map<number, Phaser.GameObjects.Image>(); // dirty clothes flying into the basket, by id
  private readonly slotItems: Phaser.GameObjects.Image[];
  private readonly ground: Phaser.GameObjects.Graphics; // cell highlights on the lawn
  private readonly top: Phaser.GameObjects.Graphics; // drying bars and the washing bubble, above everything
  private readonly washIcon: Phaser.GameObjects.Image;
  private readonly color: number;
  private readonly groundItems = new Map<number, Phaser.GameObjects.Image>(); // by clothes id
  private lastCell = { col: -1, row: -1 };
  private time = 0;
  private steamLeft = 0;
  /** The visiting friend, while the model has one. */
  private friend: { model: Friend; body: Phaser.GameObjects.Container; item: Phaser.GameObjects.Image; bubble: Phaser.GameObjects.Container } | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly model: YardModel,
    private readonly yard: YardAnchors,
    raccoon: number,
  ) {
    this.color = RACCOON_COLORS[raccoon];
    this.ground = scene.add.graphics().setDepth(0);
    this.top = scene.add.graphics().setDepth(900);

    // stations
    this.dirtyBasket = this.addBasket(DIRTY_BASKET_CELL, TEX.basketDirty);
    this.cleanBasket = this.addBasket(CLEAN_BASKET_CELL, TEX.basketClean);
    const crateAt = this.cell(DRY_CRATE_CELL[0], DRY_CRATE_CELL[1]);
    scene.add.image(crateAt.x, crateAt.y + 14, TEX.crate).setOrigin(0.45, 0.92).setDepth(groundDepth(crateAt.y));

    // clothes on the line hang from the pegs, just in front of the line layer
    this.slotItems = yard.lineSlots.map((s) =>
      scene.add.image(s.pegX, s.pegY + 6, TEX.clothes('shirt')).setOrigin(0.5, 0).setVisible(false).setDepth(lineGroundY(yard.grid) + 0.5),
    );

    // washing bubble icon next to the door
    this.washIcon = scene.add.image(0, 0, TEX.clothes('shirt')).setScale(0.55).setVisible(false).setDepth(901);

    // helper
    this.helperItem = scene.add.image(0, -44, TEX.clothes('shirt')).setScale(0.6).setVisible(false);
    this.helper = scene.add.container(0, 0, [
      scene.add.image(0, 0, TEX.shadow).setScale(0.7),
      scene.add.image(0, 2, TEX.helper).setOrigin(0.5, 0.95),
      this.helperItem,
    ]);

    // player
    this.carried = scene.add.image(0, CARRY_OFFSET_Y, TEX.clothes('shirt')).setOrigin(0.5, 1).setVisible(false);
    this.player = scene.add.container(0, 0, [
      scene.add.image(0, 0, TEX.shadow),
      scene.add.image(0, 4, TEX.raccoon(raccoon)).setOrigin(0.5, 0.95),
      this.carried,
    ]);
    const start = this.cell(model.player.col, model.player.row);
    this.player.setPosition(start.x, start.y);
    this.lastCell = { ...model.player };
  }

  /** Screen point of a (possibly fractional) cell position. */
  private cell(col: number, row: number): { x: number; y: number } {
    return this.yard.grid.cellCenter(col, row);
  }

  private addBasket(
    [col, row]: readonly [number, number],
    texture: string,
  ): BasketView {
    const at = this.cell(col, row);
    const baseY = at.y + 10;
    this.scene.add.image(at.x, baseY, texture).setOrigin(0.5, 0.92).setDepth(groundDepth(baseY));
    const rimY = baseY - 48;
    const items = [-26, 0, 24].slice(0, BASKET_SHOWN_ITEMS).map((dx, i) =>
      this.scene.add
        .image(at.x + dx, rimY + 22 - i * 3, TEX.clothes('shirt'))
        .setOrigin(0.5, 1)
        .setScale(0.8)
        .setAngle(dx * 0.4)
        .setVisible(false)
        .setDepth(groundDepth(baseY) - 0.5),
    );
    const count = this.scene.add.text(0, 1, '', { fontFamily: UI_FONT, fontSize: '26px', color: UI.inkCss, fontStyle: 'bold' }).setOrigin(0.5);
    const badge = this.scene.add
      .container(at.x + 50, rimY - 18, [this.scene.add.image(0, 0, TEX.badge), count])
      .setVisible(false)
      .setDepth(groundDepth(baseY) + 0.5);
    return { items, badge, count, rim: { x: at.x, y: rimY }, depth: groundDepth(baseY) };
  }

  update(dt: number): void {
    this.time += dt;
    const m = this.model;

    // player: animate a step whenever the model cell changes
    if (m.player.col !== this.lastCell.col || m.player.row !== this.lastCell.row) {
      this.lastCell = { ...m.player };
      const to = this.cell(m.player.col, m.player.row);
      this.scene.tweens.killTweensOf(this.player);
      this.scene.tweens.add({ targets: this.player, x: to.x, y: to.y, duration: MOVE_TIME * 1000, ease: 'Sine.easeOut' });
    }
    this.player.setDepth(groundDepth(this.player.y) + 0.2);
    setClothes(this.carried, m.carrying);

    // helper
    this.helper.setVisible(m.helperVisible);
    const hp = this.cell(m.helperPos.col, m.helperPos.row);
    this.helper.setPosition(hp.x, hp.y).setDepth(groundDepth(hp.y) + 0.1);
    setClothes(this.helperItem, m.helperItem);

    this.syncFriend();

    // baskets
    this.syncBasket(this.dirtyBasket, m.dirtyBasket);
    this.syncBasket(this.cleanBasket, m.cleanBasket);
    this.updateTossed();

    // line
    m.slots.forEach((s, i) => {
      const img = this.slotItems[i];
      setClothes(img, s.item);
      // dry clothes sway a little to say "take me"
      img.setAngle(s.item?.state === 'dry' ? Math.sin(this.time * 6) * 6 : 0);
    });

    this.syncGround();
    this.drawOverlay();
    this.updateSteam(dt);
  }

  /** The friend appears when the model gets one, follows it and fades away when they leave. */
  private syncFriend(): void {
    const f = this.model.friend;
    if (this.friend && this.friend.model !== f) {
      const body = this.friend.body;
      this.scene.tweens.add({ targets: body, alpha: 0, duration: 300, onComplete: () => body.destroy() });
      this.friend = null;
    }
    if (f && !this.friend) {
      const item = this.scene.add.image(0, CARRY_OFFSET_Y, TEX.clothes('shirt')).setOrigin(0.5, 1).setVisible(false);
      const bubble = this.speechBubble();
      const body = this.scene.add.container(0, 0, [
        this.scene.add.image(0, 0, TEX.shadow),
        this.scene.add.image(0, 4, TEX.raccoon(f.raccoon)).setOrigin(0.5, 0.95),
        item,
        bubble,
      ]);
      body.setAlpha(0);
      this.scene.tweens.add({ targets: body, alpha: 1, duration: 300 });
      this.friend = { model: f, body, item, bubble };
    }
    if (!f || !this.friend) return;
    const at = this.cell(f.pos.col, f.pos.row);
    this.friend.body.setPosition(at.x, at.y).setDepth(groundDepth(at.y) + 0.15);
    setClothes(this.friend.item, f.carrying);
    this.friend.bubble.setVisible(f.talking && !f.carrying);
    // the dots in the bubble bounce one after another
    this.friend.bubble.list.slice(1).forEach((dot, i) => ((dot as Phaser.GameObjects.Arc).y = BUBBLE_H / -2 - Math.max(0, Math.sin(this.time * 7 - i * 0.9)) * 6));
  }

  /** White speech bubble with three dots (chatting). */
  private speechBubble(): Phaser.GameObjects.Container {
    const g = this.scene.add.graphics();
    const w = 92;
    const h = BUBBLE_H;
    g.fillStyle(UI.ink, UI.shadowAlpha).fillRoundedRect(-w / 2 + 3, -h + 5, w, h, 20);
    g.fillStyle(0xffffff, 1).fillRoundedRect(-w / 2, -h, w, h, 20);
    g.fillTriangle(-14, -4, 6, -4, -22, 16);
    g.lineStyle(4, UI.ink, 1).strokeRoundedRect(-w / 2, -h, w, h, 20);
    g.lineBetween(-14, -1, -22, 16).lineBetween(-22, 16, 6, -1);
    g.fillStyle(0xffffff, 1).fillRect(-13, -6, 18, 6);
    const dots = [-24, 0, 24].map((x) => this.scene.add.circle(x, -h / 2, 7, UI.ink));
    return this.scene.add.container(34, BUBBLE_Y, [g, ...dots]);
  }

  /** In the sun, steam rises from the wet clothes on the line while they dry. */
  private updateSteam(dt: number): void {
    if (!this.model.sunny) return;
    this.steamLeft -= dt;
    if (this.steamLeft > 0) return;
    this.steamLeft = STEAM_EVERY;
    this.model.slots.forEach((s, i) => {
      if (s.item?.state !== 'wet') return;
      const peg = this.yard.lineSlots[i];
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

  /** Clothes on the lawn: new ones fall from their peg, picked-up ones disappear. */
  private syncGround(): void {
    const present = new Set<number>();
    for (const g of this.model.ground) {
      present.add(g.item.id);
      let img = this.groundItems.get(g.item.id);
      if (!img) {
        const peg = this.yard.lineSlots[g.fromSlot];
        const to = this.cell(g.col, g.row);
        const angle = (g.item.id % 2 ? 1 : -1) * 70;
        img = this.scene.add.image(peg.pegX, peg.pegY + 6, TEX.clothes(g.item.type)).setOrigin(0.5, 0.5).setDepth(groundDepth(to.y));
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

  private syncBasket(basket: BasketView, items: ClothesItem[]): void {
    basket.items.forEach((img, i) => setClothes(img, items[i] ?? null));
    basket.badge.setVisible(items.length > 1);
    basket.count.setText(String(items.length));
  }

  /** New dirty clothes fly in an arc from the house window into the dirty basket. */
  private updateTossed(): void {
    const from = this.yard.window;
    const to = this.dirtyBasket.rim;
    for (const { item, left } of this.model.incoming) {
      let img = this.tossed.get(item.id);
      if (!img) {
        img = this.scene.add.image(from.x, from.y, TEX.clothes(item.type, true)).setScale(0.7).setDepth(this.dirtyBasket.depth + 1);
        this.tossed.set(item.id, img);
      }
      const t = Phaser.Math.Clamp(1 - left / TOSS_TIME, 0, 1);
      img.setPosition(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - Math.sin(Math.PI * t) * TOSS_ARC).setAngle(t * 300);
    }
    for (const [id, img] of this.tossed) {
      if (this.model.incoming.some((i) => i.item.id === id)) continue;
      img.destroy();
      this.tossed.delete(id);
    }
  }

  /** Cell highlights (where the player stands and where to go next), drying bars and the washing bubble. */
  private drawOverlay(): void {
    const g = this.ground.clear();
    const top = this.top.clear();
    const m = this.model;
    const grid = this.yard.grid;
    const outlineCell = (c: CellPos, color: number, alpha: number, width: number) => {
      const pts = grid.cellCorners(c.col, c.row).map((p) => new Phaser.Math.Vector2(p.x, p.y));
      g.lineStyle(width, color, alpha).strokePoints(pts, true);
    };

    // targets: the next useful station pulses; a dark underlay keeps the yellow readable on the grass
    const pulse = TARGET_ALPHA_MID + TARGET_ALPHA_SWING * Math.sin(this.time * 5);
    for (const target of this.targets()) {
      const pts = grid.cellCorners(target.col, target.row).map((p) => new Phaser.Math.Vector2(p.x, p.y));
      g.fillStyle(TARGET_COLOR, pulse * TARGET_FILL_ALPHA).fillPoints(pts, true);
      outlineCell(target, PAL.outline, pulse * TARGET_UNDERLAY_ALPHA, TARGET_WIDTH + 4);
      outlineCell(target, TARGET_COLOR, pulse, TARGET_WIDTH);
    }
    outlineCell(m.player, this.color, 0.9, 4);

    // drying progress under each wet item
    m.slots.forEach((s, i) => {
      if (s.item?.state !== 'wet') return;
      const peg = this.yard.lineSlots[i];
      const w = 56;
      const x = peg.pegX - w / 2;
      const y = peg.pegY - 26;
      const k = 1 - s.dryLeft / s.dryTotal;
      top.fillStyle(UI.ink, 0.6).fillRoundedRect(x - 3, y - 3, w + 6, 14, 6);
      top.fillStyle(0xffffff, 1).fillRoundedRect(x, y, w, 8, 4);
      // grey while it rains: drying is paused
      top.fillStyle(m.raining ? 0x9aa5ab : PAL.teal, 1).fillRoundedRect(x, y, Math.max(8, w * k), 8, 4);
    });

    // washing: bubble with a progress ring next to the door
    const washing = m.helperPhase === 'washing' && m.helperItem;
    this.washIcon.setVisible(!!washing);
    if (washing) {
      const door = this.yard.door;
      const cx = door.x + door.w + 34;
      const cy = door.y + 4;
      top.fillStyle(0xffffff, 0.95).fillCircle(cx, cy, 34);
      top.lineStyle(4, UI.ink, 1).strokeCircle(cx, cy, 34);
      const k = 1 - m.washLeft / m.washTotal;
      top.lineStyle(7, PAL.teal, 1).beginPath().arc(cx, cy, 27, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2).strokePath();
      this.washIcon.setPosition(cx, cy).setTexture(TEX.clothes(m.helperItem!.type, true));
    }
  }

  /** Cells where the player's action would do something useful right now. */
  private targets(): CellPos[] {
    const m = this.model;
    const cellOf = ([col, row]: readonly [number, number]) => ({ col, row });
    if (m.carrying?.state === 'wet') {
      const free = m.slots.filter((s) => !s.item);
      // with a full line, point at clothes that can be swapped (dry or dirty)
      return free.length > 0 ? free : m.slots.filter((s) => s.item?.state !== 'wet');
    }
    if (m.carrying?.state === 'dry') return [cellOf(DRY_CRATE_CELL)];
    if (m.carrying?.state === 'dirty') return [cellOf(DIRTY_BASKET_CELL)];
    const out: CellPos[] = m.slots.filter((s) => s.item?.state === 'dry' || s.item?.state === 'dirty');
    out.push(...m.ground);
    if (m.cleanBasket.length > 0) out.push(cellOf(CLEAN_BASKET_CELL));
    return out;
  }

  /** Floating "+N" where something happened. */
  showEvent(e: YardEvent): void {
    if (e.points <= 0) return;
    const at = this.cell(e.col, e.row);
    const big = e.kind === 'deliver';
    const text = this.scene.add
      .text(at.x, at.y - 120, `+${e.points}`, {
        fontFamily: UI_FONT,
        fontSize: big ? '56px' : '36px',
        color: big ? '#ffe08a' : '#ffffff',
        fontStyle: 'bold',
        stroke: UI.inkCss,
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(1200);
    this.scene.tweens.add({ targets: text, y: text.y - 70, alpha: 0, duration: 1100, ease: 'Cubic.easeOut', onComplete: () => text.destroy() });
  }
}
