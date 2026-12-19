# Promille-Rechner

Installierbare Web-App (PWA), die für einen Abend den geschätzten Blutalkohol in ‰ zeigt. Getränke per Knopfdruck eintragen, Verlauf mit drei Prognosen ansehen („Wenn du jetzt aufhörst“, „Weiter wie bisher“, „+1 Getränk“) und daneben die Risikoskala. Funktioniert nach dem ersten Aufruf auch offline. Alle Daten bleiben im Browser auf dem Gerät.

> Nur eine Schätzung nach Widmark. **Nicht benutzen, um zu entscheiden, ob du fahren darfst.**

## Entwicklung

Voraussetzung: Node.js 22 (oder 20.19+).

```bash
npm install        # Abhängigkeiten installieren
npm run dev        # Dev-Server auf http://localhost:5173
npm test           # Unit-Tests (Vitest) für das Modell
npm run build      # Typprüfung + Produktions-Build nach dist/
npm run preview    # dist/ lokal ansehen (mit Service Worker)
```

Der Service Worker ist nur im Build aktiv (`npm run build && npm run preview`), nicht im Dev-Server.

Die App-Icons liegen fertig in `public/`. Nur wenn du das Icon in `scripts/icons.mjs` änderst:

```bash
npm install --no-save sharp && npm run icons
```

### Aufbau

| Datei | Inhalt |
| --- | --- |
| `src/model.ts` | Simulation (Widmark, Aufnahme 1. Ordnung, linearer Abbau), ohne DOM |
| `src/chart.ts` | SVG-Diagramm und Tooltip |
| `src/storage.ts` | localStorage (`promille-rechner-v1`, gleiches Format wie der Prototyp) |
| `src/router.ts` | Hash-Routing `#getraenke` / `#uebersicht`, Zurück-Geste, Scroll-Position je Tab |
| `src/ui/*.ts` | Header, Tab-Leiste, Einstellungen, die beiden Tabs, Toasts |
| `src/pwa.ts` | Service Worker und Hinweis „Neue Version – neu laden“ |
| `prototype.html` | ursprünglicher Prototyp (Referenz für die Werte) |

## Veröffentlichen mit GitHub Pages

1. Repository auf GitHub öffnen: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Auf `main` pushen. Der Workflow `.github/workflows/deploy.yml` führt `npm ci`, die Tests und den Build aus und veröffentlicht `dist/`.
3. Die App liegt dann unter `https://<benutzer>.github.io/<repo>/`.

Vite nutzt relative Pfade (`base: './'`), darum funktioniert der Build unter jedem Repository-Namen.

## App installieren

**iPhone (Safari):** Seite öffnen → **Teilen** (Quadrat mit Pfeil) → **Zum Home-Bildschirm** → **Hinzufügen**.

**Android (Chrome):** Seite öffnen → Menü **⋮** → **App installieren** (oder den Hinweis unten auf dem Bildschirm antippen).

Nach dem ersten Öffnen funktioniert die App auch im Flugmodus. Wenn es eine neue Version gibt, erscheint oben „Neue Version – neu laden“.
