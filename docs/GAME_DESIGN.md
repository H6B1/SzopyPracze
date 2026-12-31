# Szopy Pracze – dokument projektowy

Webowa gra w przeglądarce w stylu **Overcooked, ale o praniu**. 1–4 graczy na jednym ekranie
(jedno urządzenie, duży ekran dotykowy lub klawiatura). Bohaterowie: szopy pracze.
Krótkie rozgrywki (2/3/5 min) w dwóch trybach wybieranych na pierwszym ekranie:
- **Rywalizacja**: każdy szop zbiera punkty dla siebie, wygrywa najlepszy (kolory jak dotąd, pogodna muzyka).
- **Kooperacja** (`docs/COOP_DESIGN.md`): 2–4 graczy, wspólny dom i ogród, prosty cykl pralka → sznurek → kosz dla dzieci; punkty sumują się we wspólny wynik drużyny z 1–3 gwiazdkami; motyw bardziej niebieski.

Ekran wyboru trybu, a delikatniej także menu i sama gra mają światło i głębię (`src/effects/light.ts`): promienie słońca, świecące drobinki, mgiełkę między wzgórzami,
przyciemnione rogi, warstwy tła przesuwające się przeciwnie do myszki i błysk biegnący po logo i przycisku Start; karty wjeżdżają przy wejściu do menu.
W grze promienie są najsłabsze, żeby wszystko było dobrze widać, i gasną, gdy pada.
Przyciski i karty mają gradient i miękki cień (`src/ui/box.ts`), ilustracje malujemy na canvasie (`src/art/paint.ts`, `src/art/modeBackdrops.ts`).

Ekran wyboru trybu: dwie ilustracje rozdzielone ukośną linią, z dużymi rysunkowymi szopami (ok. połowa wysokości ekranu):
rywalizacja – spanikowane, spocone szopy biegną przez ogród z mokrym praniem, ubrania porozrzucane na trawie;
kooperacja – uśmiechnięte szopy w niebieskim pokoju składają razem ręcznik nad koszem. Tytuły białe z szarą obwódką.
Strony dzieli nieregularny łamaniec; ściśnięta strona się nie zmniejsza, tylko jest zasłonięta.
Żeby słabsze urządzenia nie zwalniały, animacje zależą od wyboru: dopóki nic nie jest wybrane, szopy w obu trybach tylko spokojnie oddychają
(bez promieni, pyłków, chmur, biegu i serduszek); wybrana strona animuje się w pełni, a druga zamienia się w nieruchomy,
czarno-biały i przyciemniony obraz.
Ubrania rysowane są w stylu ilustracji (`src/art/clothes.ts`) i gra używa tych samych rysunków.
Najechanie myszką (albo pierwsze dotknięcie) poszerza stronę do 85% ekranu i odsłania kartę z opisem leżącą pod drugą stroną;
kliknięcie (drugie dotknięcie) rozsuwa ją na cały ekran i przechodzi do menu wybranego trybu.
Logo: font Chewy (dołączony do buildu przez `@fontsource/chewy`), szary napis, ogonek litery „y” to pasiasty ogon szopa.

## Pory roku
Każda rozgrywka ma jedną porę roku, wspólną dla wszystkich i niezmienną do końca. Tło menu pokazuje wybraną porę
(kolory, płatki, liście albo śnieg) i płynnie przechodzi w następną; przy losowej zostaje zwykłe. W menu wybiera się konkretną porę
albo **losową** (domyślnie): po starcie, przed meczem, widać górę dużego koła (8 szerokich pól, każde to mały krajobraz pory roku), które kręci się
pod wskaźnikiem i łagodnie zatrzymuje na wylosowanej porze. Tło zasłania grę, żeby nie zdradzała wyniku, i przybiera kolor pory pod wskaźnikiem. Wylosowana pora zależy od seeda meczu; „Zagraj ponownie” losuje od nowa.

| Pora | Schnięcie | Częściej | Wygląd |
|---|---|---|---|
| Wiosna | normalne (1) | ptaki | świeża zieleń, kwitnące drzewa, płatki w powietrzu |
| Lato | szybkie (1,35) | deszcz, słońce | ciepła zieleń, niebieskie niebo |
| Jesień | wolne (0,75) | silny wiatr | pomarańczowe drzewa i wzgórza, spadające liście |
| Zima | bardzo wolne (0,55) | śnieg (zamiast deszczu) | śnieg na dachach, drzewach i płotach, śnieg na jezdni po śnieżycy, śnieżka zamiast piłki |

