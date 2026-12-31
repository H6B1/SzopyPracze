import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { GAME_HEIGHT, GAME_WIDTH, SEASONS, WHEEL_RESULT_TIME, WHEEL_SPIN_TIME, type Season } from '../config';
import { centerDesign, onViewChange, VIEW } from '../core/view';
import { t } from '../i18n';
import { addIcon, ICON } from '../ui/icons';
import { isUpright } from '../ui/rotateHint';
import { backdropTexture, pointerTexture, sliceGlowTexture, WHEEL_RADIUS, WHEEL_SLICE, WHEEL_SLICES, wheelTexture } from '../ui/seasonWheel';
import { UI, UI_FONT } from '../ui/theme';

interface WheelData {
  season: Season; // already drawn; the wheel only shows it
  done: () => void;
}

const SHOWN = 400; // px of the wheel above the lower edge of the screen
const TURNS = 2; // full turns before it stops
const JITTER = 15; // degrees off the middle of the slice where it comes to rest, before it settles in the middle
const SETTLE_MS = 700;
const FADE_MS = 500;
const FLICK = 20; // degrees a peg pushes the pointer aside
const FLICK_OVER = 7; // degrees of the wheel until the pointer has swung back
const LABEL_R = WHEEL_RADIUS - 120;
const ICON_R = WHEEL_RADIUS - 250;
const BITS = 46; // petals, sparks, leaves or snowflakes falling once the season is known
/** Backdrop of each season, and what falls. */
const MOOD: Record<Season, { back: number; bit: 'leaf' | 'flake'; tints: number[] }> = {
  spring: { back: 0xd9efc4, bit: 'leaf', tints: [0xf7b9cc, 0xffffff, 0xfbd3df] },
  summer: { back: 0xffeaa3, bit: 'flake', tints: [0xffd257, 0xffffff, 0xffe9a0] },
  autumn: { back: 0xf9d3a6, bit: 'leaf', tints: [0xe0a02f, 0xd96a2b, 0xb4432a] },
  winter: { back: 0xd3e6f3, bit: 'flake', tints: [0xffffff] },
};

/**
 * Draws the season of a match with a random season: only the top of a big wheel shows, it turns under the pointer
 * and slows down on the season. It covers the waiting game (which already looks like that season) until it fades out.
 */
export class SeasonWheelScene extends Phaser.Scene {
  private options!: WheelData;

  constructor() {
    super('SeasonWheel');
  }

  init(data: WheelData): void {
    this.options = data;
  }

  create(): void {
    const { season, done } = this.options;
    const cx = GAME_WIDTH / 2;

    // swallows every touch, so nothing underneath reacts
    const back = this.add.image(0, 0, backdropTexture(this)).setInteractive();
    const rgb = (color: number) => [(color >> 16) & 255, (color >> 8) & 255, color & 255];
    let mood = rgb(MOOD.spring.back); // not a Phaser color: that one rounds down in every frame

    const wheel = this.add.container(cx, 0, [this.add.image(0, 0, wheelTexture(this))]);
    const icons = Array.from({ length: WHEEL_SLICES }, (_, i) => {
      const name = SEASONS[i % SEASONS.length];
      const angle = i * WHEEL_SLICE;
      const a = Phaser.Math.DegToRad(angle);
      const label = this.add.text(Math.sin(a) * LABEL_R, -Math.cos(a) * LABEL_R, t(`season.${name}`), { fontFamily: UI_FONT, fontSize: '70px', color: UI.inkCss, fontStyle: 'bold' });
      const icon = addIcon(this, Math.sin(a) * ICON_R, -Math.cos(a) * ICON_R, ICON[name], 2.3).setAngle(angle);
      wheel.add([icon, label.setOrigin(0.5).setAngle(angle)]);
      return icon;
    });
    const slice = SEASONS.indexOf(season) + SEASONS.length * Phaser.Math.Between(0, WHEEL_SLICES / SEASONS.length - 1);
    const glow = this.add.image(0, 0, sliceGlowTexture(this)).setOrigin(0.5, 1).setAngle(slice * WHEEL_SLICE).setAlpha(0);
    wheel.addAt(glow, 1);

    const drop = pointerTexture(this);
    const pointer = this.add.image(cx, 0, drop.key).setOrigin(0.5, drop.originY);

    // the question, then the season with what it brings, on one soft card
    const style = (size: number) => ({ fontFamily: UI_FONT, fontSize: `${size}px`, color: UI.inkCss, fontStyle: 'bold' });
    const title = this.add.text(0, 0, t('wheel.title'), style(64)).setOrigin(0.5);
    const effect = this.add.text(0, 52, t(`wheel.${season}`), style(38)).setOrigin(0.5).setAlpha(0);
    const plate = this.add.graphics();
    const drawPlate = (w: number, h: number) => {
      plate.clear();
      plate.fillStyle(UI.ink, 0.14).fillRoundedRect(-w / 2, -h / 2 + 9, w, h, 44);
      plate.fillStyle(0xfffaf0, 0.96).fillRoundedRect(-w / 2, -h / 2, w, h, 44);
    };
    const size = { w: title.width + 120, h: 130 };
    drawPlate(size.w, size.h);
    const card = this.add.container(cx, 0, [plate, title, effect]);

    const slide = { y: 1 }; // 1: the wheel is still below the screen, 0: in its place
    const place = () => {
      centerDesign(this, { w: GAME_WIDTH, h: GAME_HEIGHT });
      const half = this.scale.gameSize.height / 2 / this.cameras.main.zoom;
      const halfW = this.scale.gameSize.width / 2 / this.cameras.main.zoom;
      const top = GAME_HEIGHT / 2 - half;
      const bottom = GAME_HEIGHT / 2 + half;
      back.setPosition(cx, GAME_HEIGHT / 2).setDisplaySize(halfW * 2 + 20, half * 2 + 20);
      wheel.y = bottom + WHEEL_RADIUS - SHOWN + slide.y * (SHOWN + 160);
      pointer.y = wheel.y - WHEEL_RADIUS - drop.tip + 34;
      card.y = top + (bottom - SHOWN - drop.tip - 60 - top) / 2 - slide.y * 60;
    };
    place();
    onViewChange(this, place);

    const parts = [back, wheel, pointer, card];
    parts.forEach((part) => part.setAlpha(0));
    this.tweens.add({ targets: parts, alpha: 1, duration: 300, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: slide, y: 0, duration: 900, ease: 'Cubic.easeOut', onUpdate: place });

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      // the game shows through while the wheel sinks away
      this.tweens.add({ targets: parts, alpha: 0, duration: FADE_MS, ease: 'Sine.easeInOut' });
      this.tweens.add({
        targets: slide,
        y: 1,
        duration: FADE_MS,
        ease: 'Sine.easeIn',
        onUpdate: place,
        onComplete: () => {
          done();
          this.scene.stop();
        },
      });
    };

