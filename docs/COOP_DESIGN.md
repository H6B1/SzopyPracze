# Kooperacja

Dla dzieci, które pierwszy raz siadają do komputera: **jak najprościej, bez utrudnień, nie da się nic zepsuć**.
2–4 graczy, bez kumpla. Chodzenie i jeden przycisk akcji jak w rywalizacji.

## Cykl (4 kroki)
1. **Brudne** ubrania z kupki w pokoju (po jednej rzeczy).
2. **Pralka**: mieści 3 rzeczy (5 przy 3–4 graczach) (kółka nad nią pokazują ile jest) i rusza sama, gdy jest pełna (albo gdy nie ma już nic brudnego).
3. **Sznurek**: jedno kliknięcie wyjmuje całe pranie do miski; z miską idzie się do ogrodu i na każdym miejscu wiesza po jednej rzeczy.
4. **Kosz na gotowe**: suche rzeczy zbiera się do miski (do 4 naraz, przy 3–4 graczach do 5) i oddaje za punkty jednym kliknięciem.

Miska przyjmuje naraz mokre i suche: mokra rzecz powieszona w miejsce suchej zamienia się z nią. Dzięki temu gra nigdy się nie blokuje.

## Podpowiedzi
Nad każdym miejscem, którego można użyć, skacze strzałka w kolorze gracza. Samouczek i cofanie akcji jak w rywalizacji (`docs/GAME_DESIGN.md`);
miskę można też wstawić z powrotem do pralki albo postawić na podłodze.

## Punkty
Wspólny wynik, 1–3 gwiazdki zapalane w trakcie gry (progi `COOP_STARS_PER_MIN`, celowo łatwe).
W większej drużynie dzieci przynoszą więcej prania, pralka mieści 5 rzeczy, a w ogrodzie są 2 sznurki po 3 miejsca
(jedna korba przykrywa oba), więc każdy ma co robić. Wszystko w jednej tabelce: `COOP_TEAMS` w `config.ts`;
progi gwiazdek rosną razem z drużyną (`stars`).

## Świat
Domek w stylu Simsów (przekrój), ogród obok i za domem. Dzieci wracają szkolnym autobusem, idą przez furtkę i drzwi,
wbiegają po schodach i po chwili ich brudne ubrania spadają zsypem.
Przeszkody w kooperacji są **domyślnie wyłączone** (osobne przełączniki od rywalizacji), ułatwienia włączone.

## Czego celowo nie ma
Proszku do pralki, składania i zamieniania rzeczy w łapkach, okna do podawania, zamówień na czas,
rzeczy dla dwóch graczy, sortowania kolorów, awarii.

## Technicznie
Model `src/game/CoopModel.ts` (cele podpowiedzi: `tasks()`), widok `src/game/CoopView.ts`, scena `src/scene/drawCoop.ts`.
Balans: `npm run sim:coop` (boty idą za celami; `child` to bardzo wolny gracz; `npm run sim:coop -- 4` liczy tylko drużynę 4-osobową). Test w przeglądarce (dev):
`szopy.mode("coop")`, `szopy.start("Game")`, `szopy.act(0)`, `szopy.state()`.
