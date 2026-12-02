# Police Simulator (Auf Streife)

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

- **Stuttgart-Kessel** aus OpenStreetMap, komplett als **Vektorwelt** (ab v0.3.0): Gebäude als Polygone mit generierten Räumen, Türen (1,2 m) und Fenstern, Straßen in echter Breite, Parks, Eckensee, Feuersee, Gleisfeld, Straßenbäume. Prozedurale Details: Schatten, Dächer, Bodenbeläge, Bordsteine, Gullydeckel, Laternen, Bänke, Mülleimer.
- **Dienststellen:** Polizeirevier 1 Theodor-Heuss-Straße · Revier 2 Wolframstraße · Revier 3 Gutenbergstraße · Revier Böheimstraße. Der Schichtleiter wählt im Dienstplan, auf welchem Revier die Schicht beginnt.
- Einsätze finden an echten Adressen statt (Banken, Kneipen, Tankstellen, Kioske, Wohnhäuser), meist 100–800 m vom Revier entfernt.
- Kartendaten: © OpenStreetMap-Mitwirkende, Lizenz ODbL (openstreetmap.org/copyright). Innenräume sind erfunden.

## Leitstelle, Verkehr, Einsatzkräfte (ab v0.3.0)

- **Leitstelle [L] / 📟:** Liste aller offenen Einsätze mit Priorität (P1–P3), Status und eingesetzten Kräften. Spieler können Einsätze **übernehmen** (roter Pfeil führt hin) und **SEK, Hubschrauber, RTW oder Verstärkung anfordern**.
- Einsätze entstehen automatisch: Schüsse, Verletzte, Verkehrsunfälle (auch durch Spieler), Gebäudebrände, verletzte Kollegen, Körperverletzung (auch durch Polizei), Nebeneinsätze und die Schicht-Einsätze.
- **NPC-Einsatzkräfte** fahren mit Sonderrechten über das echte Straßennetz: Streifen (sichern, rufen, nehmen fest, schießen bei Bedarf), Rettungswagen (versorgen Verletzte, auch verwundete Spieler), Feuerwehr (löscht Brände), SEK (bei mehreren bewaffneten Tätern) und Polizeihubschrauber (verfolgt Flüchtige, macht Täter in seinem Lichtkegel sichtbar).
- **Ampeln** an Hauptkreuzungen (Autos halten bei Rot/Gelb, Fußgänger queren bei Grün) und **Zebrastreifen** (Autos halten für Fußgänger). Verkehr fährt bei Martinshorn rechts ran.

## Ausrüstung & Gespräche (ab v0.3.0)

Zahlentasten: **1** Sprechen · **2** Fäuste · **3** Schlagstock · **4** Handschellen · **5** Taser · **6** Pistole · **7** Langwaffe.
Mit „Sprechen“ (oder E) kann jede Person angesprochen werden: begrüßen, Ausweis verlangen (mit Abfrage, manche sind zur Festnahme ausgeschrieben oder flüchten), nach Beobachtungen fragen (Hinweise zum Einsatzort), weiterschicken, stehen bleiben lassen, mitnehmen (folgen), auf den Boden. Störer/Verdächtige: beruhigen, befragen, Platzverweis, Festnahme ankündigen, Gefesselte abführen.

## SEK & Hubschrauber (ab v0.4.0)
- **SEK Stuttgart** ist eine eigene Dienststelle (Dienstplan → *Meine Dienststelle*). Dort gibt es eine eigene Waffenkammer (G36, G28, Plattenträger, SEK-Helm, bis zu 5 Blendgranaten), SEK-Fahrzeuge und den Landeplatz des Hubschraubers. SEK-Kräfte öffnen jede Tür mit **Q** sofort.
- **SEK-Lagen** (Schichtleiter wählt 0–3 pro Schicht): Amoklauf, bewaffneter Täter verbarrikadiert, Geiselnahme, Hochrisiko-Festnahme. Streifen sperren ab und evakuieren, das SEK führt den Zugriff. Ohne SEK-Spieler rückt ein NPC-SEK an. Beim Amoklauf greifen alle sofort ein.
- **Hubschrauber „Edelweiß 1“**: am Landeplatz mit **E** einsteigen, auf der Karte (**M**) den Absetzpunkt anklicken. Er landet dort oder seilt die Kräfte ab, wenn kein Platz ist. Mit **J** (oder in der Leitstelle) holt er dich überall ab.
- **Sichtkegel** wie bei Door Kickers: Du siehst nur nach vorn (ca. 110°) und einen kleinen Bereich rundum. Was deine Kollegen sehen, siehst du auch.

## Spielablauf

1. **Revier:** Wache (Spawn), **Waffenkammer** (Waffenregal) (Primärwaffe MP5/Mehrzweckgewehr, Weste, Blendgranaten, Taser), **Besprechung** mit Dienstplan (= Lobby).
2. **Dienstplan:** Einsätze (1–8), Schwierigkeit, Eigenbeschuss, Einsatzarten. „Bereit melden“; der Schichtleiter startet.
3. **Funkspruch** der Leitstelle (wird vorgelesen) → roter Pfeil/Marker → Hof → Streifenwagen (bis 4 Personen) → hinfahren.
4. **Einsatz:** Rufen (F), Türen öffnen/eintreten, Blendgranate, Taser. Wer sich ergibt, bekommt Handschellen (E halten). Geiseln befreien, Zivilisten sichern.
5. Nach dem letzten Einsatz zurück zur Wache → **Einsatzbericht** mit Punkten und Note.

