# OpenCap

[![Ko-fi](https://img.shields.io/badge/Ko--fi-Support%20me-72a4f2?logo=kofi&logoColor=white&style=for-the-badge)](https://ko-fi.com/Y1S32DARR7)

[![Platform: Windows](https://img.shields.io/badge/Platform-Windows%2010%20%2F%2011-0078D6?logo=windows&logoColor=white)](#)
[![Version](https://img.shields.io/github/v/release/Verolelb/OpenCap?label=Latest%20release)](https://github.com/Verolelb/OpenCap/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/Verolelb/OpenCap/total)](https://github.com/Verolelb/OpenCap/releases)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)

**OpenCap is a fast, elegant screenshot, screen-recording and annotation suite for Windows.** It lives discreetly in the notification area (system tray), starts with Windows, and answers a single keyboard shortcut.

One key press captures a region, a window or the whole screen, opens it in a full annotation editor, records a video with your webcam and sound, saves the sound of your screen as WAV or MP3, picks a color, measures pixels or turns the screen into a whiteboard.

> **Windows only** — OpenCap is built for Windows 10 and Windows 11 (64-bit).

## Screenshots

![OpenCap home window](assets/screenshot.png)

| Image editor | Settings |
| --- | --- |
| ![OpenCap image editor](assets/screenshot-editor.png) | ![OpenCap settings](assets/screenshot-settings.png) |

## Features

### Capture
- **Region** — drag to outline any area of the screen. The screen is grabbed while the overlay is built, so the overlay appears almost instantly.
- **Full screen** — captures the whole screen where the mouse is.
- **Window** — pick an open window from a thumbnail grid.
- **Fixed region** — a frame of fixed size (set in Settings) that you move and click.
- **Freehand** — draw a free shape around the area to keep (transparent PNG).
- **Repeat last capture** — redoes the previous capture with the same frame.
- **Capture delay** (0–10 seconds) to prepare the screen.

During a capture: **left click** confirms (a single click in Region mode captures the whole screen), **Esc** or **right click** cancels.

### Video recording
- **Video** — records the screen or a selected region to `Video_date_time.mp4` or `.webm` in the captures folder.
- The control bar opens in a **ready** state. Recording starts when you press the red **Record** button, after a **3-second countdown** (3, 2, 1) shown over the area.
- **Video (fixed region)** — a frame of fixed size (set in Settings) that you move, then click to start.
- **Pause / Resume**, **Stop and save** or **discard** from the movable control bar.
- **Coloured frame** — the recorded area is outlined on screen: violet before recording, red while recording, amber when paused, with its size at the top-left. Clicks pass through it, and neither the frame nor the control bar appear in the video.
- **Format** — **MP4 (H.264)** (default) or **WebM (VP9)** in **Settings → Video format**. If MP4 is not available on the machine, OpenCap falls back to WebM automatically.
- **Sound** — the microphone (your voice) and the **computer sound** (what comes out of your speakers: browser, music, apps) are mixed into the video. Both are on by default and can be switched in **Settings** or with the microphone and speaker buttons in the recording bar before you start. If one source is unavailable, the video records without it. Output: MP4 (AAC) or WebM (Opus).
- **Webcam overlay** (optional) — turn on **Settings → Overlay webcam** or click the camera button in the recording bar. A small live preview appears (bottom-left of the area by default): drag it anywhere you want. The webcam is added to the video at that exact place and size, mirrored, with rounded corners and a light border. The preview stays visible during the countdown and the whole recording; it is not captured by the screen recording, so the webcam appears once in the video. Its position is remembered for next time.
- **Devices** — choose the **Webcam source** and **Microphone source** in Settings. If a chosen device is unplugged, OpenCap falls back to the default device.
- **Steady 30 fps** — the video keeps its own 30 fps rate, drawn on the graphics card, whatever the camera or screen rate.
- A notification confirms the save: click it to show the file in Explorer.

### Audio capture
![OpenCap audio capture bar](assets/screenshot-audio.png)

- **Audio** — records the **computer sound** (what comes out of your speakers: browser, music, apps) and/or the **microphone** (your voice) to `Audio_date_time.wav` or `.mp3` in the captures folder. No video.
- Open the card **Audio** on the home window or **Capture the screen sound** in the tray menu: a small control bar appears.
- **Sources** — use the microphone and speaker buttons in the bar before you start: computer sound only (default), microphone only, or both mixed together. At least one source always stays on, and the choice is remembered. If one source is unavailable, the other one still records.
- Choose **WAV** (16-bit stereo, uncompressed) or **MP3** (192 kbps, encoded on the fly). The choice is remembered.
- Press the red **Record** button, then **Stop and save**. Closing the bar during a recording discards it.
- A notification confirms the save: click it to show the file in Explorer.

### Image editor
A full annotation editor with tabs, layers and history.
- **Tabs** — each capture opens in its own tab (**Capture 1**, **Capture 2**, …). Click a tab to switch, click its **×** to close it. Every tab keeps its own image, drawings, undo history, zoom and saved file. **Open** adds a new tab; closing the last tab starts a fresh blank one. Right-click a tab (or right-click in the editor) and choose **Close all captures** to close every open capture at once.
- **Select and move** — the pointer tool selects any drawn element as its own layer: click to highlight it, drag to move it, Shift locks the move to one axis.
- **Draw and annotate** — pen, highlighter, line, arrow, rectangle, ellipse, text and numbered step stamps.
- **Text options** — 12 fonts and a size from 6 to 300 px. Changing the font or size after typing updates the text already placed.
- **Fill option** — rectangles and ellipses can be transparent or filled, with a separate fill color. Turning **Filled** on or off, or changing the fill color, also applies to the last shape already drawn.
- **Recognize text (OCR)** — the **Text (OCR)** button reads the text in the image with the OCR engine built into Windows 10/11, shows it in a panel and copies it with one click (right-click menu entry too).
- **Transform** — crop, rotate left/right, flip horizontally/vertically, grayscale, invert.
- **History and view** — undo/redo, zoom in/out, fit to window, thickness control and color palette.
- **File actions** — open, copy the image, save, save as (PNG or JPEG), show in folder, right-click context menu.
- **Maximize / Restore** button in the editor title bar.

### Built-in tools
- **Color picker** (pipette) with magnifier, HEX/RGB readout and click-to-copy.
- **Live magnifier** following the mouse, with pixel color and coordinates.
- **Ruler / guides** with pixel and centimeter measurements.
- **Whiteboard** to draw over the screen during presentations.
- **Audio** — capture the sound of your screen (see above).

### After capture
Choose what happens next: open in the **editor**, copy to the **clipboard**, **save** a PNG/JPEG automatically (`Capture_date_time`), or **save + copy**. You can also choose whether OpenCap comes back on screen or stays in the notification area after a capture.

### Comfort
- **11 interface languages**: Français, English, Deutsch, Español, Italiano, Português, Nederlands, Polski, Русский, 简体中文, 日本語. OpenCap follows the Windows display language automatically; switch with the globe button at the top-right of the home window or in **Settings → Language**.
- **Lives in the notification area** (Windows 11 app icons group), with a full right-click menu.
- Closing any OpenCap window (**X**, `Alt+F4`, taskbar Close) does **not** quit the app: it keeps running in the notification area. Click the tray icon to reopen it; use **Right click → Quit** to really exit.
- **Starts with Windows**, visible and togglable in Settings and on the home window.
- **Assignable global shortcuts** for every capture mode and tool (13 shortcuts).
- **Automatic updates** from GitHub Releases, with a discreet panel on the home window (see below).
- A discreet **Ko-fi** link at the bottom of the home window.

## Download

Get the latest version from the [Releases page](https://github.com/Verolelb/OpenCap/releases/latest):

| File | Description |
| --- | --- |
| `OpenCap-Setup-<version>.exe` | **Recommended.** Installer with Start Menu shortcut, Desktop shortcut, uninstaller and automatic updates. |
| `OpenCap-Portable-<version>.exe` | Portable single-file version. No installation. Tells you when a new version is available. |

Windows SmartScreen may show a warning because the builds are not code-signed. Click **More info → Run anyway**.

## Default shortcuts

All shortcuts can be changed in **Settings → Keyboard shortcuts**.

| Action | Shortcut |
| --- | --- |
| Capture a region | `Ctrl + Alt + A` |
| Full screen | `Ctrl + Alt + F` |
| Window | `Ctrl + Alt + W` |
| Fixed region | `Ctrl + Alt + X` |
| Freehand | `Ctrl + Alt + G` |
| Repeat last capture | `Ctrl + Alt + R` |
| Record a video | `Ctrl + Alt + V` |
| Video in a fixed region | `Ctrl + Alt + Shift + V` |
| Color picker | `Ctrl + Alt + C` |
| Magnifier | `Ctrl + Alt + M` |
| Ruler / guides | `Ctrl + Alt + L` |
| Whiteboard | `Ctrl + Alt + B` |
| Open OpenCap | `Ctrl + Alt + H` |

The audio capture bar has no shortcut: open it from the **Audio** card on the home window or from the tray menu.

## Automatic updates

The installed version checks GitHub Releases in the background when OpenCap opens, then every 6 hours. Nothing interrupts you and no window takes focus.

- At startup, a small panel at the top of the home window shows **Checking for updates…** while the check runs, then **OpenCap is up to date** for a few seconds.
- When an update exists, the panel shows the download progress, then **Restart now / Later**. **Later** hides the panel for that version.
- The update also installs automatically the next time you close the app.
- The portable version does not replace itself: it shows a notification and a **Download** button in the panel that opens the latest release page.
- You can also click **Settings → Check for updates**.

## Build from source

Requirements: Windows and [Node.js](https://nodejs.org/) 20 or newer.

```bash
git clone https://github.com/Verolelb/OpenCap.git
cd OpenCap
npm install
npm start          # run in development
npm run build      # build the installer and the portable exe into dist/
```

Project layout:

| Path | Content |
| --- | --- |
| `src/main/main.js` | Main process: windows, tray, shortcuts, capture, recording and file writing. |
| `src/main/settings.js` | Settings file, defaults and default shortcuts. |
| `src/main/ocr.js` | Text recognition (OCR) through the OCR engine built into Windows. |
| `src/preload/preload.js` | Safe bridge between the pages and the main process. |
| `src/renderer/pages/` | One file per window: home, overlay, editor, recorder, audio, settings, magnifier, whiteboard… |
| `src/renderer/styles.css` | Styles of all windows. |
| `src/shared/i18n.js` | Translations for the 11 languages. French is the source language. |
| `src/renderer/vendor/` | Third-party code used by the pages (the `lamejs` MP3 encoder). |
| `assets/` | Icons and README screenshots. |

OpenCap uses [Electron](https://www.electronjs.org/) 45 and [electron-builder](https://www.electron.build/) 26. One third-party library is bundled for MP3 encoding: `lamejs` (LGPL), in `src/renderer/vendor/lame.min.js`; it is not modified.

## Releasing a new version

Each release is a GitHub release tagged `v<version>`, built on Windows from the `main` branch:

1. Bump the version in `package.json` and `package-lock.json`:
   ```bash
   npm version <patch|minor|major> --no-git-tag-version
   npm install --package-lock-only
   ```
2. Build the installers:
   ```bash
   npm run build
   ```
3. Commit the change, push `main`, create the tag and push it:
   ```bash
   git add <changed files>
   git commit -m "Short reason of the change (vX.Y.Z)"
   git push origin main
   git tag vX.Y.Z
   git push origin vX.Y.Z
   ```
4. Create a GitHub release on tag `vX.Y.Z`. The notes open with one **New in X.Y.Z** section (what changed for the user), then the feature list, the download table and the licence.
5. Upload the four files from `dist/` to the release:

| File | Role |
| --- | --- |
| `OpenCap-Setup-<version>.exe` | Installer, used by new users and automatic updates. |
| `OpenCap-Setup-<version>.exe.blockmap` | Differential download data for the automatic updater. |
| `OpenCap-Portable-<version>.exe` | Portable version. |
| `latest.yml` | Version and file hashes read by the automatic updater of installed copies. |

Installed copies find the release through `latest.yml`; there is nothing else to publish. Remove the previous release and its tag only when the new one is complete and its four files are uploaded.

## Credits

Created by [Verolelb](https://github.com/Verolelb). If OpenCap saves you time, you can [support me on Ko-fi](https://ko-fi.com/Y1S32DARR7).

## License

OpenCap is **free software** under the [GNU General Public License v3.0](LICENSE) © Verolelb.

You can use it, modify it and share it. If you share a modified version, you must keep it under the GPLv3 and make its source code available. Nobody can turn OpenCap, or a version derived from it, into a closed or paid-only product.