Ulica też pokazuje porę roku (`src/game/vehicles.ts`); mniej więcej co drugi pojazd jest sezonowy:

| Pora | Pojazdy | Autobus z dziećmi |
|---|---|---|
| Wiosna | szop na rowerze, auto z rowerem na dachu, pickup z kwiatami | szkolny |
| Lato | auto z deską surfingową, lodziarnia, kabriolet z kołem do pływania | miejski (nie ma szkoły) |
| Jesień | traktor z dyniami, pickup z jabłkami | szkolny |
| Zima | auta ze śniegiem na dachu, z choinką, z nartami; pług po śnieżycy | szkolny w śniegu i lampkach |

Pojazdy sezonowe (poza pługiem, patrz Utrudnienia) nie zmieniają zasad. Rower, traktor, lodziarnia i pług jadą wolniej, tylko pasem przy chodniku.
Nazwy w oknie przeszkód są krótkie i takie same przez cały rok (Opady, Auta chlapią, Dzieci…); komunikat mówi, że dzieci psocą, bez wspominania o piłce czy śnieżce.

W każdej porze mogą się zdarzyć wszystkie utrudnienia i ułatwienia włączone w menu; pora zmienia tylko ich częstość.
Wartości: `SEASON_RULES` w `src/config.ts`. Mała ikona pory roku jest pod zębatką.

## Założenia
- Platforma: przeglądarka, Full HD, duże ekrany dotykowe (działa też z klawiaturą i myszką).
- Docelowo hosting na GitHub Pages (statyczna strona, bez backendu).
- Styl: kolorowy, nierealistyczny, przyjazny. Inspiracje: bajka Bluey (płaskie, miękkie kształty, ciepłe kolory)
  oraz grafika „Steam Farming Fest” (linoryt/rycina: kreskowanie warstwami, stonowane zielenie,
  miętowe niebo z pasiastymi chmurami, koralowo-czerwone akcenty, ciemnozielone kontury). Kolory nie są sztywne.
- Nastrój: miły, spokojny; w tle spokojna muzyka. Efekty dźwiękowe obowiązkowe, w stylu cartoon / zabawne.
- Wszystkie assety tworzymy od zera (grafika i dźwięk generowane w kodzie, bez zewnętrznych plików na start).

## Pętla rozgrywki
1. Ktoś w domu wyrzuca przez okno brudne ubrania do kosza z brudnym praniem (losowe, ale ta sama sekwencja dla wszystkich graczy;
   lot trwa `TOSS_TIME`). Kosze mają plakietki: plamy błota = brudne, krople = czyste mokre; liczba rzeczy w kółku obok kosza.
2. Pomocnik (widoczna postać) automatycznie zabiera brudne z kosza, pierze w pralce
   (stały czas) i odstawia do kosza z czystym, mokrym praniem.
3. Gracz bierze mokre pranie z kosza i wiesza na drutach w swoim ogródku (**3 miejsca na start**).
4. Pranie schnie określony czas; po wyschnięciu gracz je zdejmuje i oddaje do skrzynki za punkty.
   Gdy gracz niesie mokre pranie, a na drucie nie ma wolnego miejsca, akcja przy suchym lub brudnym ubraniu je zamienia
   (mokre wisi, tamto gracz bierze) – dzięki temu nie da się utknąć z pełnym drutem.

Rozmieszczenie (komórki w `src/config.ts`): kosz z brudnym praniem na lewo od drzwi (rząd 0),
kosz z czystym, mokrym praniem na prawo od drzwi (rząd 0), metalowy drut na metalowych słupkach (oba wewnątrz ogrodu) w rzędzie `WIRE_ROW`,
skrzynka na suche pranie w przednim prawym rogu ogrodu (`DRY_CRATE_CELL`). Na kosze i skrzynkę nie da się wejść:
gracz podchodzi do nich i używa ich z sąsiedniego pola (stykającego się bokiem). Drut i rzeczy na trawie – akcja na polu, na którym stoi gracz.
Na start w koszu z czystym praniem czekają już `START_WET_ITEMS` mokre rzeczy, więc od razu jest co wieszać. Szop zaczyna na otwartym polu (`PLAYER_START_CELL`).