**Einsatzarten:** Raubüberfall Tankstelle · Banküberfall mit Geiseln · Geiselnahme Wohnung · Schlägerei in der Kneipe · Ladendiebstahl (Täter flüchtet) · Häusliche Gewalt · Fahrzeugflucht (Wagen rammen/beschießen, dann Fußverfolgung).

**Nebeneinsätze** entstehen zufällig aus der Menge: Störer, Taschendiebe, Dealer (gelb auf der Karte).

**Wertung (wie Ready or Not):**  Festnahme +100 · Neutralisiert +25 · Befreit/gesichert +50 · Unverhältnismäßige Gewalt −150 (Schüsse auf Ergebene/Unbewaffnete) · Unbeteiligte verletzt −200 · Verwundet −40. Verwundete Kollegen können versorgt werden (E halten), sonst nach 45 s zurück auf die Wache.

## Steuerung

PC: **WASD** laufen/fahren · **Maus** zielen · **Linksklick** Waffe/Werkzeug benutzen · **Mausrad / + −** Zoom · **L** Leitstelle · **Shift** sprinten (Ausdauer; mit Fäusten + Klick = Hechtsprung/Tackle) · **C** schleichen · **E** Aktion · **F** rufen · **Q** Tür eintreten · **G** / Rechtsklick Blendgranate · **R** nachladen · **1–3** Waffe · **H** Martinshorn · **Leertaste** Handbremse · **T** Funk-Chat · **M** Stadtkarte (Ziehen, Mausrad/Zwei-Finger-Zoom, Adresssuche, Klick = Navi-Ziel) · **Tab** Punkte. Grafikqualität unter ⚙ (Auto/Hoch/Mittel/Niedrig).
Handy (Querformat): linker Daumen laufen/lenken (ganz ausgelenkt = sprinten), rechter Daumen zielen (weit ziehen = schießen), Knöpfe für Aktion, Rufen/Martinshorn, Nachladen, Tür, Blendgranate, Waffenwechsel.

## Realismus

Maßstab 1 Kachel ≈ 2 m. Passanten gehen ca. 5 km/h, Jogger 10 km/h, Polizisten laufen 12 km/h und sprinten 23 km/h (Ausdauerbalken). Streifenwagen: 0–50 km/h in ca. 4 s, Bremsweg aus 50 km/h ca. 11 m, Haftgrenze mit Untersteuern, Handbremse zum Driften. Der Verkehr fährt ca. 45 km/h, bremst vor Kurven und Hindernissen vorausschauend und fährt bei Martinshorn rechts ran.

## Entwicklung

Karte neu erzeugen: `python3 osm/build_vec.py` (aus `osm/kessel_osm.json`, benötigt shapely). Quellcode in `src/` (Module wie bei Pocket Peasants), bauen mit `python3 src/build.py` → `index.html` (+ `test/test.html` mit Mock-Netz für lokale Tests mit mehreren Tabs).

## Versionen

- **v0.4.0** – Sichtkegel nach vorn mit geteilter Team-Sicht, SEK als eigene Dienststelle, SEK-Lagen (Amok, Barrikade, Geiselnahme, Hochrisiko-Festnahme), Transporthubschrauber mit frei wählbarem Absetzpunkt und Abholung, neues Ausrüstungsmenü (Unterzieh-/Überziehweste, SK4-Weste, Plattenträger, Helme, MP7, G36, G28, Glock 17).
- **v0.3.3** – Sichtbereich als exaktes Vektor-Polygon (Strahlen genau an Wandecken, jedes Bild neu berechnet) statt gerastertem Nebelbild mit 20 Hz: scharfe Schattenkanten, kein Nachziehen mehr.
- **v0.3.2** – Keine Sprachausgabe mehr (stattdessen Sprechblasen), Passanten springen vor heranfahrenden Autos seitlich weg, fliehen bei Schüssen oder suchen Deckung und warten ab, Gerede in Sprechblasen (Grüßen, Pöbeln, Betrunkene, Schaulustige), fliegender Tackle im Sprint mit Fäusten, Flackern der Karte behoben (Kachel-Cache ohne Verdrängen sichtbarer Stücke, Zoomstufen mit Hysterese).
- **v0.3.1** – Bessere Leistung (Qualitätsstufen, Pixelbudget für Kartenkacheln, automatische Anpassung), Stadtkarte mit Zoom/Verschieben, Straßennamen und POIs, Adresssuche mit Navi-Route (Spielwelt, Minikarte, Karte), noch näherer Zoom plus Zoom-Knöpfe.
- **v0.3.0** – Vektorwelt statt Kachelraster, Leitstelle mit Prioritäten und NPC-Einsatzkräften (Streife, RTW, Feuerwehr, SEK, Hubschrauber), Ampeln & Zebrastreifen, Gespräche mit Personen, Fäuste/Schlagstock/Handschellen, realistischer Wendekreis (~11 m), näherer Zoom (Mausrad), Minikarte/Karte vektoriell, prozedurale Details.
- **v0.2.1** – Streifenwagen springt beim Aussteigen nicht mehr zurück.
- **v0.2.0** – Stuttgart-Kessel aus OpenStreetMap, vier Reviere.
- **v0.1.2** – realistische Geschwindigkeiten, Trägheit, Fahrphysik, Sprint/Schleichen.
- **v0.1.1** – festes Passwort.
- **v0.1.0** – erste Version.
