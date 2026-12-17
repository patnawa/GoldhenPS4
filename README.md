# GoldHEN PS4 Web Host

A GoldHEN loading host for the PlayStation 4 browser, shipped in two forms:

- **Online** — a static site published on GitHub Pages, ready to open in the PS4 browser.
- **Local** — a self-contained Windows host (`server.py` + launcher scripts + installer) that serves the same site with byte-level integrity verification over the local network.

Current release: **1.0.8** · Bundled payload: **GoldHEN v2.4b19** · Supported firmware: **5.05 – 14.04** (see the table below).

---

## Online website

Open the site in the PS4 browser:

**https://patnawa.github.io/GoldhenPS4/**

The root page forwards to the host at `https://patnawa.github.io/GoldhenPS4/g2all/`. The online version needs no PC to be running. On first visit the PS4 browser installs the offline cache (AppCache) for the detected firmware; follow the on-screen close-and-reopen instruction. Desktop browsers deliberately show the PS4-only message.

Deployment is automatic: GitHub Pages publishes `dist/` through `.github/workflows/pages.yml`. A push to `main` that touches `dist/`, the integrity records or the test tools runs the full check suite (asset integrity, launcher behavior, offset coverage, AppCache continuity) and only then deploys. The workflow can also be started manually from the repository's **Actions** tab. Repository **Settings → Pages → Source** must be **GitHub Actions**.

---

## Supported firmware

| Firmware | Payload | Kernel stage | Entry script |
|---|---|---|---|
| 5.05, 5.07 | GoldHEN v2.4b19 | 505 exploit | `505/exploit.js` |
| 7.00 – 8.52 | GoldHEN v2.4b19 | 700 alert / lapse | `700/alert.js` |
| 9.00 – 9.60 | GoldHEN v2.4b19 | 900 alert / lapse | `900/alert.js` |
| 10.00 – 11.02 | GoldHEN v2.4b19 | css chain | `css/main.js` |
| 11.50 – 12.02 | GoldHEN v2.4b19 | Lapse (AIO race) | `slopkit/chain_lapse.js` |
| 12.50 – 13.00 | GoldHEN v2.4b19 | Poops | `slopkit/chain_poops.js` |
| 13.02 – 13.52 | GoldHEN v2.4b19 | afterglow (APM UAF) | `slopkit/jb.js?v=22` |
| 14.00, 14.02 | GoldHEN v2.4b19 | afterglow (APM UAF) | `slopkit/jb.js?v=22` |
| **14.04** | GoldHEN v2.4b19 (or HEN via `?payload=hen`) | afunix + `stages/01_fire_bh.js` | `slopkit/jb.js?v=22` → `slopkit/chain_afunix.js` |

Notes:

- **14.01** is routed to `jb.js` and refuses cleanly before any kernel write (afterglow has no stage for it).
- **14.03** and every firmware outside the ranges above stop at "Unsupported Firmware" before any console code loads.
- The front page of the host lists the supported firmware explicitly up to 14.04.

---

## Install on another computer (Windows)

Download from the Releases page:

- **Installer** — `GoldHEN-Local-Host-Setup-1.0.8-x64.exe` (Windows 10/11 x64). Per-user install, Start-menu shortcuts, optional desktop shortcut, uninstall support, optional firewall helper. No Python installation is needed on the destination PC.
- **Portable ZIP** — extract completely into a writable folder and run `Start-Host.cmd`.
- Also published with each release: a static site ZIP, `SHA256SUMS.txt`, and `START-HERE.txt` with transfer and network instructions.

Built packages are release attachments and are not stored in Git. The packaging pipeline lives in `packaging/` (`stage.py` builds the inventory and archives, `installer.py` builds the Windows installer, `test-package.py` exercises the installed host).

---

## Run from source

Requirements: Python 3 (standard library only). No npm packages or build step.

- On this PC: **http://localhost:8088/g2all/**
- On the local network: `http://<PC-IP-address>:8088/g2all/`
- Start in the background: **Start-Host.cmd** or `./Start-Host.ps1 -Port 8088`
- Stop: **Stop-Host.cmd** or `./Stop-Host.ps1`
- Foreground: stop the background host first, then `python server.py --port 8088` (Ctrl+C stops it)

`Start-Host` prints the PC's current network addresses. Launch normally, without Run as administrator. If an older host was started elevated, Stop may request administrator permission once to stop it safely. Regression command for the launcher scripts: `python tools/test-launchers.py`.

---

## Use from a PS4