    const middle = TURNS * 360 + Phaser.Math.Wrap(-slice * WHEEL_SLICE, 0, 360);
    const turn = { angle: 0 }; // a Container wraps its angle, so the turned distance is kept here
    let passed = 0;
    let swing = 0;
    const turned = () => {
      wheel.angle = turn.angle;
      const pegs = Math.floor((turn.angle + WHEEL_SLICE / 2) / WHEEL_SLICE);
      if (pegs > passed) audio.play('wheelTick');
      passed = Math.max(passed, pegs);
      const sincePeg = Phaser.Math.Wrap(turn.angle + WHEEL_SLICE / 2, 0, WHEEL_SLICE);
      swing = passed > 0 && sincePeg < FLICK_OVER ? FLICK * (1 - sincePeg / FLICK_OVER) : 0;
    };

    const reveal = () => {
      audio.play('sun');
      title.setText(t(`season.${season}`)).setScale(0.8).setAlpha(0).setY(-26);
      this.tweens.add({ targets: title, scale: 1, alpha: 1, duration: 450, ease: 'Sine.easeOut' });
      this.tweens.add({ targets: effect, alpha: 1, duration: 500, delay: 200, ease: 'Sine.easeOut' });
      this.tweens.add({ targets: size, w: Math.max(title.width, effect.width) + 120, h: 200, duration: 400, ease: 'Sine.easeInOut', onUpdate: () => drawPlate(size.w, size.h) });
      this.tweens.add({ targets: glow, alpha: 0.75, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: icons[slice], scale: icons[slice].scale * 1.18, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      parts.push(...this.dropBits(season));
      this.children.bringToTop(card);
      back.once('pointerdown', finish);
      this.time.delayedCall(WHEEL_RESULT_TIME * 1000, finish);
    };

    this.tweens.add({
      targets: turn,
      angle: middle + Phaser.Math.FloatBetween(-JITTER, JITTER),
      duration: WHEEL_SPIN_TIME * 1000,
      ease: 'Quart.easeOut',
      onUpdate: turned,
      onComplete: () => this.tweens.add({ targets: turn, angle: middle, duration: SETTLE_MS, ease: 'Sine.easeInOut', onUpdate: turned, onComplete: reveal }),
    });

    // every frame: the pointer follows its swing and the backdrop the season under it, both softly;
    // everything is held while a phone is upright
    const update = (_time: number, delta: number) => {
      this.time.paused = isUpright();
      if (isUpright()) this.tweens.pauseAll();
      else this.tweens.resumeAll();
      pointer.angle += (-swing - pointer.angle) * Math.min(1, delta / 45);
      const under = SEASONS[Phaser.Math.Wrap(Math.round(-turn.angle / WHEEL_SLICE), 0, WHEEL_SLICES) % SEASONS.length];
      const k = Math.min(1, delta / 400);
      mood = rgb(MOOD[under].back).map((to, i) => mood[i] + (to - mood[i]) * k);
      back.setTint(Phaser.Display.Color.GetColor(mood[0], mood[1], mood[2]));
    };
    this.events.on(Phaser.Scenes.Events.UPDATE, update);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.UPDATE, update);
      this.time.paused = false;
    });
  }

  /** Petals, sparks, leaves or snowflakes sailing down behind the card. */
  private dropBits(season: Season): Phaser.GameObjects.Image[] {
    const { bit, tints } = MOOD[season];
    const between = Phaser.Math.FloatBetween;
    return Array.from({ length: BITS }, () => {
      const x = between(VIEW.left, VIEW.right);
      const y = between(VIEW.top - 320, VIEW.top - 20);
      const img = this.add.image(x, y, bit).setTint(Phaser.Utils.Array.GetRandom(tints)).setScale(bit === 'leaf' ? between(0.8, 1.4) : between(1, 2.2)).setAngle(between(0, 360));
      const duration = between(2600, 4400);
      this.tweens.add({ targets: img, y: y + VIEW.bottom - VIEW.top + 340, angle: img.angle + between(-200, 200), duration });
      this.tweens.add({ targets: img, x: x + between(40, 120), duration: duration / 3, yoyo: true, repeat: 1, ease: 'Sine.easeInOut' });
      return img;
    });
  }
}
