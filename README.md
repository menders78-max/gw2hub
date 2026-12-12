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

Die GW2-API unterstützt derzeit keine CORS-Preflight-Anfragen für Authorization-Header; daher bleibt der URL-Parameter für direkte HTTPS-Abfragen notwendig. Der Schlüssel ist dadurch nicht vor Zugriff durch lokale Browser-Werkzeuge oder andere Skripte desselben Origins geschützt. Beide bisherigen Pages-Pfade teilen sich denselben Origin und weiterhin den bisherigen LocalStorage-Schlüssel `gw2hb`. Die alte Handbuchversion muss vor einer endgültigen Sicherheitsfreigabe ebenfalls angepasst werden.

## Tests

`node --test tests/*.test.mjs`

Automatische Tests prüfen JavaScript-Syntax sowie Sicherungsformat und Schlüsselentfernung. Vor Freigabe zusätzlich Browserprüfung mit Testkonto: Synchronisation, alle Tabs, Import/Export, alte Sicherung, ungültige Sicherung, Abbruch, Tab-Neustart, mobile Darstellung. Keine echten API-Keys in Testdaten oder Git.

## Roadmap

1. Sicherheitsfundament und Abnahme beider Web-Adressen; Datenmigration prüfen.
2. Versionsnummer und Changelog; einen Pages-Deploymentweg festlegen.
3. JavaScript und CSS modularisieren; UI-/API-Mock-Tests hinzufügen.
4. Hub als Konto- und Charakterzentrale, Handbuch als Build-/Guide-Wissen, Tyria-Planer als Desktop-Werkzeug.
5. Aktuelle Spielinhalte und Patchstand anhand offizieller Quellen prüfen; danach Duo-Modus, Kartenplanung und LI-Build-Bibliothek.
6. Weitere Features (Wirtschaft, Eventplanung, lokale KI) erst nach stabilem Datenmodell.

Dieses Projekt ist nicht mit ArenaNet oder NCSOFT verbunden.
