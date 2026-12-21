# Kooperacja – projekt

Stan (gałąź `coop`): grywalne. Zrobione: model (`src/game/CoopModel.ts`), rysunek sceny (`src/scene/drawCoop.ts`),
widok (`src/game/CoopView.ts`), tekstury stacji (`src/game/coopTextures.ts`), dźwięki, menu (zawsze 2 graczy, bez kumpla),
przeszkody w ogrodzie, wynik drużyny z 1–3 gwiazdkami (`COOP_STARS_PER_MIN`), symulacja balansu (`npm run sim:coop`).
Domek w stylu Simsów (przekrój jak domek dla lalek), z dywanem, zegarem i kwiatkiem; siatka 12 × 4: pokój 3 kolumny
(w pierwszej schody na górę), pralnia 3, ogród 6.
Skąd brudy: co jakiś czas (`COOP_KIDS_INTERVAL`) dzieci wracają szkolnym autobusem, wbiegają schodami na górę
i po chwili ich brudne ubrania spadają zsypem na kupkę w pokoju; do tego pranie zrzucone na trawę.
Okna do podawania nie ma (usunięte): pranie nosi się przez drzwi do ogrodu.
Do zrobienia: testy na prawdziwym ekranie i dopracowanie balansu. Poniżej pierwotny projekt (układ pól się zmienił, patrz `src/config.ts`).
Test w przeglądarce (dev): `szopy.mode("coop")`, `szopy.start("Game")`, `szopy.act(0)`, `szopy.state()`.

## Założenia (od autora)
- **Dokładnie 2 graczy** (na razie). W menu kooperacji suwak liczby graczy znika, zawsze 2.
- **Bez pomocnika**: szopy same robią całą pracę.
- Chodzą **tak samo jak w rywalizacji**: po polach siatki, jeden przycisk akcji, jedna rzecz w łapkach.
- **Mniej prania, ale więcej kroków** na każdą rzecz, więc trzeba się dzielić pracą.
- Wspólny widok: **dom (w przekroju) i ogród**, szopy przechodzą między pomieszczeniami.

## Widok
Jeden ekran 1920×1080, jedna wspólna siatka 10 × 4 pól:

```
           DOM (przekrój, widać wnętrze)                       |  OGRÓD
  kol:  0           1       |  2         3         4           |  5     6     7     8     9
 rząd 0 (kupka)      .       |  [szafka]  [pralka]   .        [okno]  .   [kołek][kołek][kołek][kołek]  <- drut
 rząd 1   .        (kupka)  drzwi .         .         .          |  .     .     .     .     .
 rząd 2   .          .       |  .         .         .         drzwi  .     .     .     .     .
 rząd 3 [kosz na gotowe] .   |  .       [stół]      .            |  .     .     .     .     .
        POKÓJ                  PRALNIA                            OGRÓD
```

- **Pokój** (lewo): brudne pranie leży **porozrzucane w kupkach po kilka sztuk** (podchodzisz do kupki i bierzesz po jednej rzeczy);
  od czasu do czasu może coś dojść (*do ustalenia później*, czy tak chcemy). Tu stoi też **kosz na gotowe pranie** –
  oddaje się do niego złożone rzeczy za punkty.
- **Pralnia** (środek): **pralka**, **szafka z proszkiem/płynem** obok niej i **stół do składania**.
- **Ogród** (prawo): drut z **4 miejscami** (dla dwóch graczy).
- Ściany z **drzwiami** (pola przejścia) między pokojem a pralnią i między pralnią a ogrodem.
- **Okno** między pralnią a ogrodem działa jak półka: jeden szop odkłada rzecz na parapet, drugi bierze ją z drugiej strony.
  To skrót dla zgranej drużyny (nie trzeba chodzić przez drzwi).
- Pady dotykowe obu graczy na ulicy na dole: lewy i prawy.

