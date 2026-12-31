# Handoff: stan projektu Szopy Pracze (do kontynuacji w nowym wątku)

Ostatnia aktualizacja: 2026-12-19. Użytkownik rozmawia po polsku, kod/identyfikatory po angielsku.
Zasady pracy: patrz `CLAUDE.md` (małe atomowe commity, wszystko do balansu w `src/config.ts`, teksty przez `src/i18n/`).

## Co to jest
Webowa gra w stylu Overcooked o praniu. 1–4 graczy na jednym dużym ekranie dotykowym/klawiaturze.
Szopy robią pranie: pomocnik pierze automatycznie, gracz wiesza mokre na drucie w ogródku, zbiera suche za punkty.
Rywalizacja na punkty, mecze 2/3/5 min, tempo ×0.75/1/2.5/5 (dzieli czasy akcji). Szczegóły: `docs/GAME_DESIGN.md`.

## Stan prac (roadmapa w `docs/ROADMAP.md`)
Zrobione: etap 1 (szkielet Vite+TS+Phaser 4, deploy workflow na GitHub Pages), 2 (config, i18n en/pl, seedowany RNG),
3 (menu startowe), 4 (scena: domki, ogrody, płoty, ulica, chmury, wiatr; wiele poprawek wyglądu),
9 (20 szopów z części `game/raccoons.ts`: 10 dziewczynek i 10 chłopców, przebrania w `game/costumes.ts`, imiona `raccoonName()` w i18n, szopy w menu/HUD/wynikach),
8 (dźwięk: `audio/AudioEngine.ts` singleton `audio` z efektami i pętlami szumu, `audio/Music.ts` klasyczne melodie z nut w `audio/scores.ts`; kontekst startuje przy pierwszym dotyku/klawiszu; Phaser ma `audio.noAudio`),
10 (szlify: symulacja balansu `tools/balance-sim.ts` uruchamiana `npm run sim` – zachłanny bot gra `YardModel` bez przeglądarki; zamiana mokrego prania z suchym/brudnym na drucie; pełny ekran w ustawieniach),
7 (przeszkody: `game/ObstacleScheduler.ts` harmonogram z ziarna, reakcje w `YardModel`, efekty w `effects/ObstacleFx.ts`),
6 (sterowanie dotykowe per gracz: `game/TouchInput.ts`, wspólna logika powtarzania kroku w `game/PlayerInput.ts`),
5 (rozgrywka: ruch po siatce dla 1–3 graczy, kosze, pomocnik + pranie, wieszanie, schnięcie, skrzynka za punkty, HUD, ekran wyników).
NIE zrobione:
6 (3 graczy: klawiatura+multitouch), 7 (przeszkody + zwiastuny + wpływ wiatru), 8 (dźwięk), 9 (10 szopów, ekran końca, pauza), 10 (balans).
Repo: https://github.com/H6B1/SzopyPracze (`origin`, gałąź `main`). Pages: użytkownik musi włączyć źródło „GitHub Actions"; adres https://h6b1.github.io/SzopyPracze/.

## Uruchamianie
`npm run dev` (podgląd), `npm run build` (tsc + vite). Testy wizualne: Brave (`/usr/bin/brave`) przez `playwright-core`
zainstalowane w katalogu tymczasowym sesji (skrypty `shot.mjs`, `game.mjs` w scratchpadzie; mogą zniknąć —
wystarczy `npm i playwright-core` poza projektem i `chromium.launch({executablePath:'/usr/bin/brave', args:['--no-sandbox']})`).
Firefox headless i `pkill -f` zabijają powłokę — nie używać. Serwer podglądu: `npx vite preview --port 4173` (może nadal działać: `fuser -k 4173/tcp`).