## Podpowiedzi (wspólne dla obu trybów)
Jedna reguła w `src/game/tasks.ts`: kosze, skrzynka i pralka – z pola obok; drut, sterty i rzeczy na trawie – z ich własnego pola.
Z niej wynika wszystko, co widzi gracz (zawsze zgodne ze sobą):
- strzałki w kolorze gracza nad każdym miejscem, którego można teraz użyć (trzy wolne miejsca na drucie = trzy strzałki; `src/game/Guide.ts`). Na ziemi kolorowe jest tylko pole, na którym stoi szop;
- gdy szop stoi dobrze, przycisk dotykowy pulsuje;
- baner u góry (`src/ui/EventBanner.ts`): nazwa każdego zdarzenia z ikoną.

Samouczek to slajdy (`src/scenes/TutorialScene.ts`), w samym meczu nie ma instrukcji słowami: co robimy (obrazki), strzałka i sterowanie, przeszkody, ułatwienia (tylko te włączone w danym trybie).
Przewija się je przyciskami, strzałkami na klawiaturze albo palcem. Otwierają się same przed pierwszym meczem w każdym trybie, a na końcu jest „Graj!”; przeczytanie albo pominięcie zapamiętuje przeglądarka (`session.tutorialSeen`).
Z ustawień można je obejrzeć w każdej chwili, wtedy na końcu jest „Zamknij”.

## Sterowanie (styl Overcooked)
- **Jeden przycisk akcji** kontekstowy: wziąć / powiesić / zdjąć / podnieść z ziemi.
- **Cofanie tym samym przyciskiem:** gdy nie ma tu nic dalej do zrobienia, rzecz wraca tam, skąd ją wzięto (kosz, pralka, drut), albo ląduje na wolnym polu.
  Cofnięcie oddaje punkt za wzięcie lub powieszenie, a mokre pranie zdjęte za wcześnie schnie potem dalej od tego samego miejsca.
- Stałe punkty za każdą interakcję (konfigurowalne, oprócz punktów za ubranie).
- **Ruch po polach (siatka, jak w szachach)**, nie analogowo: jeden krok = jedno pole (góra/dół/lewo/prawo).
- Każdy gracz ma własne sterowanie: klawiatura (własny zestaw klawiszy) lub własna strefa dotykowa z przyciskami kierunków i przyciskiem akcji.
- Ekran startowy: wybór liczby graczy (1–4, w kooperacji 2–4), sterowania per gracz (klawiatura / dotyk), szopa.

## Ubrania (wstępnie)
| Ubranie   | Punkty | Czas schnięcia |
|-----------|--------|----------------|
| Skarpetki | 5      | 5 s            |
| Koszulka  | 10     | 7 s            |
| Spodnie   | 15     | 10 s           |

Kolejność ubrań generowana z jednego ziarna (seed) – każdy gracz dostaje ten sam ciąg.

## Czas i tempo (wybór przy starcie)
- **Długość rozgrywki:** 2 / 3 / 5 minut.
- **Trudność** (strzałki w menu): Łatwy / Normalny / Trudny / Ekspert. Pod spodem to tempo, mnożnik, przez który **dzielimy czasy akcji**
  (pranie, schnięcie, odstępy zdarzeń): 0.75, 1, 2.5, 5 (`TEMPO_OPTIONS`).
  (Wartości są konfigurowalne; niższe tempo = wolniejsza gra dla młodszych graczy.)

## Dźwięk
Wszystko syntetyzowane w kodzie (Web Audio, `src/audio/`), bez plików. Muzyka to własne melodie gry w stylu muzyki klasycznej
(nuty i tempo w `src/audio/scores.ts`), grane miękko i płynnie (smyczki, flet, wiolonczela, pogłos sali; bez perkusji i bez szarpanych dźwięków, `src/audio/Music.ts`):
- **menu i wybór trybu** – delikatny deszczyk: pojedyncze, długo wybrzmiewające dźwięki ze słyszalną ciszą pomiędzy, bez podkładu (`LIGHT_RAIN`);
- **rywalizacja** – zima, śnieg i silny wiatr: szybko, w molu, smyczki wirują i przybierają jak podmuchy, a melodia nad nimi zostaje spokojna (`SNOWSTORM`, `SLEIGH_RACE`);
- **kooperacja** – lato, wszyscy są radośni: jasno, w durze, pogodnie (`SUMMER_DAY`, `PICNIC_WALTZ`).
Utwory grają po kolei w kółko; przy zmianie części gry muzyka płynnie przechodzi w następną. Efekty cartoon: kroki, wzięcie, klamerka przy wieszaniu,
„ta-da” przy oddaniu, klakson i chlapnięcie, ćwierkanie, „boing” piłki, grzmot przed deszczem, ciepły akord przy słońcu, szum deszczu i wiatru,
tykanie w ostatnich 10 s, fanfara na koniec. Muzykę i efekty włącza się osobno w ustawieniach (zębatka). Głośności w `src/config.ts`.

