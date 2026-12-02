# Tresenrunde

Deutschsprachige Spielesammlung für gesellige Runden: acht Spiele, jeweils **auf einem Handy**, als **Lobby hosten** oder **Lobby beitreten**. Kein Konto, keine Werbung, keine externen Dienste. Trinken ist überall freiwillig – alle Spiele funktionieren auch als reines Punktespiel.

## Start

```bash
npm install
npm run dev        # Entwicklung: Webapp + Echtzeitserver auf http://localhost:5173
npm start          # Produktionsbuild bauen und ausliefern (gleicher Port)
```

Der Server lauscht auf `0.0.0.0`, im selben WLAN also auch unter `http://<IP-des-PCs>:5173` (die Adresse steht beim Start in der Konsole). `PORT` und `HOST` lassen sich per Umgebungsvariable ändern.

## Tests

```bash
npm test           # Regeln aller Spiele + Lobby-Server (Vitest, feste Zufallswerte)
npm run test:e2e   # Playwright: lokal alle Spiele, online mit getrennten Browser-Kontexten
npm run check      # Typecheck, Tests, Build, E2E
```

## Aufbau

| Pfad | Inhalt |
|---|---|
| `shared/brand.ts` | **Name der App** (`APP_NAME`) – nur hier ändern |
| `shared/rules.ts` | **Standardregeln und Hausvarianten** aller Spiele (zentral) |
| `shared/catalog.ts` | Spielnamen, Gruppengrößen, Beschreibungen, Anleitungstexte (lesen die aktive Variante aus) |
| `shared/games/werwolf.ts` | Werwolf: Rollen, Nachtablauf, Ansagetexte, Siegbedingungen (Spielleitung = Sitz `-2`) |
| `shared/content.ts` | Eigene Aussagen für „Ich hab noch nie“ und Fragen für „Wer würde eher?“ |
| `shared/games/*.ts` | Spiellogik als reine Funktionen (`setup`, `action`, `view`, `status`) – **dieselbe Logik lokal im Browser und online auf dem Server** |
| `server/` | Express + Socket.IO auf **einer** Origin; Lobbys flüchtig im Speicher (`rooms.ts`) |
| `src/` | React-Oberfläche, eigene SVG-Illustrationen (`art.tsx`), Spielansichten (`games/`) |

### Online-Modell
- Der Server ist maßgeblich: Reihenfolge, Zufall (crypto), Wertung, erlaubte Aktionen.
- Jeder Client bekommt nur `view(state, eigenerSitz)` – Stapel, Hände, verdeckte Würfe und noch nicht ausgewertete Stimmen anderer werden nie verschickt.
- Jede Aktion trägt die zuletzt gesehene Version. Doppelklicks und verspätete Aktionen werden mit einer Meldung abgewiesen (Abstimmungen und Pferdewahl dürfen parallel erfolgen).
- Reload/Verbindungsabbruch: Das Sitzungs-Token liegt im `sessionStorage` des Tabs, die Person landet wieder in ihrer Runde. Wer den Tab geschlossen hat, tritt mit gleichem Namen wieder bei und übernimmt den Platz.
- Lobbys verschwinden nach 30 Minuten ohne Verbindung oder bei Server-Neustart. Ist der Host länger als 30 s offline, wird der Host weitergegeben.

## Im Browser testen, ohne etwas herunterzuladen

**GitHub Codespaces (sofort, ohne Konto bei anderen Diensten):** Im Repo auf GitHub „Code → Codespaces → … → New with options“, Branch wählen, Konfiguration „Tresenrunde“, „Create codespace“. Pakete werden installiert, der Server startet und Port 5173 öffnet sich im Browser. Für Mitspielende den Port im Tab „Ports“ auf *Public* stellen und die Adresse teilen.

**Render (dauerhafter Link, kostenloser Plan):** Auf render.com mit GitHub anmelden, „New → Blueprint“, dieses Repo wählen – `render.yaml` im Repo-Root richtet alles ein. Der kostenlose Dienst schläft nach 15 Minuten ohne Besuch ein (erster Aufruf dauert dann ca. 1 Minute; laufende Lobbys gehen dabei verloren).

Vercel passt hier nicht: Die Online-Lobbys brauchen einen dauerhaft laufenden Server mit WebSockets.