1. Start the host (PC) or open the online URL (no PC needed).
2. Open the `/g2all/` URL in the PS4 browser.
3. On first use, wait for the firmware-specific cache to install, then close and re-open the browser when instructed.
4. The launcher detects the firmware, loads the matching entry script, and reports progress on the host card.
5. After the success banner appears, **close the browser before using or powering off the console**. Leaving the exploit page in the foreground at power-off is what causes the flashing-white shutdown hang on some consoles.

If the PC page opens but the PS4 cannot connect, confirm both devices are on a reachable network and that Windows Firewall permits inbound TCP 8088 on that network (the optional **Allow PS4 Network Access** helper creates a rule limited to this executable, port and Private networks).

---

## How loading works

1. **Launcher (`dist/g2all/index.html`)** — shared by all firmwares. Waits for its DOM and an idle complete AppCache, rejects unsupported firmware ranges, handles a missing cache API, prevents duplicate launches, and picks the firmware-specific cache manifest and entry script.
2. **Offline cache (AppCache manifests)** — five manifests (`505`, `700`, `900`, `css`, `slopkit`). Each lists every file its firmware path needs, so the run works offline after the first visit. Every manifest revision is bumped whenever a listed file changes.
3. **Entry scripts** — establish the WebKit read/write primitive and hand over to the kernel stage for that firmware. The slopkit chains share `core.js`, `mem.js`, `int64.js` and `ps4_offsets.js`.
4. **Firmware 14.04** — `jb.js` detects 14.04 and hands over to `slopkit/chain_afunix.js` before its own afterglow primitive (only one primitive may be established per page). The launcher injects the chain's query defaults (`h1=1&repl=1&verbose=1&slots=5000000&primattempts=3`) into the URL fragment before the module loads, because `core.js` reads `slots` at import time. `chain_afunix.js` runs a seven-stage pipeline (`stages/01_fire_bh.js` kernel chain and `.text` patches, a safe-exit gate, then the `H4` payload loader from `stages/02_hen_def.js`) and launches the payload on its own thread.
5. **Payload** — `goldhen_2.4b19.bin` (raw `e9` image). On 14.04, `?payload=hen` selects `hen_1404.bin` instead; the default is always GoldHEN.

