# Changelog

Local host builds. The bundled GoldHEN payload version is listed per build; the
site is a mirror of GamerHack's g2all loader with the local hardening on top.
Detailed safety reasoning for each change lives in `STABILITY.md`.

## 1.0.8 (2026-12-17)

- GoldHEN payload updated to **v2.4b19** (official beta adding 6.00/6.02/6.20/6.50/6.51/6.70/14.04, Plugin Manager, Quick Menu entry, Auto GoToHome, TeeKay cheats net source). Source: `GoldHEN_v2.4b19.7z` at the repository root (7z sha256 `48ab279744d4cd28ff01c10ef4dc623a35ce7b65b196d6dd77c8470e4f8eb196`); payload published as `goldhen_2.4b19.bin` (324,984 bytes, sha256 `7d5985ae6ffd22d66f2a25dd56d0ce3212f87fdd4e67bd7d309401bba2991870`, entry 0x16ab). Every payload reference, size check (324,984) and cache manifest was renamed; `goldhen_2.4b18.13.bin` and `goldhen_2.4b18.14.bin` stay served for AppCache upgrades.
- **Firmware 14.04 support**, cloned from the mansoor0x p1 host (which took it from saudid0s/1404hen): new `slopkit/chain_afunix.js`, `slopkit/stages/01_fire_bh.js` and `slopkit/stages/02_hen_def.js`, plus the `PS4["14.04"]` offsets row and the optional `hen_1404.bin` (?payload=hen). Paths and cache-buster specifiers were adapted to this host; the chain logic is byte-identical otherwise.
- FW 14.04 routes through the launcher to `jb.js?v=22`, which hands it to the afunix chain before its afterglow WebKit primitive (core.js allows one primitive per page). The launcher injects the chain query defaults (`h1=1&repl=1&verbose=1&slots=5000000&primattempts=3`) into the hash before the module loads -- its `core.js` reads `slots` at import time -- and `core.js` now reads `slots`/`g` from the hash as upstream does. 14.03 still stops as unsupported; 14.01 still refuses cleanly.
- Cache revisions: slopkit manifest 18 (adds `chain_afunix.js?v=1`, both stage files, `hen_1404.bin`), `jb.js?v=22`, `ps4_offsets.js?v=5`; the other four manifests are revision 10.
- **Automatic version update** (the old web version no longer stays loaded from cache): the launcher now attaches its AppCache listeners even when the cache is already idle and reloads itself when `cached` / `updateready` fires instead of asking the user to close and re-open the browser. It also bakes the expected manifest revisions (`MANIFEST_REV` map) and compares them with the online manifest (cache-busted fetch): when a newer revision exists, the old chain is held back and the page reloads into the updated cache (with a guarded reload counter so a failed update cannot loop forever). The five cache installer pages return to `index.html` automatically once the cache is installed or updated. Every manifest revision must be bumped together with the launcher's `MANIFEST_REV` map whenever any cached file changes (enforced by `tools/test-host.cjs`).
- Front page now states the supported firmware list explicitly up to 14.04 (5.05, 5.07, 7.00-8.52, 9.00-9.60, 10.00-11.02, 11.50-12.02, 12.50-13.00, 13.02-13.52, 14.00, 14.02, 14.04) on the host card and the desktop/root pages; 14.01 and 14.03 are excluded.
- Shutdown/reboot safety: the success banner on every chain now reads "Now Close The Browser, Then Use The Console." (the exploit page must not be in the foreground at power-off -- the flashing-white shutdown hang), and a 14.04 failure after the kernel stage ran sets the `goldhen-console-dirty` marker so the launcher asks for a power cycle instead of re-patching an already-patched kernel; a clean 14.04 run clears it. The cloned 14.04 chain keeps its SAFE-RELEASE gate (`__SR_SAFE` / `SAFE-TO-DIE` before `H4.go('LAUNCH')`) and its `.text` patch of the blockpool destructor so process exit cannot panic.
- Validation: launcher 54/54 (adds 14.04 routing + query injection + dirty-session guard + front-page firmware list + auto-reload on cache update + baked-revision/manifest consistency), Lapse 11/11, offsets coverage 75/75, cache continuity 18/18 (1.0.7 fixtures), server integrity 6/6, `server.py --check` 104/104, verify 104/104 served hashes and 111 manifest resources. Test evidence recorded in `evidence/tests-1.0.8.json` (all suites), `evidence/live-1.0.8.json` (105/105 live files hash-matched over HTTPS), `evidence/verification.json` and `release/v1.0.8/package-test.json`.
- Packaging: Windows installer (`GoldHEN-Local-Host-Setup-1.0.8-x64.exe`), portable ZIP and GitHub Pages ZIP built with PyInstaller 6.22.3 and attached to the v1.0.8 release; isolated installer test passed (104/104 served assets, seven shortcuts, start/stop, uninstall preserves user files).

## 1.0.7 (2026-11-18)