## Utrudnienia
Każde ma **zapowiedź** (`OBSTACLE_WARNING_TIME`), żeby można było się przygotować.

**Daszek nad drutem (obrona):** akcja przy korbie na prawym słupku (`COVER_CELL`, `COOP_COVER_CELL`) rozwija pasiasty daszek, następna go zwija; w każdej chwili.
Chroni przed deszczem, ptakiem i ochlapaniem (wiatr i piłka i tak dosięgną prania), ale zasłania słońce: pranie schnie pod nim wolniej (`COVER_DRY_RATE`).
Działa też z praniem w łapach. Gdy coś wisi i nadchodzi zagrożenie, zostaje jedna, koralowa strzałka do korby; po zagrożeniu zwykła strzałka przypomina, żeby zwinąć daszek (w kooperacji bliższemu szopowi).
1. **Kałuże po deszczu** – po ulicy cały czas jeżdżą auta (w obu pasach) i zwykle nic nie robią. Po deszczu przez chwilę leżą kałuże;
   auto jadące pasem przy chodniku ochlapuje wtedy pranie → brudne, trzeba prać od nowa. Zapowiedź: widoczne kałuże, klakson.
   **Zimą zamiast kałuż jest pług:** śnieżyca zasypuje jezdnię, a zwykłe auta jadą po śniegu bez szkody. `PLOUGH_DELAY` s po śnieżycy zawsze
   przyjeżdża pług z migającym kogutem (gdy stoi autobus, czeka, aż odjedzie), odgarnia śnieg z pasa przy chodniku wielką falą na bok (`src/effects/snowTextures.ts`): wzdłuż chodnika zostaje zaspa, a bryły lecą za płoty; pranie bez daszka jest znów mokre
   (nie brudne). Zapowiedź: komunikat i strzałka do korby. Włącza się go razem z kałużami („Auta chlapią”).
2. **Dzieci z piłką** – podjeżdża szkolny autobus, wyskakują z niego małe szopy, bawią się na chodniku i kopią piłkę przez płot;
   **Obrona:** akcja przy furtce ją otwiera (zamknięta nie przepuszcza), a szop stojący na chodniku przed furtką przegania dzieci, zanim kopną (`src/game/Gate.ts`).
   Furtka zamyka się sama, gdy nikt przy niej nie stoi. W rywalizacji każdy pilnuje swojego ogródka, w kooperacji wystarczy jeden szop. Bez obrony
   piłka zrzuca pranie na ziemię → podnieść i powiesić ponownie (pranie czyste, schnięcie od nowa). Zapowiedź: autobus, komunikat.
3. **Ptak** – leci nad drutami i zrzuca kupę, która widocznie spada na pranie → brudne. Zapowiedź: ćwierkanie.
4. **Deszcz** – chmury, pranie znów mokre, schnięcie od nowa. Zapowiedź: ciemniejące chmury, grzmot.
5. **Wiatr** (losowo utrudnienie albo ułatwienie): animowane liście i smugi wiatru lecące z lewej do prawej.
   Słaby wiatr przyspiesza schnięcie (`WIND_LIGHT_DRY_SPEEDUP`), silny zrzuca pranie z drutu
   (`WIND_STRONG_DROP_CHANCE`). Zapowiedź: komunikat na ekranie.

## DLC
Dodatki zmieniające całą grę, w obu trybach, **domyślnie wyłączone poza „Reakcją łańcuchową”** (`DLC_IDS` i `DLC_ON` w configu, `session.dlc`). Przycisk „DLC” obok zębatki,
na ekranie wyboru trybu i w menu ustawiania graczy, otwiera okienko z przełącznikami (`DlcScene`); na przycisku widać, ile jest włączonych.