**Automatic updates.** Whenever a release changes any cached file, its manifest revision is bumped (and the launcher's baked `MANIFEST_REV` map with it). On the next visit the PS4 browser downloads the new cache in the background and the page reloads itself automatically as soon as it is ready — no manual close/re-open, and an older cached page will not start its old chain once the online manifest is known to be newer. Cache installer pages also return to the host automatically after installation.

---

## Reliability and safety features

- **Verified files** — `server.py` checks every asset against SHA-256 records before listening and serves an immutable in-memory snapshot, so a truncated or edited file on disk cannot be served silently.
- **Pre-execution size checks** — the Lapse chain checks exact expected byte sizes for the patch blob and payload before any kernel stage; `server.py --check` verifies all 104 site files.
- **Safe exit (14.04 / afterglow-family chains)** — the kernel stage patches the blockpool destructor (`.text` `82627df0: jle → jmp`) so a process exit cannot panic with "failed to free DMEM", and the payload loader refuses to launch until the safe-release verdict is `SAFE-TO-DIE` (`__SR_SAFE === true`).
- **No re-patching a half-patched kernel** — if a 14.04 run fails after the kernel stage ran, the page records `goldhen-console-dirty` and the launcher asks for a power cycle instead of running the chain again on an already-patched kernel. 11.50–12.02 Lapse uses the same guard.
- **Already-loaded guards** — a session that already loaded GoldHEN does not re-run the chain; reloading gives "GoldHEN is Already Loaded".
- **Shutdown-safe banner** — every chain's success banner tells the user to close the browser before using/powering the console.
- **Bounded retries and watchdog** — Lapse retries clean failures at most twice (never after a kernel commit), releases its large grooming heap between attempts; every chain arms a watchdog so a stalled run shows a visible message instead of sitting silent. The watchdog is disarmed once the 14.04 chain takes over.
- **Cache continuity** — payloads and blobs listed by any previously released manifest (e.g. `goldhen_2.4b18.13.bin`, `goldhen_2.4b18.14.bin`) remain served, so a console still on an older cache can complete its AppCache update.
- **Diagnostics** — the local server answers the console's fire-and-forget diagnostic POSTs (`/t`, `/g2all/t`) with 204 and logs them to `.runtime/console-diag.log` (rotated at 1 MB).

---

## Verification and tests

| Command | What it proves | Result (1.0.8) |
|---|---|---|
| `python server.py --check` | Every site asset matches its recorded SHA-256 and byte length | 104/104 |
| `python tools/verify.py` (server running) | Served bytes, MIME types, redirects, query strings, backslash paths, server boundaries, all manifest entries | 104 assets, 111 manifest resources |
| `node tools/test-host.cjs` | Launcher behavior with a fake DOM/AppCache: cache states, auto-reload on cache update, baked manifest revisions, firmware routing, 14.04 query injection, dirty-session guard, front-page firmware list, manifest coverage | 54/54 |
| `node tools/test-offsets.cjs` | Every unguarded offsets key resolves for every firmware a chain is routed to; 14.04 stages and payload exist; shared module specifiers match | 75/75 |
| `node tools/test-cache-continuity.cjs` | Every file named by the 1.0.7 manifests is still served; legacy payloads still served | 18/18 |
| `node tools/test-lapse-host.cjs` | 11.50 Lapse entry with inert primitives: failed/empty/short downloads stop before the primitive, errors are visible | 11/11 |
| `python tools/test-server.py` | Truncated, corrupted, missing and reviewed-override asset handling; immutable snapshot | 6/6 |
| `python tools/test-launchers.py` | PowerShell start/stop launcher regression | passes |

These tests cover the JavaScript logic with stubbed browser APIs and the server end-to-end over HTTP; final confirmation of any firmware chain requires a physical PS4. `evidence/verification.json` stores the latest HTTP verification result.

After intentional site edits, update the hash record (`evidence/local-overrides.json` or `evidence/upstream-files.json`) and restart the server; the running server serves its in-memory snapshot, not later disk changes.

---

## Repository layout

| Path | Purpose |
|---|---|
| `dist/` | Published site. `dist/index.html` redirects to `dist/g2all/` (the host). `dist/g2all/` holds the launcher, entry scripts, slopkit modules, stages, patch blobs and payloads. |
| `server.py` | Standard-library HTTP server (HTTP/1.1 keep-alive, verified assets, AppCache MIME types, diagnostic log). |
| `tools/` | Node/Python test suites, HTTP verifier, legacy manifest fixtures. |
| `evidence/` | Hash records (`upstream-files.json`, `local-overrides.json`, `verification.json`), route smoke and layout captures. |
| `packaging/` | Windows installer / portable build scripts, PyInstaller spec, bundled text files. |
| `licenses/` | AGPL-3.0 text and bundled runtime/bundler licenses. |
| `GoldHEN_v2.4b19.7z` | Official GoldHEN v2.4b19 source archive for the bundled payload. |
| `ANALYSIS.md` | Behavior notes, firmware routing details, evidence and limitations. |
| `STABILITY.md` | Preventive stability review and validation limits per release. |
| `CHANGELOG.md` | Release history. |
| `.runtime/` | Process record and server logs, created on launch (not packaged). |

---

## Payload and provenance

- **Payload:** `goldhen_2.4b19.bin` — GoldHEN **v2.4b19** official beta, 324,984 bytes, entry `0x16ab` (leading `e9` jmp rel32), SHA-256 `7d5985ae6ffd22d66f2a25dd56d0ce3212f87fdd4e67bd7d309401bba2991870`, extracted unchanged from `GoldHEN_v2.4b19.7z` (SHA-256 `48ab279744d4cd28ff01c10ef4dc623a35ce7b65b196d6dd77c8470e4f8eb196`).
- **Changelog of v2.4b19:** support for firmware 6.00, 6.02, 6.20, 6.50, 6.51, 6.70 and 14.04; Plugin Manager; GoldHEN menu in the Quick Menu; Auto GoToHome; TeeKay87's HEN Cheats Collection as cheat net source.
- **14.04 chain:** `slopkit/chain_afunix.js`, `slopkit/stages/01_fire_bh.js`, `slopkit/stages/02_hen_def.js` and `hen_1404.bin` follow the 14.04 (saudid0s/1404hen) work as published on the mansoor0x p1 host, adapted to this host's paths and cache-buster specifiers only.
- **Other chains and offsets:** the firmware tables in `slopkit/ps4_offsets.js`, the slopkit chains, and the 505/700/900/css paths are maintained in this repository; every change is listed in `evidence/local-overrides.json` with byte and SHA-256 identities.

---

## Credits

GoldHEN payload by the GoldHEN team. Console exploit work by the PS4 homebrew community: PSFree, Lapse, Poops, afterglow, and the 14.04 afunix chain (saudid0s/1404hen). Host, checks and packaging by patnawa. Original author notices are preserved in the site and in `licenses/`.

## Status and limitations

- Loading on firmware 14.04 follows the reference 14.04 chain and its measured tables; it has not yet been run on physical consoles from this host.
- Real success rates vary by firmware and console condition; every safety gate fails visibly rather than silently writing wrong addresses.
- The Windows installer is locally built and not code-signed.
