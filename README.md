<div align="center">

<img src="docs/logo.svg" width="96" alt="Crocport logo">

# Crocport

A Windows desktop app for sending files with [croc](https://github.com/schollz/croc). Written in Rust with Tauri.

<br>

<img src="docs/home.jpg" width="820" alt="Crocport home screen">

</div>

<br>

## What it does

You drop files or a folder into the window. Crocport gives you a short code. The other person types the code into Crocport (or into the plain `croc` command) and the files arrive. No account, no upload to a server of mine. The transfer is end to end encrypted by croc.

- **Folders and many files** are packed into one archive before sending and unpacked on arrival, because thousands of small files are slow to send one by one. You can turn packing off in Settings.
- **Live transfers** show progress, speed, time left and the current step.
- **Profiles** keep their own display name, handle, avatar, download folder, theme, accent, people and history.
- **People** are remembered from the handle that a sender's code carries. They are local labels, not verified identities.
- **Updates** for Crocport and for the croc binary. Downloads come from the official GitHub releases and croc is checked against its published checksum.
- **Self-test** in the Developer page sends a small file to your own PC through the relay and checks that it arrives intact.

## Themes

Five themes (Obsidian, Graphite, Paper, Acrylic, Aurora) and eight accent colors plus a color picker. Acrylic uses the Windows window blur, so your desktop shows through. The look is saved per profile.

<table>
<tr>
<td><img src="docs/sending-aurora.jpg" alt="Sending a file in the Aurora theme"></td>
<td><img src="docs/profile-acrylic.jpg" alt="Profile page in the Acrylic theme"></td>
</tr>
<tr>
<td align="center"><sub>Sending, Aurora theme</sub></td>
<td align="center"><sub>Profile, Acrylic theme</sub></td>
</tr>
</table>

<img src="docs/activity-paper.jpg" width="820" alt="Activity list in the Paper theme">

## Install

Download `Crocport-Setup-2.0.0.exe` from the [Releases](https://github.com/B1progame/crocport/releases) page and run it. The installer is about 4 MB.

You need Windows 10 or 11. Crocport uses the Edge WebView2 runtime, which Windows 11 already includes. The installer tells you if it is missing.

Memory use is around 300 MB while the app is open. Most of that is WebView2, not Crocport's own code.

## Use it

- **Send:** drop something into the window, press *Create code & send*, give the code to the other person.
- **Receive:** paste the code, press *Receive*.

Codes work once. The sender has to keep Crocport open until the transfer finishes.

## Build from source

You need Rust and, for the installer, [Inno Setup](https://jrsoftware.org/isinfo.php) and Python with Pillow.

```powershell
cargo build --release
python tools\make_icons.py
python tools\make_installer_art.py
ISCC installer\Crocport.iss
```

The exe is `target\release\crocport.exe`. If you build into another folder, pass it to the installer script: `ISCC /DSourceExe="C:\path\crocport.exe" installer\Crocport.iss`.

To work on the interface without building Rust, serve the `ui` folder with the mock backend:

```powershell
python tools\serve.py
```

Then open `http://localhost:5199/index.html#page=home`. The hash accepts `theme`, `accent`, `page` and `act` (`send`, `sending`, `receiving`), for example `#theme=aurora&accent=ff7cc5&page=settings`.

## Code layout

```
src/main.rs       commands, app state, window effects
src/croc.rs       find, verify, download and update the croc binary
src/transfer.rs   send and receive, output parsing, packing
src/store.rs      settings, profiles, history (JSON files)
src/update.rs     update check against GitHub releases
ui/               HTML, CSS and JavaScript, no framework and no build step
```

## From CrocDrop

Crocport replaces the Python app CrocDrop. The Python code is still in the git history, last at [commit `ccb9195`](https://github.com/B1progame/crocport/tree/ccb9195). CrocDrop's built-in updater finds Crocport releases. To bring your profiles over, use *Import from CrocDrop* on the Profile page. Crocport does not need 7-Zip.

## About

Made by B1progame, also known as BENJI. [GitHub profile](https://github.com/B1progame).

## License

MIT. Transfers are done by [croc](https://github.com/schollz/croc), written by Zack Scholl.