- Web loader synced with upstream GamerHack's current build: `jb.js` hands the kernel stage to the new `afterglow.js` (APM use-after-free, one stage per firmware), and `ps4_offsets.js` carries upstream's own tables.
- Real per-firmware patch blobs shipped: `1400.bin`, `1402.bin`, `1304.bin`, `1252.bin`, `1202.bin`. The 1.0.6 habit of feeding `1352.bin` to a 14.x kernel is gone.
- FW 14.00/14.02 now run upstream's measured kernel data instead of local aliases. 14.01 has no afterglow stage and refuses cleanly before any kernel write (`jb.js` `SUPPORTED` list is upstream's — don't extend it locally).
- Cache revisions: slopkit manifest 15, `jb.js?v=21`, `ps4_offsets.js?v=4`; `EXPECTED_BLOB_BYTES` extended to the five new 641-byte blobs.
- Local hardening on the 11.50–13.00 chains, `core.js`, `mem.js` and every race parameter is untouched — upstream's `core.js` is behind ours.
- Validation: launcher 45/45 (incl. manifest coverage check), Lapse 11/11, server integrity 6/6, served hashes 98/98, manifest resources 106/106.
- Bug hunt after the sync: new `tools/test-offsets.cjs` (52 checks, wired into Pages CI) proves every unguarded offset key resolves for every routed firmware and that every routed firmware has its blob; it caught the 11.50 table surviving only because the keys are read guarded. Fixed a wrong-message path: 14.01 had no offsets entry at all, so jb.js bailed as "not a PS4 browser" before its `SUPPORTED` gate — a local 14.01 alias now lets the gate refuse it explicitly.
- Route smoke without a console (`evidence/route-smoke-1.0.7.json`): 11.50 reaches the attempt stage with the right blob and payload size and zero page errors; 14.02 passes every table check and resolves 1402.bin, then stops at the WebKit primitive (desktop Chrome).
- **Cache-refresh fix:** a console still on a 1.0.5 AppCache had its whole update aborted by one 404 — `goldhen_2.4b18.13.bin`, whose name its manifests list, had been deleted in 1.0.6. The legacy payload is served again and the current manifest revisions all change, so an update from any 1.0.5/1.0.6 cache completes instead of stalling.
- New `tools/test-cache-continuity.cjs` (12 checks, CI gate) replays the 1.0.5 and 1.0.6 manifests from fixtures and fails if a listed file no longer exists; proven red-capable by moving the legacy bin away.
- Unproven on hardware: 14.x behaviour under afterglow.

## 1.0.6 (2026-11-18)

- Bundled GoldHEN payload upgraded to official beta **v2.4b18.14** (`goldhen_2.4b18.14.bin`, 298,776 bytes, sha256 `c5480587…7d57e9ba8b`); the whole upstream changelog is "added support for 14.02".
- Firmware **14.02** is now a routed target: launcher gate, SlopKit cache page, `jb.js` route and `slopkit.manifest` selection accept up to 14.02. 14.01 is routed through the same path; 14.03+ still stop as unsupported.
- New `PS4["14.02"]` offsets entry, aliased through `PS4["14.00"]` to the 13.52 table, and `PS4["14.01"]` aliased to 14.00. All PENDING-HW-TEST — no 14.00/14.02 dump measured here.
- Cache-busters: `ps4_offsets.js?v=3` on all three SlopKit chains, `jb.js?v=20`; all five cache manifests bumped (slopkit revision 14) so console AppCache refreshes.
- Blob size check moved to 298,776 bytes; every payload reference renamed.
- Launcher harness 44/44, Lapse harness 11/11, server integrity 6/6, served-hash verify 92/92, manifest resources 100/100.
- Unproven on hardware: payload behaviour on 14.00–14.02 and the aliased offsets.

## 1.0.5 (2026-11-03)

- Bundled GoldHEN payload upgraded to official beta v2.4b18.13 (297,496 bytes; adds firmware 14.00, fixes the FTP `SIZE` issue).
- Firmware 14.00 routed through the site with a `PS4["14.00"]` offsets alias from the 13.52 set (PENDING-HW-TEST).
- Pre-execution size checks, integrity records and AppCache revisions updated.

## 1.0.4 (2026-10-29)

- HTTP/1.1 keep-alive server for faster first-time cache installs.
- Already-loaded session guard; bounded clean-failure auto-retry (max 2, never after a kernel commit).
- Patch blob and payload size checks before any kernel stage; 1 MB diagnostics log rotation.

## 1.0.3 (2026-10-29)

- Failed primitive attempts release their ~130 MB of grooming memory before retrying (fixes the intermittent freeze).
- A session whose last run left the kernel unsafe refuses to relaunch and asks for a power cycle.
- Stage-2 leak diagnostics, reboot banner naming the last diagnostic, success banner.

## 1.0.2

- Preventive launcher checks, verified in-memory asset server, professional dark console layout.

## 1.0.0

- First packaged Windows host: installer, portable ZIP, static site ZIP, uninstall support.

## Payload line (upstream GoldHEN)

- v2.4b18.14 — 14.02. v2.4b18.13 — 14.00, FTP SIZE fix. v2.4b18.12 — 13.02/13.04/13.50.
  v2.4b18.11 — 13.52. Earlier entries: see the upstream archive `CHANGELOG.md`.
