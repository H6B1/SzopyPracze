<div align="center">

<img src="docs/screenshots/logo.png" alt="Raccoon Laundry" width="640">

### A cozy laundry game for 1–4 raccoons on one big screen

*(Polish title: **Szopy Pracze**)*

<a href="https://h6b1.github.io/SzopyPracze/"><img src="https://img.shields.io/badge/PLAY_NOW-in_your_browser-e2674a?style=for-the-badge&labelColor=24401e" alt="Play now in your browser"></a>

**https://h6b1.github.io/SzopyPracze/**

<img src="https://img.shields.io/badge/players-1--4-8fb34a?style=flat-square" alt="1 to 4 players">
<img src="https://img.shields.io/badge/controls-touch_or_keyboard-4f9a8f?style=flat-square" alt="Touch or keyboard">
<img src="https://img.shields.io/badge/languages-English_%7C_Polski-e0b04a?style=flat-square" alt="English and Polish">
<img src="https://img.shields.io/badge/built_with-Phaser_%2B_TypeScript-6fb6ea?style=flat-square" alt="Built with Phaser and TypeScript">

<br><br>

<img src="docs/screenshots/mode.jpg" alt="Choosing between versus and co-op" width="900">

</div>

## What is it?

Somebody upstairs has a lot of dirty clothes, and the raccoons are in charge of the laundry.
Hang it, dry it, bring it in, and score points before the clock runs out.

- **1 to 4 players on one device**: a big touch screen where everybody gets their own buttons, a keyboard, or both at once
- **Two modes**: race your neighbours, or run one house together
- **Four seasons**: each one looks different and changes how fast the laundry dries
- **Twenty raccoons**: ten girls and ten boys, from a pirate to a dinosaur, each with a house in their own colors
- **Short matches** of 2, 3 or 5 minutes, with rules simple enough for children
- **In Polish and English**: the game starts in Polish; to switch, click the gear in the corner and change the first option (*Język*)

<div align="center">
<img src="docs/screenshots/raccoons.png" alt="The twenty raccoons in their costumes" width="900">
</div>

## Versus

For 1 to 4 players. Every raccoon has their own house and garden, and whoever brings in the most laundry wins.

<div align="center">
<img src="docs/screenshots/versus.jpg" alt="Four players in versus mode" width="900">
</div>

1. **Take** wet clothes from your clean basket (a helper does the washing for you).
2. **Hang** them on the line.
3. **Wait** until they are dry.
4. **Put them in the crate** with the star to score.

Life in the garden is not always easy:

| What happens | What to do |
|:--|:--|
| Rain, snow or a cheeky bird | Turn the **crank** on the pole to cover your laundry, and roll the cover back afterwards: it dries slower in the shade |
| Kids with a ball | Open the **gate** and step out to scare them away before they kick |
| Strong wind | Pick up what it blows off the line |
| Cars splashing through puddles, a snow plough in winter | Keep the line covered |

Sometimes you get help too: a light breeze, sunshine, or a friend who drops by.
Every obstacle and help can be switched off in the menu.

### DLC

Extras that turn the game upside down, in both modes. Switch them on and off with the **DLC** button in the menus; only the chain reaction is on from the start.

- **Cracow**: thick, dark smog outdoors. Washed clothes are dirty again the moment they are outside.
- **Winter season**: Arctic frost. Washed clothes freeze: you can hang them up, but they never dry. In versus the raccoons wear warm jackets.
  In co-op, take a jacket from the coat rack before you leave the house, or you turn into ice and your friend has to pull you home.
- **Pigeon mafia**: the pigeons want bread. Fetch some from the house for the boss and they fly away, until the next visit. Don't, and everything on the line and in the clean basket gets dirty.
- **Foam party**: too much detergent. Foam fills everything, only the ears stick out, and every step into it is a slide. At least it rinses dirty laundry.
- **Natural disasters**: birds, a tornado, diesel cars, locusts, a sandstorm, a flood and the neighbour after a party. They are not fair and not meant to be.
- **Chain reaction**: dogs dig up the lawn, and that is only the beginning. Expect a gorilla, a gardener, a downpour, very tall grass, cows and
  something from above. It happens at most once a match (85% of matches), and your house may not survive it.

## Co-op

For 2 to 4 players who share one house, one garden and one score. It is very simple on purpose:
somebody using a computer for the first time should be able to play it.

<div align="center">
<img src="docs/screenshots/coop.jpg" alt="Four players in co-op mode" width="900">
</div>

1. **Carry** dirty clothes to the washer. It starts by itself when it is full.
2. **Take** the whole wash out in a basket with one press.
3. **Hang** it on the line in the garden.
4. **Collect** the dry clothes and drop them in the basket with the star.

The kids come home on the school bus now and then and bring more laundry. Earn up to **three stars** together.

The house grows with the team:

| Players | Washer | Drying lines | Laundry |
|:--:|:--:|:--:|:--|
| 2 | 3 clothes | 1 | normal |
| 3 | 5 clothes | 2 | more |
| 4 | 5 clothes | 2 | even more |

## Seasons

Pick a season in the menu, and the background changes with it, or let the wheel decide before the match.

<div align="center">
<img src="docs/screenshots/season.jpg" alt="The wheel that draws the season" width="900">
</div>

| Season | Laundry dries | Watch out for |
|:--|:--|:--|
| Spring | as usual | birds |
| Summer | fast | rain |
| Autumn | slowly | strong wind |
| Winter | very slowly | snow |

## Controls

There is only **one action button**: it takes, hangs, loads and delivers, depending on where you stand.
Press it again to undo: things go back or down on the ground. Bouncing arrows in your color show where you can use it,
and a tutorial explains each step the first time.

| Player | Move | Action |
|:------:|:----:|:------:|
| 1 | `W` `A` `S` `D` | `Space` |
| 2 | Arrow keys | `Enter` |
| 3 | `I` `J` `K` `L` | `H` |
| 4 | Numpad `8` `4` `5` `6` | Numpad `0` |

These are the default keys. To change one, click it in the menu and press the new key (during a match: in the settings).
On a touch screen each player gets a pad at the bottom: four directions and one big button. Phones work too, held sideways.

<div align="center">
<img src="docs/screenshots/menu.jpg" alt="Menu: players, match length, difficulty, season and raccoons" width="900">
</div>

## Music

All art and sound is generated by code. The game has its own music, written in the manner of classical pieces
and played on soft synthesized strings and a flute: single drops like a light rain in the menus, a brisk
snowstorm in versus, a cheerful summer day in co-op.

## Run it locally

You need [Node.js](https://nodejs.org/).

```bash
npm install
npm run dev              # development server
npm run dev -- --host    # also reachable from a tablet on the same network
npm run build            # static build in dist/
```

Built with Vite, TypeScript and Phaser 4. Every push to `main` is built, tagged and published by GitHub Actions.

Design documents (in Polish): [game design](docs/GAME_DESIGN.md), [co-op](docs/COOP_DESIGN.md), [roadmap](docs/ROADMAP.md).