### Kraków
Na dworze wisi ciemny, gęsty smog (`src/effects/SmogFx.ts`, `SMOG_*` w configu). Wyprane ubrania są czarne i brudne, gdy tylko znajdą się na dworze
(`src/game/climate.ts`): w rywalizacji od razu po praniu, bo pomocnik wynosi je do ogrodu; w kooperacji dopiero po wyjściu z domu (w domu smogu nie ma).
Celowo nie da się więc oddać czystego prania.

### Sezon zimowy
Arktyczny mróz i śnieg: włączony dodatek wymusza porę roku „zima” (bez losowania koła) i dokłada gęsty śnieg (`src/effects/SnowFx.ts`). Wyprane ubrania na dworze zamarzają (`iced`): można je powiesić na sznurku,
ale nigdy nie wyschną, więc nigdy nie trafią do skrzynki ani kosza z gwiazdką. Pranie w domu (pralka) rozmraża.
- **Rywalizacja**: szopy (i pomocnik) cały czas noszą zimowe kurtki.
- **Kooperacja**: oba szopy zaczynają w domu. Przed wyjściem trzeba wziąć kurtkę z wieszaka przy drzwiach (akcja z sąsiedniego pola, `COOP_RACK_CELL`);
  po powrocie do domu kurtka sama wraca na wieszak. Bez kurtki szop po `COOP_FREEZE_TIME` s zamienia się w lód: nie chodzi i nic nie robi.
  Kolega łapie go akcją z sąsiedniego pola i ciągnie za sobą; w domu lód po `COOP_THAW_TIME` s puszcza. Gdy zamarzną oba,
  po `COOP_ALL_FROZEN_TIME` s budzą się w domu, żeby gra się nie zablokowała.

### Gołębia mafia
Co jakiś czas (`PIGEON_*` w configu) szef z dwoma gołębiami staje na trawniku i chce chleba (`src/game/pigeons.ts`, `src/effects/PigeonFx.ts`).
Chleb jest w domu, więc zapłata kosztuje czas, nie punkty: w rywalizacji akcja (albo krok w górę) przy drzwiach, szop znika w domu na `BREAD_TIME` s;
w kooperacji akcja przy stoliku z chlebem obok pralki (`COOP_BREAD_CELL`). Potem akcja na polu szefa i gołębie odlatują do następnej wizyty. Pranie można mieć przy tym w łapach.
W niczym nie pomagają, tylko żądają. Bez zapłaty po `PIGEON_PATIENCE` s brudzą wszystko na drucie (także pod daszkiem) i w koszu z czystym praniem;
w kooperacji, gdzie takiego kosza w ogrodzie nie ma, także miski niesione przez szopy na dworze.

### Impreza w pianie
Co jakiś czas (`FOAM_*` w configu) z domu (w kooperacji: z pralki) wylewa się piana i pole po polu zalewa wszystko (`src/game/foam.ts`, `src/effects/FoamFx.ts`).
Szopom widać tylko uszy i to, co niosą. Piana jest śliska: krok w nią przesuwa o jedno pole dalej, ale szop wydeptuje ścieżkę, na której przez chwilę się nie ślizga,
więc da się dojść wszędzie. Na pocieszenie spłukuje brudne pranie na drucie i trawie (znów jest czyste i mokre).

### Klęski żywiołowe
Celowo niezbalansowane: mają śmieszyć i wszystko psuć.
Osobny harmonogram (`src/game/disasters.ts`, efekty w `src/effects/DisasterFx.ts`, wartości `DISASTER_*` w configu), niezależny od przeszkód i tempa; daszek nie pomaga. Każda klęska zdarza się raz, zanim któraś się powtórzy.
1. **Stado ptaków** – najpierw bardzo głośny skrzek orła, potem wszystko jest brudne.
2. **Tornado** – porywa całe pranie: z drutu, trawy, koszy i łap (zostaje to, co w pralce).
3. **Zlot diesli** – czarny dym, całe pranie czarne; trzeba wyprać.
4. **Szarańcza** – zjada pranie z drutu i trawy, a szopy na dworze gryzie (`LOCUST_BITE_POINTS`). Trzeba schować się w domu: w rywalizacji akcja albo krok w górę przy drzwiach (krok w dół: wyjście), w kooperacji wystarczy wejść do domu.
5. **Burza piaskowa** – prawie nic nie widać, wiatr spycha szopy, pranie się brudzi.
6. **Powódź** – woda zabiera pranie z koszy i ziemi, moczy to na drucie i znosi szopy. Pływają kaczuszki.
7. **Pijany sąsiad** – zatacza się po ogrodzie, zrzuca pranie z drutu, wywraca kosze i popycha szopy.

