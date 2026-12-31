import Phaser from 'phaser';
import { CHAIN_STAGES, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { centerDesign, COVER_ALL, onViewChange } from '../core/view';
import { t } from '../i18n';
import { drawPanel } from '../ui/box';
import { createButton } from '../ui/Button';
import { UI, UI_FONT } from '../ui/theme';
import type { GameScene } from './GameScene';

const PANEL_W = 760;
const PANEL_H = 620;
const BUTTON = { w: 320, h: 82, gap: 18 };

/** Test window over a match: starts the chain reaction from any of its stages. */
export class ChainTestScene extends Phaser.Scene {
  constructor() {
    super('ChainTest');
  }

  create(): void {
    const fit = () => centerDesign(this, { w: PANEL_W + 40, h: PANEL_H + 30 });
    fit();
    onViewChange(this, fit);
    const cx = GAME_WIDTH / 2;
    const top = (GAME_HEIGHT - PANEL_H) / 2;
    this.add.rectangle(cx, GAME_HEIGHT / 2, COVER_ALL, COVER_ALL, UI.dim, 0.5).setInteractive();
    drawPanel(this.add.graphics(), cx - PANEL_W / 2, top, PANEL_W, PANEL_H, 30, UI.panel);
    this.add.text(cx, top + 62, t('chain.test'), { fontFamily: UI_FONT, fontSize: '44px', color: UI.titleCss, fontStyle: 'bold' }).setOrigin(0.5);
    this.add.text(cx, top + 114, t('chain.testStart'), { fontFamily: UI_FONT, fontSize: '28px', color: UI.inkCss }).setOrigin(0.5);

    const close = () => {
      this.scene.resume('Game');
      this.scene.stop();
    };
    const spot = (i: number) => ({ x: cx + (i % 2 ? 1 : -1) * ((BUTTON.w + BUTTON.gap) / 2), y: top + 190 + Math.floor(i / 2) * (BUTTON.h + BUTTON.gap) });
    CHAIN_STAGES.forEach((stage, i) => {
      createButton(this, {
        ...spot(i),
        width: BUTTON.w,
        height: BUTTON.h,
        label: `${i + 1}. ${t(`chainStage.${stage}`)}`,
        fontSize: 34,
        onClick: () => {
          (this.scene.get('Game') as GameScene).forceChain(stage);
          close();
        },
      });
    });
    createButton(this, { ...spot(CHAIN_STAGES.length), width: BUTTON.w, height: BUTTON.h, label: t('settings.close'), fontSize: 34, fill: UI.accent, onClick: close });
    this.input.keyboard?.on('keydown-ESC', close);
  }
}
