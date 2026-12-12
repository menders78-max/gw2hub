# NightCrow GW2 Hub

Inoffizielles Guild-Wars-2-Fanprojekt mit Kontoübersicht, Charakterverwaltung, Kartenrotation, Builds, Vorlagen, Magierverlies, Handwerk und Freischaltungen.

## Entwicklung und Veröffentlichungen

- Dieses Repository ist künftig die zentrale Quelle des Web-Hubs.
- `main` enthält den freigegebenen Stand; Entwicklungsänderungen erfolgen in Feature-Branches mit Pull Requests.
- Das bestehende [GW2-Handbuch](https://github.com/menders78-max/gw2-handbuch) bleibt zunächst unverändert. Später wird es als Wissensbereich mit dem Hub verknüpft; keine parallele unabhängige Entwicklung desselben Codes.
- Der Tyria-Planer bleibt eine separate Windows-Anwendung. Ein gemeinsames Datenformat wird erst nach Bestandsaufnahme seiner tatsächlichen Schnittstellen spezifiziert.
- Geplante erste gemeinsame Version: 1.0.0 nach erfolgreicher Abnahme. Keine Release-Nummer für ungeprüfte Änderungen.

## Sicherheit und Sicherungen

Die Web-App ist statisch und benötigt keinen eigenen Server. Kontodaten und persönliche Notizen bleiben im Browser. API-Keys werden nach der Migration nur im sessionStorage des Tabs gehalten und nicht in neuen JSON-Exporten gespeichert. Vorhandene ältere Sicherungen können Schlüssel enthalten: nicht weitergeben; bei Verdacht auf Offenlegung auf der ArenaNet-Kontoseite widerrufen.

Die GW2-API unterstützt derzeit keine CORS-Preflight-Anfragen für Authorization-Header; daher bleibt der URL-Parameter für direkte HTTPS-Abfragen notwendig. Der Schlüssel ist dadurch nicht vor Zugriff durch lokale Browser-Werkzeuge oder andere Skripte desselben Origins geschützt. Beide bisherigen Pages-Pfade teilen sich denselben Origin und weiterhin den bisherigen LocalStorage-Schlüssel `gw2hb`. Beide produktiven Web-Adressen wurden mit dem Sicherheitsstand synchronisiert. Die Vorschau verwendet eigene Speicherschlüssel, aber denselben Origin.

## Tests

`node --test tests/*.test.mjs`

Automatische Tests prüfen Module, HTML-Einstieg, API-Aufrufe mit simuliertem Fetch, Datenmigration, getrennte Speicherschlüssel, deutsche Bezeichnungen und Sicherungsformat. Vor Freigabe zusätzlich Browserprüfung mit Testkonto: Synchronisation, alle Tabs, Import/Export, alte Sicherung, ungültige Sicherung, Abbruch, Tab-Neustart, mobile Darstellung. Keine echten API-Keys in Testdaten oder Git.

## Roadmap

1. Sicherheitsfundament und Abnahme beider Web-Adressen; Datenmigration prüfen.
2. Versionsnummer und Changelog; einen Pages-Deploymentweg festlegen.
3. JavaScript und CSS modularisieren; UI-/API-Mock-Tests hinzufügen.
4. Hub als Konto- und Charakterzentrale, Handbuch als Build-/Guide-Wissen, Tyria-Planer als Desktop-Werkzeug.
5. Aktuelle Spielinhalte und Patchstand anhand offizieller Quellen prüfen; danach Duo-Modus, Kartenplanung und LI-Build-Bibliothek.
6. Weitere Features (Wirtschaft, Eventplanung, lokale KI) erst nach stabilem Datenmodell.

Dieses Projekt ist nicht mit ArenaNet oder NCSOFT verbunden.

## Architektur (Phase 2, 0.2.0-rc.1)

- `index.html`: Einstieg und Navigation.
- `assets/style.css`: zentrale Styles; einzelne dynamische Inline-Stile bleiben vorerst erhalten.
- `assets/app.js`: bestehende Oberfläche, Synchronisation und Ereignissteuerung.
- `assets/api.js`: zentraler HTTP-Zugriff auf die GW2-API; keine echten Schlüssel in Tests.
- `assets/backup.js`: Importvalidierung und Export ohne Schlüssel.
- `assets/model.js`: Datenformat v1, Standarddaten und Browser-Speicherung, inklusive Migration.
- `assets/localization.js`: zentrale Zuordnung deutscher Spielbegriffe und Beherrschungsstufen.
- `assets/version.js`: sichtbare Anwendungsfassung, synchron mit package.json.
- `tests/`: automatisierte Tests ohne externe Pakete.

Browserbetrieb: statisch über HTTPS oder einen lokalen HTTP-Server; ES-Module nicht direkt per file:// öffnen. Keine Backend-Abhängigkeit, kein Build-Schritt. Datenformat v1 und produktive Storage-Schlüssel unverändert. Desktop-Datenaustausch ist noch nicht implementiert.

## Veröffentlichungsprozess

Beide Web-Repositories nutzen den bereits erfolgreich ausgeführten GitHub-Pages-Branch-Workflow (`pages build and deployment`). Der zusätzliche statische Pages-Workflow im Hub wird entfernt, um doppelte Deployments zu vermeiden. Die tatsächliche Pages-Einstellung ist im Repository unter Settings → Pages zu prüfen, falls kein Deployment startet.

Ein offizieller Vorabrelease wird ausschließlich über ein ausdrücklich freigegebenes Manifest `release/approved.json` veröffentlicht. Die Release-Action prüft den exakt angegebenen Commit, dessen Versionsnummer und Tests, bevor sie den GitHub-Release erstellt. Die aktuelle Abnahme gilt für 0.2.0-rc.1; keine automatische Hochstufung auf eine stabile 1.0.0. Die produktive Anwendungsdateien bleiben bei dieser Prozessänderung unverändert. Weitere Modultre​​nnung der UI erfolgt in kleinen getesteten Schritten.

## Phase 3 – Dashboard (0.3.0-rc.1)

Responsive Navigation, lokales Suchfeld für Bereiche und Charaktere, Account Control Center mit abgeleiteten Kennzahlen. `assets/dashboard.js` enthält die reinen Berechnungen. Fehlende Daten werden nicht als null Fortschritt dargestellt; ein neuer optionaler Synchronisierungsstatus ergänzt das bestehende Datenformat v1. Die Anzeige basiert auf dem letzten Abruf und ist nicht live. Persönliche Ziele, erweiterter Charaktermanager und vollständige Browser-/Mobilabnahme folgen.

## Collection Center und Erkundung

Sammlungen sind über den Hub erreichbar. API-ID-basierte Garderobe, lokale Set-Matrix mit separat erhaltenen Originalmarkierungen, gruppierte gleich benannte Skins mit übereinstimmendem Typ und Icon (keine ID-Verschmelzung), unabhängig schaltbare Herkunftsfilter für zugeordnete Sets und Skins. Unbekannte Herkunft bleibt sichtbar. Kartenliste: 70 Vorlagennamen, additive Übernahme mit optionalem WvW; 67 Tiergefährten mit manueller Checkliste pro Waldläufer. Keine persönlichen Fortschritte oder Originaldateien in Git. Fundorte und Set-Mitgliedschaft nicht vollständig aktuell verifiziert. Produktion und Preview verwenden getrennte lokale Speicher; Sammlungsprofile und Bücher können separat als JSON übertragen werden.

## Öffentlicher Set-Katalog (Collection Alpha 4)

Die Matrix startet ohne Datei und ohne API-Key. Sie lädt den öffentlichen Skin-Katalog und Sammlungserfolge, deren Skin-Bits direkte Mitgliedschaft in einem Erfolg belegen. Andere Erfolgsschritte fehlen bewusst. Namensbasierte Vorschläge werden in separaten Kategorien angezeigt und sind keine verifizierten Sets. Sitzungscache ohne Kontodaten; private Bücher bleiben unverändert und optional. Herkunft unbekannt bleibt sichtbar. Referenzen: https://wiki.guildwars2.com/wiki/API:2/achievements und https://wiki.guildwars2.com/wiki/API:2/skins. Live-Browserabnahme steht aus.

## Collection Alpha 5 – Beschaffungsplaner

Je Set in der Matrix: fehlende Skin-IDs (Gaststatus unbekannt), deutsche Wiki-Suche, explizite Gegenstands-IDs aus API-Erfolgen oder optional manuell, validierte Zuordnung über default_skin bzw. details.skins und öffentliche Handelspostenpreise. Keine vollständige Rückwärtssuche, keine Kostenannahme für nicht handelbare Gegenstände. Gemeinsamer öffentlicher Sitzungscache für vollständige Kataloge; keine Schlüssel und Kontodaten im Cache. API-Dokumentation: https://wiki.guildwars2.com/wiki/API:2/items und https://wiki.guildwars2.com/wiki/API:2/commerce/prices.

## Collection Alpha 6 – Sammlungsplanung

Fortschrittsfilter und Sortierung über die aktuell geladene Kategorie (keine Garantie vollständiger Sets); Favoriten, deduplizierte Einkaufsliste, optionales Goldbudget und ausgewählte Preis-Momentaufnahmen je Konto und Umgebung lokal. Unbekannte oder nicht zugeordnete Teile zählen nicht als fehlend; Fast-vollständig nur bei 1–3 bekannten fehlenden Einträgen ohne unbekannte. Preis-Zwischensumme ist keine vollständige Kostenprognose. Separate JSON-Sicherung an Konto-ID gebunden. Keine privaten Daten im Repository.

## Collection Alpha 7 – Gegenstandssuche und Handwerk

Optionale, schrittweise Suche in öffentlichen Gegenstands-IDs (1.000 je Klick, pro gewähltem Set im Arbeitsspeicher); explizite Verknüpfungen, keine vollständige Abdeckung. Rezeptausgabe-Suche, maximal 20 Rezepte je Gegenstand, direkte Zutaten und aktuelle geschätzte Zukaufkosten. Materiallager optional über separat eingegebenen Key mit account und inventories; Identität vor Abruf geprüft, nur im Arbeitsspeicher, keine Bank/Inventare, keine rekursive Herstellung oder Prüfung der Rezeptfreischaltung. Nicht handelbare oder nicht bewertbare Zutaten führen zu unbekannten Gesamtkosten. Keine Kaufautomation.

## Collection Alpha 8 – Collection Advisor

Übergreifende Empfehlungen über das aktive öffentliche oder private Sammlungsbuch, unter Berücksichtigung der gewählten Herkunftsfilter. Standardmäßig keine unbestätigten Namensvorschläge. Fast vollständige bekannte Skin-Sammlungen, Favoriten, Duo-Vergleich über zwei lokal synchronisierte Profile, direkte Beschaffung und Vormerkliste. Budgetfilter nur bei vollständig vorhandenen, höchstens eine Stunde alten gespeicherten Preisangaben ohne doppelte Gegenstands-ID oder unzugeordnete Mitglieder; keine Preis- oder Freischaltgarantie, keine vollständige Set-Abdeckung. Keine zusätzlichen privaten API-Abfragen. Keine automatische gemeinsame Inventar- oder Materialnutzung; alternative Währungen, rekursive Herstellung und Berufs-/Rezeptprüfung folgen.

## Collection Alpha 9 – Economy Center

Optionaler kontogeprüfter Abruf von Geldbörse, Materiallager, Bank, gemeinsamen Inventarplätzen, Charaktertaschen, Handwerksberufen und Rezeptfreischaltungen. Maximal 40 Charaktere, drei parallele Charakterarbeiter. Private Daten nur im Arbeitsspeicher; Teilfehler gekennzeichnet, keine fehlenden Quellen als null Bestand gewertet. Charaktergebundene Items aus übertragbarem Vorrat ausgeschlossen; Bestandsumlagerung kann nötig sein. Goldbudget nur nach ausdrücklicher Übernahme. Rezeptflags und Berufsstufen sind Hinweise, keine Herstellbarkeitsgarantie; Währungszutaten separat, nicht in Gold umgerechnet. Keine rekursive Zwischenproduktherstellung oder automatische Käufe. Referenzen: GW2 API /v2/account/wallet, /v2/account/recipes, /v2/characters/:id/crafting und /inventory.

## Collection Alpha 10 – Advanced Crafting

Begrenzte rekursive Rezeptsuche (45 Gegenstände, fünf Rezepte je Ausgabe, Tiefe fünf), zwei deterministische Beschaffungsszenarien, Startrezept wählbar, Mengen 1–100. Bestände und erzeugte Überschüsse werden innerhalb eines Szenarios gemeinsam verbraucht. Rezeptzyklen, fehlende Preise, Sonderzutaten und Währungen werden gekennzeichnet. Keine globale Optimierung, keine garantierte Herstellbarkeit, keine Händler-/Zeitgating-Vollständigkeit. Keine automatischen Käufe. Produktionsfreigabe erst nach praktischer Abnahme.
