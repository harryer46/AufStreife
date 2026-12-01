# Police Simulator

**▶ Jetzt spielen: https://harryer46.github.io/AufStreife/**

Koop-Top-Down-Polizeispiel im Browser im **echten Stuttgarter Kessel** (OpenStreetMap, ca. 3,4 × 4 km, 1 Kachel ≈ 2 m): Dienstantritt auf einem der vier Innenstadt-Reviere, Schicht-Lobby, Waffenkammer, Funksprüche der Leitstelle, Streifenwagen mit Martinshorn, Verkehr und Passanten auf den echten Straßen, Nebeneinsätze.
Vorbilder: Ready or Not, SWAT, Door Kickers, Prison Architect (Optik).
Alles steckt in **einer Datei: `index.html`** – kein Server, keine Kosten. Multiplayer wie bei Pocket Peasants.

## Veröffentlichen (GitHub Pages)

1. Neues Repo anlegen, `AufStreife` (**Public**) – schon angelegt.
2. `index.html` und diese `README.md` hochladen → **Commit changes**.
3. **Settings → Pages** → *Deploy from a branch* → **main** / **(root)** → **Save**.
4. Nach 1–2 Minuten: `https://harryer46.github.io/AufStreife/`

Der TURN-Worker (`pp-turn…workers.dev`) erlaubt standardmäßig `https://harryer46.github.io` – er funktioniert also auch für dieses Repo.

## Zugang

- **Passwort:** fest, nur privat weitergeben (nicht ins Repo schreiben). Im Code liegt nur ein Hash. Es ist zugleich der Schlüssel für den P2P-Raum.
- Öffentlicher Raum: einfach den Link öffnen. **Privat:** `…/AufStreife/?room=meinetruppe` oder im Dienstplan „RAUM WECHSELN“.
- Bis zu **8 Spieler** pro Raum.

## Mehrspieler (gleiche Technik wie Pocket Peasants)

- WebRTC direkt zwischen den Spielern (Trystero über Nostr-Relays), TURN als Ausweich-Relay (Cloudflare-Worker + Metered).
- **Host = wer am längsten im Raum ist** (★, „Schichtleiter“). Er simuliert NPCs, Verkehr und Einsätze. Geht er, übernimmt automatisch der Nächste mit dem letzten Stand.
- Jeder Spieler steuert seinen Polizisten selbst; der Fahrer steuert den Streifenwagen.
- Jeder bekommt nur NPCs in seiner Nähe übertragen (Einsatz-NPCs immer). Gemessen: ca. **2–4 KB/s pro Mitspieler** beim Host, also grob 7–15 MB pro Stunde und Spieler, die über TURN laufen.
- Inaktive Spieler werden nach 10 Min. (in der Schicht 30 Min.) getrennt, um Datenvolumen zu sparen.

## Karte

- **Stuttgart-Kessel** aus OpenStreetMap: echte Straßen (mit Namen), 21.000 Gebäude mit generierten Räumen, Türen und Fenstern, Parks, Eckensee, Feuersee, Gleisfeld am Hauptbahnhof, Straßenbäume.
- **Dienststellen:** Polizeirevier 1 Theodor-Heuss-Straße · Revier 2 Wolframstraße · Revier 3 Gutenbergstraße · Revier Böheimstraße. Der Schichtleiter wählt im Dienstplan, auf welchem Revier die Schicht beginnt.
- Einsätze finden an echten Adressen statt (Banken, Kneipen, Tankstellen, Kioske, Wohnhäuser), meist 100–800 m vom Revier entfernt.
- Kartendaten: © OpenStreetMap-Mitwirkende, Lizenz ODbL (openstreetmap.org/copyright). Innenräume sind erfunden.

## Spielablauf

1. **Revier:** Wache (Spawn), **Waffenkammer** (Waffenregal) (Primärwaffe MP5/Mehrzweckgewehr, Weste, Blendgranaten, Taser), **Besprechung** mit Dienstplan (= Lobby).
2. **Dienstplan:** Einsätze (1–8), Schwierigkeit, Eigenbeschuss, Einsatzarten. „Bereit melden“; der Schichtleiter startet.
3. **Funkspruch** der Leitstelle (wird vorgelesen) → roter Pfeil/Marker → Hof → Streifenwagen (bis 4 Personen) → hinfahren.
4. **Einsatz:** Rufen (F), Türen öffnen/eintreten, Blendgranate, Taser. Wer sich ergibt, bekommt Handschellen (E halten). Geiseln befreien, Zivilisten sichern.
5. Nach dem letzten Einsatz zurück zur Wache → **Einsatzbericht** mit Punkten und Note.

**Einsatzarten:** Raubüberfall Tankstelle · Banküberfall mit Geiseln · Geiselnahme Wohnung · Schlägerei in der Kneipe · Ladendiebstahl (Täter flüchtet) · Häusliche Gewalt · Fahrzeugflucht (Wagen rammen/beschießen, dann Fußverfolgung).

**Nebeneinsätze** entstehen zufällig aus der Menge: Störer, Taschendiebe, Dealer (gelb auf der Karte).

**Wertung (wie Ready or Not):** Festnahme +100 · Neutralisiert +25 · Befreit/gesichert +50 · Unverhältnismäßige Gewalt −150 (Schüsse auf Ergebene/Unbewaffnete) · Unbeteiligte verletzt −200 · Verwundet −40. Verwundete Kollegen können versorgt werden (E halten), sonst nach 45 s zurück auf die Wache.

## Steuerung

PC: **WASD** laufen/fahren · **Maus** zielen · **Linksklick** schießen · **Shift** sprinten (Ausdauer) · **C** schleichen · **E** Aktion · **F** rufen · **Q** Tür eintreten · **G** / Rechtsklick Blendgranate · **R** nachladen · **1–3** Waffe · **H** Martinshorn · **Leertaste** Handbremse · **T** Funk-Chat · **M** Karte · **Tab** Punkte.
Handy (Querformat): linker Daumen laufen/lenken (ganz ausgelenkt = sprinten), rechter Daumen zielen (weit ziehen = schießen), Knöpfe für Aktion, Rufen/Martinshorn, Nachladen, Tür, Blendgranate, Waffenwechsel.

## Realismus

Maßstab 1 Kachel ≈ 2 m. Passanten gehen ca. 5 km/h, Jogger 10 km/h, Polizisten laufen 12 km/h und sprinten 23 km/h (Ausdauerbalken). Streifenwagen: 0–50 km/h in ca. 4 s, Bremsweg aus 50 km/h ca. 11 m, Haftgrenze mit Untersteuern, Handbremse zum Driften. Der Verkehr fährt ca. 45 km/h, bremst vor Kurven und Hindernissen vorausschauend und fährt bei Martinshorn rechts ran.

## Entwicklung

Karte neu erzeugen: `python3 osm/build_map.py` (aus `osm/kessel_osm.json`). Quellcode in `src/` (Module wie bei Pocket Peasants), bauen mit `python3 src/build.py` → `index.html` (+ `test/test.html` mit Mock-Netz für lokale Tests mit mehreren Tabs).
