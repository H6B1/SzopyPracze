import Phaser from 'phaser';
import { CLEAN_BASKET_CELL, DIRTY_BASKET_CELL, DRY_CRATE_CELL, GARDEN_ROWS, MOVE_TIME, RACCOON_COLORS, TOSS_TIME } from '../config';
import { lineGroundY, type YardAnchors } from '../scene/drawYard';
import { PAL } from '../scene/palette';
import { UI, UI_FONT } from '../ui/theme';
import { SOOT_TINT, TEX, WET_TINT } from './textures';
import { eventWord } from '../i18n';
import { COOP_TEX } from './coopTextures';
import { CoverView } from './CoverView';
import type { Friend } from './Friend';
import { GateView } from './GateView';
import { Guide } from './Guide';
import type { Task } from './tasks';
import type { ClothesItem, YardEvent, YardModel } from './YardModel';

const BASKET_SHOWN_ITEMS = 3;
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
const GATE_OPEN_ROW = GARDEN_ROWS - 1.1; // the gate is open while the friend is in front of this row
const LAWN_SPREAD = 16; // px between clothes lying in one cell
const CARRY_OFFSET_Y = -122; // carried item above the raccoon's head (and hat)

/** Depth for things standing on the ground: lower on screen = closer = drawn on top. */
const groundDepth = (y: number) => y;

function setClothes(img: Phaser.GameObjects.Image, item: ClothesItem | null): void {
  img.setVisible(!!item);
  if (!item) return;
  const iced = item.iced && item.state !== 'dirty';
  img.setTexture(iced ? TEX.clothesIced(item.type) : TEX.clothes(item.type, item.state === 'dirty'));
  if (item.sooty) img.setTint(SOOT_TINT);
  else if (item.state === 'wet' && !iced) img.setTint(WET_TINT);
  else img.clearTint();
}

