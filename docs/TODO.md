# TODO / pomysły na później

- [ ] **Kooperacja**: uproszczona dla dzieci (`docs/COOP_DESIGN.md`); zostały testy na ekranie i progi gwiazdek.
- [ ] *(odległe, pod znakiem zapytania)* **Gra przez internet: host i dołączanie kodem.** GitHub Pages to tylko statyczne pliki, więc gra łączy się bezpośrednio
  między przeglądarkami (WebRTC). Do zestawienia połączenia potrzebny jest mały pośrednik (signaling) – np. darmowy serwer PeerJS
  albo darmowy plan Firebase/Supabase; kod gry (np. 5 liter) to ID hosta. Host liczy całą grę, gość wysyła tylko ruchy i akcje,
  a dostaje stan. W części sieci (ok. 10–20%) bezpośrednie połączenie się nie uda bez serwera przekaźnikowego (TURN).
- [ ] **Rekordy / tablica wyników** – autor musi jeszcze zdecydować, jak to ma działać.
- [ ] Opcjonalnie PWA (offline).

Odrzucone (gra ma zostać prosta):
- Osobna obrona przed każdą przeszkodą – za dużo zasad. Od 1.2.0 są dwie: daszek na korbę (deszcz, ptak, kałuże) i przeganianie dzieci z piłką sprzed furtki. Przed wiatrem nic nie chroni.
- Więcej miejsc na drucie – 3 są w sam raz.