## Architektura (src/)
- `config.ts` – wszystkie zmienne: rozdzielczość 1920×1080, czasy, punkty, ubrania (skarpetki 5pkt/5s, koszulka 10/7, spodnie 15/10),
  `LINE_SLOTS=2`, `WASH_TIME`, przeszkody (`car|ball|bird|rain|wind`, odstęp 10–25 s, zwiastun), `SAME_OBSTACLES_FOR_ALL`, `SAME_CLOTHES_FOR_ALL`,
  domyślne klawisze (`KEY_BINDINGS`, zmienione przez graczy w `session.keys`, logika w `core/keys.ts`: P1 WASD+Spacja, P2 strzałki+Enter, P3 IJKL+H, P4 numeryczna 8456+0), siatka ogrodu `GARDEN_COLS=5`, `GARDEN_ROWS=4`, `WIRE_ROW=1`, `GATE_COL=1`,
  wiatr (`WIND_*`), przeszkody (`OBSTACLE_*`, `CAR_SPLASH_CHANCE`, `RAIN_DURATION`, `FIRST_OBSTACLE_DELAY`), chmury (`CLOUD_*`), FPS (`FPS_OPTIONS=[30,60]`, domyślnie 30).
- `core/rng.ts` (Rng mulberry32), `core/session.ts` (ustawienia + localStorage: liczba graczy, sterowanie, szop, długość, tempo, fps).
- `i18n/` (`en.ts` domyślny, `pl.ts`, `index.ts` z `t()`).
- `scenes/` BootScene (tworzy tekstury liścia i chmur) → MenuScene → GameScene (na razie tylko scenografia + wiatr + chmury); SettingsScene (nakładka z zębatki).
- `ui/Button.ts` – duży przycisk dotykowy (opcjonalnie z ikoną SVG); `ui/Stepper.ts` – strzałki lewo/prawo z nazwą wartości pomiędzy, używane dla wszystkich opcji w menu i ustawieniach; `ui/icons.ts` – ikony SVG; `ui/keyHint.ts` – podpowiedź klawiszy z keycapów; `ui/theme.ts` – kolory UI z palety sceny (menu wygląda jak gra); `ui/settingsButton.ts` – zębatka.
- `game/` – rozgrywka: `YardModel.ts` (czysta logika jednego podwórka: kosze, pomocnik, drut, gracz, punkty; `update(dt)`, `move`, `action`),
  `YardView.ts` (rysuje stan modelu co klatkę, podświetla pola docelowe, paski schnięcia, bańka prania), `KeyboardInput.ts`, `Hud.ts`, `textures.ts` (ubrania, szopy-placeholdery, pomocnik, kosze, skrzynka).
- `scenes/ResultsScene.ts` – nakładka końca meczu (ranking, remis, zagraj ponownie / menu).
- `effects/Wind.ts` (liście + smugi, `start('light'|'strong', sek)`, `cloudPush`), `effects/Clouds.ts` (losowe kreskowane chmury z głębią, dryf + pchanie wiatrem).
- `scene/` – rysowanie sceny kodem: `layout.ts` (stałe układu), `gardenGrid.ts` (geometria siatki w rzucie ukośnym: `gardenGrid(leftX)`, `corner`, `cellCenter`, `cellCorners`, `lineSlotCols`),
  `drawHouse.ts`, `drawProps.ts` (płot słupkowo-deskowy, dekoracyjna bramka, drzewa, krzewy, kwiaty, słupki, klamerki), `drawYard.ts` (`drawYards` składa całość i zwraca `YardAnchors`: grid, drzwi, miejsca kołeczków),
  `drawStreet.ts`, `drawBackdrop.ts` (niebo, wzgórza), `yardStyle.ts` (10 wariantów wyglądu posesji wg numeru szopa), `palette.ts`, `shapes.ts`, `bake.ts`.
- Nazewnictwo sceny: `yard` = posesja gracza (dom+ogród), `garden` = siatka pól, `fence` = płot, `gate` = furtka.

