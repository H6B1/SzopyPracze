# Szopy Pracze

Webowa gra w przeglądarce dla 1–3 graczy na jednym dużym ekranie dotykowym.
Szczegóły rozgrywki: `docs/GAME_DESIGN.md`.

## Zasady pracy
- Rozmawiamy po polsku; kod, nazwy i komentarze w kodzie po angielsku.
- Commitujemy każdą, nawet najmniejszą zmianę osobno (małe, atomowe commity), żeby łatwo cofać.
- Wersjonowanie (semver, tagi `vX.Y.Z`, widoczna w menu; każdy build z `main` w CI sam dodaje tag z kolejnym numerem poprawki i po wdrożeniu publikuje GitHub Release o tej samej nazwie, nowy etap/major ustawiamy w `package.json`): przed 1.0.0 wersja `0.<etap>.<poprawka>` (np. `v0.6.0` = koniec etapu 6).
  Pierwsza w miarę grywalna wersja = `v1.0.0`. Do 1.0.0 pracujemy na `main`; od 1.0.0 każda zmiana na osobnej gałęzi + PR.
- Gra ma działać w przeglądarce, przede wszystkim na dużych ekranach dotykowych (multi-touch, duże przyciski).
- Styl: prosty, kolorowy, nierealistyczny, spokojna muzyka w tle.
- Żadnych emoji ani symboli Unicode (◀ ▶ ← → itp.) w UI – ikony jako SVG generowane w kodzie (`src/ui/icons.ts`).

## Stack
Vite + TypeScript + Phaser 3, statyczny build (GitHub Pages). Assety generowane w kodzie, bez plików zewnętrznych (wyjątek: font logo Chewy z `@fontsource/chewy`, dołączony do buildu).

## Konwencje
- Wszystkie identyfikatory w kodzie (zmienne, funkcje, pliki, klucze) po angielsku. Nazewnictwo sceny: `yard` = cała posesja gracza (dom + ogród), `garden` = ogrodzona siatka pól, `fence` = płot, `gate` = furtka.
- Statyczną grafikę sceny rysujemy raz do tekstury (`bakeStatic` w `src/scene/bake.ts`); obiekty Graphics odtwarzają wszystkie polecenia co klatkę i spowalniają grę.
- Wszystkie wartości do balansowania w `src/config.ts`.
- Teksty UI tylko przez słowniki w `src/i18n/` (domyślnie `en`, także `pl`).
- Losowość (kolejność ubrań, zdarzenia) przez seedowany RNG, żeby gracze mieli tę samą sekwencję.
- Dokumenty: `docs/GAME_DESIGN.md`, `docs/ROADMAP.md`, `docs/TODO.md`.
