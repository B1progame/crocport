<div align="center">

<img src="docs/logo.svg" width="112" alt="Crocport logo">

# Crocport

**Send anything to anyone. Fast, private, beautiful.**

A native desktop app for [croc](https://github.com/schollz/croc) built with Rust. No accounts, no cloud, end-to-end encrypted.

![Rust](https://img.shields.io/badge/Rust-native-f74c00?style=flat-square&logo=rust&logoColor=white)
![Tauri](https://img.shields.io/badge/Tauri-v2-24c8db?style=flat-square)
![Installer](https://img.shields.io/badge/installer-4_MB-36e2a8?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-8f7bff?style=flat-square)

<br>

<img src="docs/home.jpg" width="820" alt="Crocport home screen">

</div>

<br>

## Why Crocport

Crocport is the successor to **CrocDrop**. The Python version proved the idea. This one rebuilds it from scratch in Rust with a completely new design.

| | CrocDrop (Python) | **Crocport (Rust)** |
|---|---|---|
| Installer | ~100 MB bundled runtime | **4 MB** |
| Startup | seconds | **instant** |
| Source | ~8,600 lines | **~2,700 lines** |
| Folders | spawned an external 7-Zip | **built-in packing**, no helper tools |
| Design | one dark Qt skin | **5 themes**, any accent, real acrylic |
| Profiles | a name | **real profiles**, each with its own look, folder, people and history |
| Updates | app only | **app and the croc engine** |

## Features

- **Drag, drop, done.** Drop files or folders anywhere in the window and get a short code.
- **Fast folders.** Many small files are packed into one stream automatically, then unpacked on arrival.
- **Live transfers.** Animated progress, speed graph, time left and a step tracker.
- **Real profiles.** Display name, handle, avatar (gradient or your photo), download folder, theme and accent. Switch in one click.
- **People.** Senders are remembered from the handle in the code. Mark trusted ones.
- **Always current.** Crocport checks for new releases of itself and of croc, verifies checksums and updates in place.
- **Self-test.** One button sends a file through the relay to your own PC and confirms it arrives intact.
- **Private by design.** Everything stays on your PC. Codes are single-use.

## Themes

Five themes, eight accents plus a custom colour picker. Appearance is saved per profile.

| Obsidian | Graphite | Paper | Acrylic | Aurora |
|---|---|---|---|---|
| Solid, deep black | Solid, soft grey | Solid, bright | See-through desktop | Glass over a glow |

<table>
<tr>
<td><img src="docs/sending-aurora.jpg" alt="Sending with Aurora theme"></td>
<td><img src="docs/profile-acrylic.jpg" alt="Profile page with Acrylic theme"></td>
</tr>
<tr>
<td align="center"><sub>Live send, Aurora</sub></td>
<td align="center"><sub>Profile, Acrylic</sub></td>
</tr>
</table>

<img src="docs/activity-paper.jpg" width="820" alt="Activity in the Paper theme">

## Install

Download **Crocport-Setup-2.0.0.exe** from the [Releases](https://github.com/B1progame/crocport/releases) page and run it. If the old CrocDrop is installed, the setup offers to remove it. Your profiles can be imported from **Profile → Import from CrocDrop**.

Requires Windows 10 or 11. The Edge WebView2 runtime is built into Windows 11.

## Use it

**Send:** drop something into the window, press *Create code & send*, share the code.
**Receive:** paste the code, press *Receive*.
Both sides can run Crocport or the plain `croc` command line.

## Build from source

```powershell
cargo build --release
```

The exe lands in `target\release\crocport.exe`. Build the installer with [Inno Setup](https://jrsoftware.org/isinfo.php):

```powershell
python tools\make_icons.py
python tools\make_installer_art.py
ISCC installer\Crocport.iss
```

If you build to another folder, pass it with `ISCC /DSourceExe="C:\path\crocport.exe" installer\Crocport.iss`.

Preview the interface in a browser without building Rust (uses a mock backend):

```powershell
python tools\serve.py
# open http://localhost:5199/index.html#page=home
# options: #theme=aurora&accent=ff7cc5&page=settings&act=sending
```

## Under the hood

```
src/
  main.rs       commands, app state, window effects
  croc.rs       find / verify / download / update the croc binary
  transfer.rs   send and receive engine, progress parsing, packing
  store.rs      settings, profiles, history (JSON)
  update.rs     in-app updates from GitHub releases
ui/             plain HTML, CSS and JS. No framework, no build step.
```

## Secrets

There are a few hidden things in the app. Try clicking the logo, typing a certain reptile, or an old console cheat code. Good luck.

## Coming from CrocDrop

The Python version lives on in the git history and is browsable at [commit `ccb9195`](https://github.com/B1progame/crocport/tree/ccb9195). From now on there is only the Rust version. The old in-app updater finds Crocport releases automatically.

## About

Made by **B1progame**, aka **BENJI**. Find me on [GitHub](https://github.com/B1progame).

## License

MIT. Built by [B1progame](https://github.com/B1progame). Powered by [croc](https://github.com/schollz/croc) by Zack Scholl.