### Reakcja łańcuchowa
Domyślnie włączona. Ciąg zdarzeń na trawniku (w kooperacji: w ogrodzie), w którym każdy etap zmienia pola i tym wywołuje następny.
Logika w `src/game/chain/`, rysunki w `src/effects/ChainFx.ts` i `chainTextures.ts`, wartości `CHAIN` w configu.
Zdarza się najwyżej raz w meczu, z szansą 85% (`CHAIN.chance`), o losowej porze na początku meczu, żeby całość się zmieściła.
Przed każdym etapem jest zapowiedź z dźwiękiem; każdy ma limit czasu. Na ten czas inne przeszkody i klęski nie zaczynają się.

1. **Psy** – rozkopują trawnik; dziury spowalniają.
2. **Goryl** – rzuca nawozem; trafienie ogłusza, na nawozie jest ślisko.
3. **Ogrodnik** – sieje w rzędach i przegania tych, którzy depczą zasiewy.
4. **Ulewa** – ciemne niebo, kałuże, ślisko.
5. **Turbo trawa** – wyrasta ponad szopy, mocno spowalnia i zasłania.
6. **Krowy** – zjadają trawę pole po polu; na polu z krową nie da się stanąć, ale nigdy nie odcinają przejścia.
7. **UFO** – porywa krowę i po dwusekundowym ostrzeżeniu strzela w dom. **Dom znika, zostaje wielki krater.** Do końca meczu nie przychodzi
   nowe pranie i nie da się prać; to, co zostało na dworze, można jeszcze wysuszyć i oddać. W kooperacji kosz na suche pranie ląduje w rogu ogrodu.
   Szarańcza już nie przylatuje (nie ma się gdzie schować), gołębie i piana też nie.

Przycisk z łańcuchem w meczu otwiera okno testowe, które uruchamia całość od wybranego etapu (`ChainTestScene`).
Symulacja sprawdzająca obietnice: `npm run sim:chain`.

## Ułatwienia
Losowane razem z przeszkodami (jedno zdarzenie naraz, z komunikatem), każde można wyłączyć w menu.
1. **Lekki wiaterek** – przyspiesza schnięcie (patrz wiatr wyżej).
2. **Słońce** – zwykle czeka za lewym górnym rogiem ekranu, skąd lecą delikatne promienie.
   Słońce narysowane jak chmury (poziome kreski ryciny, falowane promienie z krótkich kresek, fala biegnie wzdłuż promieni). Czasem wielkie słońce wysuwa się z rogu (widać tylko jego kawałek, mniej niż ćwierć), promienie robią się wyraźniejsze, na całą scenę pada ciepłe światło, a mokre pranie na drucie
   (także powieszone w tym czasie) schnie w mig (`SUN_DRY_TIME`), z unoszącą się parą. Trwa `SUN_DURATION` s.
3. **Wizyta znajomego** – wpada inne zwierzę (lis, królik, miś, kot albo jeż; `src/game/animals.ts`), każdy gracz dostaje innego;
   komunikat tylko „Wpada kumpel z pomocą!” (bez imienia). Znajomy wita się przy furtce
   (dymek z kropkami) i wykonuje za gracza 1–3 zadania (`FRIEND_JOBS_MIN`–`MAX`): zdejmuje suche pranie i oddaje do skrzynki,
   odnosi brudne do kosza, podnosi pranie z trawy albo bierze mokre z kosza i wiesza. Punkty dostaje gracz.
   Każde zadanie sprawdza ponownie na miejscu (gracz mógł być szybszy). Gdy nie ma nic do roboty, chwilę gada i wraca do domu.
4. **Tęcza** – tylko wiosną (`rainbow` w `SEASON_RULES`), zawsze gdy skończy się deszcz: przez `RAINBOW_DURATION` s suche pranie oddane do gwiazdki
   daje `RAINBOW_MULTIPLIER` razy więcej punktów, a chmury na ten czas się rozpływają (także to odniesione przez znajomego). Opłaca się więc przykryć suche pranie daszkiem przed deszczem.

