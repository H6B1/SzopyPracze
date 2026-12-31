import Phaser from 'phaser';
import { DLC_IDS, GAME_HEIGHT, GAME_WIDTH, type DlcId } from '../config';
import { saveSession, session } from '../core/session';
import { centerDesign, COVER_ALL, onViewChange } from '../core/view';
import { t } from '../i18n';
import { createButton } from '../ui/Button';
import { addIcon, ICON } from '../ui/icons';
import { drawPanel } from '../ui/box';
import { createStepper } from '../ui/Stepper';
import { UI, UI_FONT } from '../ui/theme';

const PANEL_W = 1000;
const PAD = 60; // inner horizontal padding of the panel
const HEAD_H = 130;
const ROW_H = 126;
const FOOT_H = 140;
const PANEL_H = HEAD_H + DLC_IDS.length * ROW_H + FOOT_H;
const TEXT_W = 480;
const STEPPER_W = 260;

const DLC_ICONS: Record<DlcId, string> = { disasters: ICON.disaster, cracow: ICON.smog, winter: ICON.snow, pigeons: ICON.pigeon, foam: ICON.foam, chain: ICON.chain };

/** DLC manager, opened over the mode choice or the player setup: an on/off switch for every DLC. */
export class DlcScene extends Phaser.Scene {
  private from = 'Mode';

  constructor() {
    super('Dlc');
  }

  init(data: { from: string }): void {
    this.from = data.from;
  }

  create(): void {
    const fit = () => centerDesign(this, { w: PANEL_W + 40, h: PANEL_H + 30 });
    fit();
    onViewChange(this, fit);
    const cx = GAME_WIDTH / 2;
    const top = (GAME_HEIGHT - PANEL_H) / 2;
    const left = cx - PANEL_W / 2 + PAD;

    // dim the menu and swallow clicks outside the panel
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, COVER_ALL, COVER_ALL, UI.dim, 0.5).setInteractive();
    const g = this.add.graphics();
    drawPanel(g, cx - PANEL_W / 2, top, PANEL_W, PANEL_H, 30, UI.panel);
    this.add.text(cx, top + 66, t('dlc.title'), { fontFamily: UI_FONT, fontSize: '56px', color: UI.titleCss, fontStyle: 'bold' }).setOrigin(0.5);

    DLC_IDS.forEach((id, i) => {
      const y = top + HEAD_H + (i + 0.5) * ROW_H;
      addIcon(this, left + 36, y, DLC_ICONS[id], 1.1);
      const title = this.add.text(left + 92, 0, t(`dlc.${id}`), { fontFamily: UI_FONT, fontSize: '38px', color: UI.inkCss, fontStyle: 'bold' });
      const info = this.add.text(left + 92, 0, t(`dlcInfo.${id}`), { fontFamily: UI_FONT, fontSize: '26px', color: UI.inkCss, wordWrap: { width: TEXT_W } }).setAlpha(0.8);
      title.y = y - (title.height + info.height) / 2;
      info.y = title.y + title.height;
      createStepper(this, {
        x: cx + PANEL_W / 2 - PAD - STEPPER_W / 2,
        y,
        width: STEPPER_W,
        labels: [t('settings.off'), t('settings.on')],
        index: session.dlc[id] ? 1 : 0,
        labelSize: 34,
        onChange: (k: number) => {
          session.dlc[id] = k === 1;
          saveSession();
        },
      });
    });

    createButton(this, {
      x: cx,
      y: top + PANEL_H - 80,
      width: 360,
      height: 90,
      label: t('settings.close'),
      fontSize: 40,
      fill: UI.accent,
      onClick: () => this.close(),
    });
    this.input.keyboard?.on('keydown-ESC', () => this.close());
  }

  /** Restarts the paused menu, so its DLC button shows the new count. */
  private close(): void {
    this.scene.start(this.from);
  }
}
