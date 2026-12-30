# Plan etapów

Każdy etap = wiele małych commitów.

1. ✅ **Szkielet**: Vite + TypeScript + Phaser, skalowanie do Full HD, pusta scena, deploy na GitHub Pages.
2. ✅ **Config i i18n**: `src/config.ts`, `src/i18n/en.ts`, `pl.ts`, seeded RNG.
3. ✅ **Ekran startowy**: liczba graczy, sterowanie, wybór szopa, czas gry, tempo.
4. ✅ **Scena**: domki, ogródki, druty, płotek, ulica (grafika proceduralna, pastele).
5. ✅ **Jeden gracz**: ruch, przycisk akcji, kosz, pomocnik + pralka, wieszanie, schnięcie, punkty.
6. ✅ **Wielu graczy**: 2–3 graczy, klawiatura + multi-touch, wspólny seed ubrań.
7. ✅ **Utrudnienia**: samochód, dzieci z piłką, ptak, deszcz + zapowiedzi + harmonogram.
8. ✅ **Dźwięk**: muzyka w tle, efekty cartoon.
9. ✅ **10 szopów**, ekran końcowy z wynikami, pauza, wyciszenie.
10. ✅ **Szlify i balans**: symulacja z botem (`npm run sim`), zamiana prania na pełnym drucie, łatwiejszy poziom bez nudy, pełny ekran, marginesy.
11. ✅ **Szlify przed wydaniem** → wersja 1.0.0 (pierwsza grywalna; kooperacja jeszcze zablokowana).
    Zrobione w trakcie: ruch uliczny i kałuże po deszczu zamiast przeszkody „samochód”, szkolny autobus z małymi szopami przy piłce; kałuże przed domami, widoczna kupa ptaka, brudne pranie wylatuje z okna,
    oznaczone kosze, metalowy drut w ogrodzie, większy pad z całym krzyżakiem jako strefą dotyku;
    kosze i skrzynka używane z sąsiedniego pola (dzieciom łatwiej niż wchodzenie na nie); wybór przeszkód i ułatwień w menu; trzy miejsca na drucie, wyraźniejsze (pomarańczowe) podświetlenia celów, wybór przeszkód jako wiersz pod opcjami;
    nowe logo (Chewy, ogon szopa), ekran wyboru trybu rywalizacja / kooperacja (kooperacja w budowie i zablokowana);
    nowe ilustracje trybów i nowe ubrania, język w ustawieniach, żywsza muzyka w rywalizacji;
    przełączniki wł./wył. zmieniają się przy każdym stuknięciu; nowe ułatwienia: słońce (pranie schnie w mig) i wizyta znajomego – inne zwierzę – (1–3 zadania za gracza); przewijane okno przeszkód; testowe API `window.szopy` w trybie deweloperskim;
    słońce w stylu ryciny, każdy gracz ma innego znajomego; trzy style muzyki (ambient w menu, wyścig w rywalizacji, spotkanie przyjaciół w kooperacji).
12. ✅ **Kooperacja** (`docs/COOP_DESIGN.md`) → wersja 1.1.0. Od 1.0.0 każda zmiana na osobnej gałęzi + PR.
13. ✅ **Czytelność i telefony** → wersja 1.2.0: gra na cały ekran, większe HUD i przyciski na telefonach, wspólne podpowiedzi w obu trybach
    (strzałki), samouczek do pominięcia, cofanie akcji, banery zdarzeń, szybszy start i pranie, daszek na korbę chroniący pranie, przeganianie dzieci z piłką.
14. ✅ **Pory roku**: wybór w menu lub losowanie na kole; tempo schnięcia, częstość utrudnień i wygląd planszy zależą od pory.
15. **Testy na prawdziwym dużym ekranie dotykowym** i poprawki po nich.