Jak działają w grze (etap 7):
- Ruch uliczny (`game/Traffic.ts`, seedowany): auto co `TRAFFIC_INTERVAL_MIN`–`MAX` s w każdym pasie. Kałuże leżą w czasie deszczu
  i `PUDDLE_TIME` s po nim; auto z pasa przy chodniku przejeżdżające przez kałużę przed ogrodem brudzi każde wiszące ubranie
  z szansą `CAR_SPLASH_CHANCE`. Gdy stoi szkolny autobus, nowe auta nie wjeżdżają.
- Szkolny autobus (`effects/SchoolBus.ts`): staje między padami, trójka małych szopów skacze na chodnik, przed każdym trafianym
  ogrodem jedno kopie piłkę (`BUS_ARRIVE_TIME`, `KIDS_PLAY_TIME`), potem wracają i autobus odjeżdża.
- Ptak: nad każdym domem zrzuca kupę w jedno losowe miejsce na drucie (przy wspólnych przeszkodach to samo miejsce u wszystkich).
  Jeśli coś tam wisi, brudzi się dopiero, gdy kupa doleci (zdjęte w porę jest bezpieczne); puste miejsce = kupa ląduje na trawie. Brudne zdejmuje się z drutu i odnosi do kosza z brudnym praniem (pomocnik pierze je ponownie).
- Piłka: strąca jedno ubranie na trawę przed drutem; trzeba je podnieść i powiesić (schnie od nowa). Silny wiatr zdmuchuje ubrania w prawo.
- Deszcz: niebo ciemnieje, wszystko na drucie znów mokre, a w czasie deszczu (`RAIN_DURATION`) nic nie schnie (szary pasek).
- Jedna przeszkoda naraz; pierwsza po `FIRST_OBSTACLE_DELAY`. Gdy `SAME_OBSTACLES_FOR_ALL=false`, każda przeszkoda trafia w jedno losowe podwórko.

Wybór przeszkód (menu, przycisk „Przeszkody”, okienko `ObstaclesScene`): przełącznik Wł./Wył. dla każdej przeszkody
(deszcz, kałuże po deszczu, ptak, piłka ze szkolnym autobusem, silny wiatr) i ułatwienia (lekki wiaterek, słońce, wizyta znajomego). Zapisywane w sesji
(`session.obstacles`); harmonogram losuje tylko z włączonych, a gdy wszystko wyłączone – nic się nie dzieje.

Reguły losowania:
- Odstęp między zdarzeniami losowy, domyślnie **10–25 s** (dzielony przez tempo), konfigurowalny.
- Zdarzenia losowe; przed częścią z nich chroni daszek (wyżej).
- Flaga w configu: czy wszyscy gracze dostają **te same przeszkody** (ta sama sekwencja, ten sam czas) czy każdy własne losowe.

## Ekran i kamera
Gra wypełnia całe okno przy każdym kształcie ekranu (`src/core/view.ts`; widoczny obszar świata to `VIEW` – nic nie może zakładać szerokości 1920).
W meczu są dwie kamery: kamera świata przybliża posesje tak, żeby wypełniły ekran (`src/scene/gameLayout.ts`), a kamera UI pokazuje HUD i sterowanie.
Na małych ekranach HUD i przyciski rosną (`uiScale`), z uwzględnieniem wycięcia w telefonie. Telefon trzymany pionowo prosi o obrócenie i zatrzymuje mecz.
Na urządzeniach tylko dotykowych domyślne jest sterowanie dotykiem i jeden gracz.

