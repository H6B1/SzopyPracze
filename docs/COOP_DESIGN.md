# Kooperacja – projekt do oceny

Propozycja, do poprawek przez autora. Nic z tego nie jest jeszcze zrobione (tryb jest zablokowany).

## Założenia (od autora)
- **Dokładnie 2 graczy** (na razie). W menu kooperacji suwak liczby graczy znika, zawsze 2.
- **Bez pomocnika**: szopy same robią całą pracę.
- Chodzą **tak samo jak w rywalizacji**: po polach siatki, jeden przycisk akcji, jedna rzecz w łapkach.
- **Mniej prania, ale więcej kroków** na każdą rzecz, więc trzeba się dzielić pracą.
- Wspólny widok: **dom (w przekroju) i ogród**, szopy przechodzą między pomieszczeniami.

## Widok
Jeden ekran 1920×1080, jedna wspólna siatka 10 × 4 pól:

```
           DOM (przekrój, widać wnętrze)               |  OGRÓD
  kol:  0         1     |  2        3        4         |  5     6     7     8     9
 rząd 0 [kosz brud.]  .   |  .      [pralka]   .     [okno]  .   [kołek][kołek][kołek][kołek]  <- drut
 rząd 1   .           .  drzwi .        .        .     |  .     .     .     .     .
 rząd 2   .           .   |  .        .        .     drzwi  .     .     .     .     .
 rząd 3 [szafa]       .   |  .      [stół]     .       |  .     .     .     .     .
        POKÓJ             ŁAZIENKA / PRALNIA            OGRÓD
```

- **Pokój** (lewo): kosz z brudnym praniem (tu pojawiają się brudne rzeczy) i **szafa** – tu oddaje się gotowe, złożone pranie za punkty.
- **Pralnia** (środek): **pralka** i **stół do składania**.
- **Ogród** (prawo): drut z **4 miejscami** (dla dwóch graczy).
- Ściany z **drzwiami** (pola przejścia) między pokojem a pralnią i między pralnią a ogrodem.
- **Okno** między pralnią a ogrodem działa jak półka: jeden szop odkłada rzecz na parapet, drugi bierze ją z drugiej strony.
  To skrót dla zgranej drużyny (nie trzeba chodzić przez drzwi).
- Pady dotykowe obu graczy na ulicy na dole: lewy i prawy.

## Droga jednej rzeczy (7 kroków zamiast 3)
1. Wziąć brudne z kosza w pokoju.
2. Włożyć do pralki (mieści **3 rzeczy**; rusza sama, gdy jest pełna albo 3 s po ostatnim włożeniu).
3. Po praniu (`WASH_TIME`) wyjąć mokre (po jednej).
4. Zanieść (albo podać przez okno) i powiesić na drucie.
5. Zdjąć suche.
6. Położyć na stole – składa się samo w 1,5 s (animacja) – i wziąć złożone.
7. Włożyć do szafy: punkty dla drużyny.

Dzięki temu naturalnie wychodzi podział: jeden szop pierze i składa w domu, drugi wiesza w ogrodzie.
Pralka na 3 rzeczy nagradza zgranie (pełny wsad = mniej czekania).

## Tempo i punkty
- Nowe brudne pranie rzadziej niż w rywalizacji (np. co 9 s zamiast co 4 s; w configu).
- Punkty dopiero w szafie: punkty ubrania × 2 (wspólny wynik pod zegarem, jak teraz).
- Ekran końcowy: wynik drużyny i **1–3 gwiazdki** (progi w configu, zależne od czasu gry), zamiast zwycięzcy.

## Przeszkody i ułatwienia
- Działają w ogrodzie tak jak teraz (deszcz, wiatr, ptak, piłka, kałuże; słońce, wiaterek).
- Znajomy pomaga w ogrodzie (wiesza i zdejmuje), do domu nie wchodzi.
- W domu na razie żadnych przeszkód.

## Kolejność prac
1. Model kooperacji (wspólna siatka, 2 graczy, stacje) i bot w symulacji balansu.
2. Rysunek domu w przekroju i ogrodu na jednym ekranie.
3. Widoki stacji (pralka z wsadem, stół, szafa, parapet), HUD, ekran końcowy z gwiazdkami.
4. Menu kooperacji (zawsze 2 graczy) i odblokowanie trybu.

## Pytania do autora
- Czy składanie na stole zostaje (więcej kroków), czy suche pranie od razu do szafy?
- Okno-półka: tak czy nie?
- Pralka na 3 rzeczy, czy na 1 (prościej, ale mniej współpracy)?
