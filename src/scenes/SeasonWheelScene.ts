import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { GAME_HEIGHT, GAME_WIDTH, SEASONS, WHEEL_RESULT_TIME, WHEEL_SPIN_TIME, type Season } from '../config';
import { centerDesign, COVER_ALL, onViewChange } from '../core/view';
import { bake } from '../game/textures';
import { t } from '../i18n';
import { addIcon, ICON } from '../ui/icons';
import { isUpright } from '../ui/rotateHint';
import { UI, UI_FONT } from '../ui/theme';

interface WheelData {
  season: Season; // already drawn; the wheel only shows it
  done: () => void;
}

const RADIUS = 1000;
const SLICES = 12; // every season three times
const SLICE = 360 / SLICES;
const TURNS = 2; // full turns before it stops
const JITTER = 11; // degrees off the middle of the slice where it may stop
const TEX = 'season-wheel';
const SIZE = RADIUS * 2 + 20;
const COLORS: Record<Season, number> = { spring: 0xbfe07c, summer: 0xf6d55c, autumn: 0xe8914a, winter: 0xcfe4f2 };

/** The disc with its colored slices and pegs on the rim; slice 0 is at the top. */
function drawWheel(g: Phaser.GameObjects.Graphics): void {
  const c = SIZE / 2;
  const rad = Phaser.Math.DegToRad;
  for (let i = 0; i < SLICES; i++) {
    const from = rad(-90 + i * SLICE - SLICE / 2);
    g.fillStyle(COLORS[SEASONS[i % SEASONS.length]], 1).slice(c, c, RADIUS, from, from + rad(SLICE), false).fillPath();
    g.lineStyle(6, UI.ink, 1).lineBetween(c, c, c + Math.cos(from) * RADIUS, c + Math.sin(from) * RADIUS);
  }
  g.lineStyle(14, UI.ink, 1).strokeCircle(c, c, RADIUS);
  for (let i = 0; i < SLICES; i++) {
    const a = rad(-90 + i * SLICE - SLICE / 2);
    const x = c + Math.cos(a) * (RADIUS - 24);
    const y = c + Math.sin(a) * (RADIUS - 24);
    g.fillStyle(0xffffff, 1).fillCircle(x, y, 13);
    g.lineStyle(5, UI.ink, 1).strokeCircle(x, y, 13);
  }
}

/**
 * Draws the season of a match with a random season, over the waiting game: only the top third of a big
 * wheel shows, it spins under the pointer and slows down on the season.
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
    bake(this, TEX, SIZE, SIZE, drawWheel);

    // swallows every touch, so nothing underneath reacts
    const dim = this.add.rectangle(cx, GAME_HEIGHT / 2, COVER_ALL, COVER_ALL, UI.dim, 0.7).setInteractive();
    const style = (size: number) => ({ fontFamily: UI_FONT, fontSize: `${size}px`, color: '#ffffff', fontStyle: 'bold', stroke: UI.inkCss, strokeThickness: 10 });
    const title = this.add.text(cx, 170, t('wheel.title'), style(72)).setOrigin(0.5);

    const wheel = this.add.container(cx, 0, [this.add.image(0, 0, TEX)]);
    for (let i = 0; i < SLICES; i++) {
      const name = SEASONS[i % SEASONS.length];
      const angle = i * SLICE;
      const at = (r: number) => ({ x: Math.sin(Phaser.Math.DegToRad(angle)) * r, y: -Math.cos(Phaser.Math.DegToRad(angle)) * r });
      const icon = at(RADIUS - 270);
      const label = at(RADIUS - 120);
      wheel.add([
        addIcon(this, icon.x, icon.y, ICON[name], 2.2).setAngle(angle),
        this.add.text(label.x, label.y, t(`season.${name}`), { fontFamily: UI_FONT, fontSize: '64px', color: UI.inkCss, fontStyle: 'bold' }).setOrigin(0.5).setAngle(angle),
      ]);
    }

    const pointer = this.add.graphics();
    pointer.fillStyle(0xe2674a, 1).fillTriangle(-42, -70, 42, -70, 0, 34);
    pointer.lineStyle(8, UI.ink, 1).strokeTriangle(-42, -70, 42, -70, 0, 34);
    pointer.x = cx;

    // the center stays half a radius below the screen, so exactly a third of the wheel can show
    const place = () => {
      centerDesign(this, { w: GAME_WIDTH, h: GAME_HEIGHT });
      const bottom = GAME_HEIGHT / 2 + this.scale.gameSize.height / 2 / this.cameras.main.zoom;
      wheel.y = bottom + RADIUS / 2;
      pointer.y = wheel.y - RADIUS;
    };
    place();
    onViewChange(this, place);

    const slice = SEASONS.indexOf(season) + SEASONS.length * Phaser.Math.Between(0, SLICES / SEASONS.length - 1);
    const stop = TURNS * 360 + Phaser.Math.Wrap(-slice * SLICE, 0, 360) + Phaser.Math.FloatBetween(-JITTER, JITTER);
    let passed = 0;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      done();
      this.scene.stop();
    };

    const spin = this.tweens.add({
      targets: wheel,
      angle: { from: 0, to: stop },
      duration: WHEEL_SPIN_TIME * 1000,
      ease: 'Cubic.easeOut',
      // a Container wraps its angle, so the turned distance comes from the tween
      onUpdate: (tween) => {
        const turned = stop * Phaser.Math.Easing.Cubic.Out(tween.progress);
        const now = Math.floor((turned + SLICE / 2) / SLICE);
        if (now === passed) return;
        passed = now;
        audio.play('click');
        pointer.angle = -14; // flicked by the peg
        this.tweens.add({ targets: pointer, angle: 0, duration: 90 });
      },
      onComplete: () => {
        audio.play('deliver');
        title.setText(t(`season.${season}`));
        const name = this.add.text(cx, 300, t(`wheel.${season}`), style(48)).setOrigin(0.5).setScale(0);
        this.tweens.add({ targets: name, scale: 1, duration: 300, ease: 'Back.easeOut' });
        this.tweens.add({ targets: title, scale: 1.35, duration: 220, yoyo: true });
        dim.once('pointerdown', finish);
        this.time.delayedCall(WHEEL_RESULT_TIME * 1000, finish);
      },
    });

    // hold everything while a phone is held upright
    const hold = () => {
      spin.paused = isUpright();
      this.time.paused = isUpright();
    };
    this.events.on(Phaser.Scenes.Events.UPDATE, hold);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.UPDATE, hold);
      this.time.paused = false;
    });
  }
}