## Scena
Rzut ukośny (oś głębi biegnie w górę i w prawo), światło z lewej góry, cieniowanie w trzech tonach.
Posesje (`yard`) stoją obok siebie, przylegają do siebie i dzielą jeden płot między sąsiadami; po jednej na gracza. Każda: dom z dachem dwuspadowym (szczyt od ulicy),
mała okno, drzwi (stamtąd wychodzi pomocnik), ogród (`garden`) jako ukośna siatka pól
(domyślnie 5 kolumn × 4 rzędy, `GARDEN_COLS`/`GARDEN_ROWS` w configu), otoczony płotem (`fence`) z furtką (`gate`).
Ścieżka prowadzi od drzwi do furtki. Pola oznaczone są delikatnymi, przerywanymi liniami i kępkami trawy.
Drut do suszenia biegnie w wybranym rzędzie (`WIRE_ROW`), kołeczki w polach (`LINE_SLOTS`).
Za domem jest wąski pas ogrodu i niewidoczny płot tylny. Dom mieści się w ogrodzeniu.
Płot jest lekki, słupkowo-deskowy (jak płot gospodarski). Dalej chodnik, szersza ulica z pasami w perspektywie
i wąski pasek u dołu ekranu.

Wygląd posesji (kolor dachu i ścian, drzewo, kwiaty, krzaki, skrzynka na listy itd.) zależy od wybranego
szopa (`src/scene/yardStyle.ts`), ale nie jest obowiązkowo z nim powiązany.

## Postacie
10 różnych szopów do wyboru na początku, rysowanych w kodzie z części (`src/game/raccoons.ts`):
kolor futra, strój (koszulka, paski, bluza z kapturem, sukienka w groszki, ogrodniczki), nakrycie głowy
(czapka z daszkiem, czapka z pomponem, kokarda, kwiatek, słomkowy kapelusz, korona, opaska) i dodatek
(okulary, szalik, muszka, piegi). Każdy ma imię (słowniki i18n) i kolor (`RACCOON_COLORS`) używany w HUD, podświetleniach i padzie.
Pomocnik to szary szop w białym fartuchu.

## Konfiguracja
Dedykowany plik ze zmiennymi (np. `src/config.ts`): liczba miejsc na drutach, czas pralki, punkty
za ubrania i interakcje, odstępy utrudnień, flaga wspólnych przeszkód, domyślne tempo i czas gry.
Użytkownik zmienia i testuje na bieżąco.

## Lokalizacja
Dedykowany folder ze słownikami (`src/i18n/`): domyślnie polski (`pl`), także angielski (`en`).

## Założenia do potwierdzenia
Potwierdzone:
- Ruch po polach siatki + jeden przycisk akcji.
- Dotyk: każdy gracz ma strefę na ekranie z własnymi przyciskami (duże, multi-touch).
- Klawiatura: P1 WASD+Spacja, P2 strzałki+Enter, P3 IJKL+H, P4 numeryczna 8456+0 (domyślnie). Każdy klawisz można zmienić (`MenuScene`, `KeysScene`): w menu klika się klawisz gracza i naciska nowy, a w trakcie meczu robi się to przez ustawienia; zajęty klawisz zamienia się miejscami ze starym. Zarezerwowane: Esc, Ctrl, Alt, Meta, F1–F12 (skróty przeglądarki).
- Dotyk: jeden gracz ma krzyżak w lewym dolnym rogu, a akcję w prawym (pod kciukami); przy większej liczbie graczy każdy ma swoją część dolnej krawędzi. Krzyżak po lewej (strzałki góra/dół przechylone jak oś głębi ogrodu),
  duży przycisk akcji z klamerką po prawej, obwódka w kolorze szopa. Cały krzyżak to jedna strefa dotyku: liczy się najbliższa strzałka
  (z małą martwą strefą w środku), przycisk akcji ma dodatkowy margines dotyku (`TOUCH_ACTION_SLOP`). Przytrzymanie = kolejne kroki,
  przesunięcie palca zmienia kierunek.
  Gracze z klawiaturą mają w tym miejscu podpowiedź klawiszy.

## Testowanie (tylko w trybie deweloperskim)
Na serwerze deweloperskim (`npm run dev`) w konsoli przeglądarki jest `window.szopy` (`src/dev/devApi.ts`); do buildu produkcyjnego nie trafia.
`szopy.help()` wypisuje komendy: `start('Game')` (mecz od razu), `event('sun' | 'friend' | 'rain' | ..., { animal, jobs })`,
`hang(gracz, miejsce, 'shirt', 'dry')`, `basket(gracz, 2)`, `speed(4)`, `time(30)`, `chain('ufo')`, `state()`.

Okno przeszkód ma przewijaną listę (palec albo kółko myszy).

## Przyszłość (patrz `docs/TODO.md`)
Pełna kooperacja (`docs/COOP_DESIGN.md`), gra przez internet (host i kod), tablica wyników.