/** Draws one yard's dynamic objects from its YardModel every frame. */
export class YardView {
  private readonly player: Phaser.GameObjects.Container;
  private readonly carried: Phaser.GameObjects.Image;
  private readonly bread: Phaser.GameObjects.Image; // for the pigeons, in the paw
  private readonly helper: Phaser.GameObjects.Container;
  private readonly helperItem: Phaser.GameObjects.Image;
  private readonly dirtyBasket: BasketView;
  private readonly cleanBasket: BasketView;
  private readonly tossed = new Map<number, Phaser.GameObjects.Image>(); // dirty clothes flying into the basket, by id
  private readonly slotItems: Phaser.GameObjects.Image[];
  /** Shows what to do next. */
  readonly guide: Guide;
  private readonly cover: CoverView;
  private readonly gate: GateView;
  private readonly top: Phaser.GameObjects.Graphics; // drying bars and the washing bubble, above everything
  private readonly washIcon: Phaser.GameObjects.Image;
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
    /** Everybody wears a winter jacket. */
    winter = false,
  ) {
    this.guide = new Guide(scene, model, 0, yard.grid, RACCOON_COLORS[raccoon], (task) => this.above(task));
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

    this.cover = new CoverView(scene, yard.cover, lineGroundY(yard.grid) + 0.6);
    this.gate = new GateView(scene, yard.gate);

    // washing bubble icon next to the door
    this.washIcon = scene.add.image(0, 0, TEX.clothes('shirt')).setScale(0.55).setVisible(false).setDepth(901);

    // helper
    this.helperItem = scene.add.image(0, -44, TEX.clothes('shirt')).setScale(0.6).setVisible(false);
    this.helper = scene.add.container(0, 0, [
      scene.add.image(0, 0, TEX.shadow).setScale(0.7),
      scene.add.image(0, 2, winter ? TEX.helperWinter : TEX.helper).setOrigin(0.5, 0.95),
      this.helperItem,
    ]);

    // player
    this.carried = scene.add.image(0, CARRY_OFFSET_Y, TEX.clothes('shirt')).setOrigin(0.5, 1).setVisible(false);
    this.bread = scene.add.image(-28, -34, COOP_TEX.bread).setScale(0.8).setVisible(false);
    this.player = scene.add.container(0, 0, [
      scene.add.image(0, 0, TEX.shadow),
      scene.add.image(0, 4, winter ? TEX.raccoonWinter(raccoon) : TEX.raccoon(raccoon)).setOrigin(0.5, 0.95),
      this.carried,
      this.bread,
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
    this.player.setVisible(!m.indoors).setDepth(groundDepth(this.player.y) + 0.2);
    setClothes(this.carried, m.carrying);
    this.bread.setVisible(m.pigeons?.breadWith === 0);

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

    this.cover.update(m.line.covered);
    this.gate.update(m.gate.open || !!m.friend && m.friend.pos.row > GATE_OPEN_ROW);
    this.syncGround();
    this.guide.update(dt);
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
        this.scene.add.image(0, 4, TEX.friend(f.animal)).setOrigin(0.5, 0.95),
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
    if (!this.model.sunny || this.model.line.covered) return;
    this.steamLeft -= dt;
    if (this.steamLeft > 0) return;
    this.steamLeft = STEAM_EVERY;
    this.model.slots.forEach((s, i) => {
      if (s.item?.state !== 'wet' || s.item.iced) return;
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
        const at = this.cell(g.col, g.row);
        const to = { x: at.x + ((g.item.id % 3) - 1) * LAWN_SPREAD, y: at.y }; // several in one cell stay visible
        const from = g.fromSlot < 0 ? { x: at.x, y: at.y - 100 } : { x: this.yard.lineSlots[g.fromSlot].pegX, y: this.yard.lineSlots[g.fromSlot].pegY + 6 }; // off the line or out of the paws
        const angle = (g.item.id % 2 ? 1 : -1) * 70;
        img = this.scene.add.image(from.x, from.y, TEX.clothes(g.item.type)).setOrigin(0.5, 0.5).setDepth(groundDepth(to.y));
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
      const k = Phaser.Math.Clamp(1 - left / TOSS_TIME, 0, 1);
      img.setPosition(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k - Math.sin(Math.PI * k) * TOSS_ARC).setAngle(k * 300);
    }
    for (const [id, img] of this.tossed) {
      if (this.model.incoming.some((i) => i.item.id === id)) continue;
      img.destroy();
      this.tossed.delete(id);
    }
  }

  /** Where the guide's arrow points: just over the clothes on the line, a basket, or what lies on the lawn. */
  private above({ col, row, kind }: Task): { x: number; y: number } {
    if (kind === 'cover' || kind === 'uncover') return { x: this.yard.cover.x1, y: this.yard.cover.y - 26 };
    if (kind === 'openGate' || kind === 'scare' || kind === 'hide' || kind === 'fetchBread' || kind === 'payPigeons') return { x: this.cell(col, row).x, y: this.cell(col, row).y - 130 };
    const slot = this.yard.lineSlots.find((s) => s.col === col && s.row === row);
    if (slot) return { x: slot.pegX, y: slot.pegY - 32 };
    const at = this.cell(col, row);
    return { x: at.x, y: at.y - (kind === 'pickUp' ? 44 : 66) };
  }

  /** Drying bars and the washing bubble. */
  private drawOverlay(): void {
    const top = this.top.clear();
    const m = this.model;

    // drying progress under each wet item
    m.slots.forEach((s, i) => {
      if (s.item?.state !== 'wet' || s.item.iced) return;
      const peg = this.yard.lineSlots[i];
      const w = 56;
      const x = peg.pegX - w / 2;
      const y = peg.pegY - 26;
      const k = 1 - s.dryLeft / s.dryTotal;
      top.fillStyle(UI.ink, 0.6).fillRoundedRect(x - 3, y - 3, w + 6, 14, 6);
      top.fillStyle(0xffffff, 1).fillRoundedRect(x, y, w, 8, 4);
      // grey while the rain keeps it from drying
      top.fillStyle(m.raining && !m.line.covered ? 0x9aa5ab : PAL.teal, 1).fillRoundedRect(x, y, Math.max(8, w * k), 8, 4);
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

  /** Floating "+N" where something happened. */
  showEvent(e: YardEvent): void {
    const word = eventWord(e.kind);
    if (e.points <= 0 && !word) return;
    const at = this.cell(e.col, e.row);
    const big = e.kind === 'deliver';
    const text = this.scene.add
      .text(at.x, at.y - 120, word ?? `+${e.points}`, {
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