## Etapy prania
Pięć etapów (jak w prawdziwym praniu): **uprać – wywiesić – zebrać – złożyć – schować**.
W rywalizacji gracz robi tylko trzy (wywiesić, zebrać, oddać; pierze pomocnik), tu wszystkie pięć:
1. **Uprać**: wziąć brudną rzecz z kupki w pokoju i włożyć do pralki. Pralka mieści **3 rzeczy**; rusza sama,
   gdy jest pełna albo 3 s po ostatnim włożeniu. Po praniu (`WASH_TIME`) wyjmuje się mokre rzeczy po jednej.
2. **Wywiesić**: zanieść mokre do ogrodu (albo podać przez okno) i powiesić na drucie.
3. **Zebrać**: zdjąć suche z drutu.
4. **Złożyć**: położyć na stole – składa się samo w 1,5 s (animacja) – i wziąć złożone.
5. **Schować**: włożyć do kosza na gotowe pranie – punkty dla drużyny.

Dzięki temu naturalnie wychodzi podział: jeden szop pierze i składa w domu, drugi wiesza w ogrodzie.
Pralka na 3 rzeczy nagradza zgranie (pełny wsad = mniej czekania). **Okno** między pralnią a ogrodem: tak.

## Przeszkoda w domu: proszek
Pralka ma dozownik, który wystarcza na kilka prań: przy każdym dolaniu losuje się, na ile (3–7, w configu). Gdy się skończy, nad pralką miga ikona butelki
i pralka nie ruszy, dopóki ktoś nie weźmie **proszku/płynu z szafki obok** i nie wleje go do pralki (akcja przy pralce).
Butelka sama wraca do szafki.

## Skąd się biorą brudy (wszystkie trzy przyjęte)
Na start w pokoju leży kilka kupek. W trakcie gry pranie może dochodzić z widocznego źródła, tak jak okno jest widocznym skrótem:
1. **Zsyp na pranie** z piętra: rura w ścianie pokoju. Co jakiś czas słychać szuranie, zsyp się trzęsie
   i wypada z niego 2–3 brudne rzeczy na kupkę pod spodem. Prosty, przewidywalny rytm – podstawowe źródło.
2. **Dzieci wracają z zabawy**: szkolny autobus (już jest w grze) przywozi małe szopy, które wbiegają drzwiami frontowymi
   w ubłoconych ubraniach i zostawiają po drodze ślad z kilku rzeczy. Okazjonalne zdarzenie z zapowiedzią, jak przeszkody.
3. **Pranie z ogrodu**: rzeczy zrzucone na trawę (piłka, wiatr, ptak) i tak trzeba odnieść do pralki – to już samo dokłada pracy.

## Tempo i punkty
- Nowe brudne pranie rzadziej niż w rywalizacji (np. co 9 s zamiast co 4 s; w configu).
- Punkty dopiero w koszu na gotowe pranie: punkty ubrania × 2 (wspólny wynik pod zegarem, jak teraz).
- Ekran końcowy: wynik drużyny i **1–3 gwiazdki** (progi w configu, zależne od czasu gry), zamiast zwycięzcy.

## Przeszkody i ułatwienia
- Działają w ogrodzie tak jak teraz (deszcz, wiatr, ptak, piłka, kałuże; słońce, wiaterek).
- Znajomy pomaga w ogrodzie (wiesza i zdejmuje), do domu nie wchodzi.
- W domu: kończący się proszek (patrz wyżej).

## Kolejność prac
1. Model kooperacji (wspólna siatka, 2 graczy, stacje) i bot w symulacji balansu.
2. Rysunek domu w przekroju i ogrodu na jednym ekranie.
3. Widoki stacji (pralka z wsadem i dozownikiem, szafka z proszkiem, stół, kosz na gotowe, parapet), HUD, ekran końcowy z gwiazdkami.
4. Menu kooperacji (zawsze 2 graczy) i odblokowanie trybu.

## Ustalone
- Pralka na 3 rzeczy, okno do podawania, proszek z szafki jako przeszkoda w domu,
  pięć etapów: uprać, wywiesić, zebrać, złożyć, schować (do kosza na gotowe pranie).
- Proszek: każde dolanie losuje zapas na 3–7 prań.
- Brudy: kupki na start, zsyp z piętra, dzieci z autobusu, pranie zrzucone na trawę.
