# Hoosier Sports Board

Standalone Google TV sports app for Kevin: basketball, football, Formula 1,
and Indiana sports — broadcast-graphic style (carbon black/steel, red stripe,
angled panels, team colors).

- **Hero game**: live tracked game first (Purdue–IU rivalry boosted), else
  next up with countdown; win-probability bar when ESPN provides it.
- **Columns**: Basketball (Pacers, Purdue, IU, Fever, AP rankings) ·
  Football (Colts, Purdue, IU, Notre Dame) · Formula 1 (next race + session
  times in Indianapolis time, standings, last podium, offseason-aware) ·
  Indiana (Indy 500 countdown, Butler, Ball State, Indianapolis Indians,
  Indy Fuel).
- **Score banners**: full-width takeover in team colors — TOUCHDOWN /
  FIELD GOAL / SAFETY / PICK-SIX with scorer and updated score; basketball
  buzzer-beaters, 10–0 runs, late lead changes. Opponent scores stay quiet.
  Preview any time: Diagnostics → Test touchdown banner.
- **Highlights**: latest videos from the official Colts, Pacers, Purdue,
  Indiana, and FORMULA 1 YouTube channels (RSS), muted autoplay; OK on the
  remote = fullscreen with sound, Back exits. If the embed cannot play,
  the panel falls back to rotating thumbnails and OK opens the video in
  the YouTube app instead of showing a broken player.
- **Ticker**: tracked teams only.

## Data (all free, no keys)

ESPN site API (scoreboards, team schedules, rankings, game summaries),
Jolpica F1 API, MLB Stats API (Indianapolis Indians), YouTube RSS.
Native bridge enforces a strict host allowlist. Per-component isolation,
retries, last-known-good cache in localStorage, diagnostics screen
(Menu/Info button or the Diagnostics button).

Known limits: ESPN has no ECHL feed, so Indy Fuel shows a season note rather
than live scores. F1 live timing (safety car etc.) is not in the free Jolpica
feed, so F1 banners are not wired; race/session countdowns are.

## Build / install

GitHub Actions builds the APK on every push to `main`
(artifact: **HOOSIER-SPORTS-APK**). Download it from the Actions run and
install on the TCL TV. First install of a new app — no uninstall needed.

Tests: `node tests/board.test.js` (105 checks). Visual QA renders at
1920×1080 live in `qa/` (sample board, touchdown banner, thumbnail fallback).
