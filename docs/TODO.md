# TODO / pomysły na później

- [ ] **Kooperacja – grywalna na gałęzi `coop`** (zostało: brudy od dzieci z autobusu, testy na ekranie, balans gwiazdek): 2 graczy, bez pomocnika, wspólny dom w przekroju i ogród,
  mniej prania, ale więcej kroków (uprać, wywiesić, zebrać, złożyć, schować), proszek do pralki z szafki. Projekt: `docs/COOP_DESIGN.md`.
- [ ] *(odległe, pod znakiem zapytania)* **Gra przez internet: host i dołączanie kodem.** GitHub Pages to tylko statyczne pliki, więc gra łączy się bezpośrednio
  między przeglądarkami (WebRTC). Do zestawienia połączenia potrzebny jest mały pośrednik (signaling) – np. darmowy serwer PeerJS
  albo darmowy plan Firebase/Supabase; kod gry (np. 5 liter) to ID hosta. Host liczy całą grę, gość wysyła tylko ruchy i akcje,
  a dostaje stan. W części sieci (ok. 10–20%) bezpośrednie połączenie się nie uda bez serwera przekaźnikowego (TURN).
- [ ] **Rekordy / tablica wyników** – autor musi jeszcze zdecydować, jak to ma działać.
- [ ] Opcjonalnie PWA (offline).

Odrzucone (gra ma zostać prosta):
- Obrona przed przeszkodami (przykrywanie prania, odganianie ptaka) – za dużo zasad.
- Więcej miejsc na drucie – 3 są w sam raz.