## Ważne ustalenia projektowe
- Ruch po polach siatki (jak szachy), jeden przycisk akcji kontekstowy (weź/powieś/zdejmij/podnieś), stałe punkty za interakcje.
- Rzut ukośny: głębia biegnie w górę i w prawo (`DEPTH_DX_PER_DY=0.75`), światło z lewej góry, cieniowanie w 3 tonach; styl linorytu/Bluey, pastelowo-zielony, kreskowanie.
- Posesje przylegają, między sąsiadami jeden wspólny płot, dom mieści się w ogrodzeniu, za domem wąski pas trawnika i niewidoczny tylny płot. Ścieżka od drzwi do bramki w kolumnie `GATE_COL`.
- Drut w rzędzie `WIRE_ROW`, kołeczki (2) w polach tego rzędu (`lineSlotCols`). Kosze (brudny i czysty): plan = rząd 0 po obu stronach drzwi (czeka na potwierdzenie użytkownika). Pomocnik wychodzi drzwiami (kotwica `door`).
- Wszystkie ubrania/zdarzenia losowo, ale z ziarna, żeby każdy gracz miał to samo (flagi w configu). Przeszkody mają zwiastuny. Obrona przed przeszkodami i tryb współpracy → `docs/TODO.md`.
- Wiatr: słaby przyspiesza schnięcie, silny zrzuca pranie; wizual gotowy, logika w etapie 7. Wiatr pcha chmury (silny mocno, słaby powoli), bez wiatru chmury dryfują bardzo wolno.
- Dotyk: każdy gracz ma własną strefę z przyciskami kierunków i akcji; pasek u dołu jest wąski (~50 px), przyciski rysować półprzezroczyście nad ogrodami/ulicą (decyzja w etapie 6).
- Ustawienia: ikona zębatki (lewy górny róg, także Esc) na każdym ekranie otwiera `SettingsScene` jako nakładkę i pauzuje scenę pod spodem (`ui/settingsButton.ts`, `addSettingsButton(scene)`). Tam FPS (domyślnie 30, opcja 60, `game.loop.targetFps`) i w grze „Menu główne” (zamiast przycisku Back). Nowe ustawienia w trakcie gry dodawać tutaj.

## Lekcje / pułapki
- Obiekty Graphics odtwarzają polecenia co klatkę → statyczną scenerię rysować raz do tekstury (`bakeStatic`, warstwy: niebo −3, chmury −2, pierwszy plan −1). Dało 3→21 fps w renderowaniu programowym.
- Głębia obiektów ruchomych = ich y na ziemi. Podwórka pieczone w 3 warstwach (`bakeLayers`): ziemia (−1), suszarka (y ziemi drutu), przedni płot (`FRONT_LAYER_Y`), więc szopy chowają się za drutem/płotem poprawnie.
- Test przeszkód: tymczasowo (bez commitu) skrócić odstępy w configu, wymusić kolejność typów w `ObstacleScheduler.next()` i powiesić ubrania na starcie w `GameScene`; robić serię zrzutów i `montage` (ImageMagick).
- Test dźwięku w headless: podmienić `window.AudioContext` w `addInitScript` i liczyć `createOscillator` (słychać nic nie będzie).
- Test wielodotyku: Playwright z `hasTouch` + CDP `Input.dispatchTouchEvent` z kilkoma `touchPoints`.
- W headless (render programowy) gra ma bardzo mało fps, a `dt` jest obcinane do 0.1 s → czas gry płynie wolniej. Testy: tempo ×5 przez localStorage `szopy.session`.
- Phaser 4.3: `renderTexture.draw(graphics)` działa; tekstury z canvasu przez `textures.addCanvas`.
- Rysowanie scen w kodzie: pomocnicze `poly/box/line/dashedLine` w `scene/shapes.ts`, `shade(kolor, k)` w palette do tonów.

## Następny krok
Etap 11: testy użytkownika na prawdziwym ekranie dotykowym i poprawki po nich. Potem wersja 1.0.0, a od niej praca na gałęziach + PR.
Balans: po zmianach w configu uruchomić `npm run sim` (średni wynik, rozrzut, trafienia przeszkód, % bezczynności na poziom).
Do przedyskutowania: miejsce skrzynki, tempo pomocnika, balans punktów i przeszkód, wygląd padów, muzyka, czy dwóch graczy może mieć tego samego szopa.
