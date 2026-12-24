# OpenCap

[![Buy me a coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-PayPal-ffdd00?logo=paypal&logoColor=black&style=for-the-badge)](https://paypal.me/NicolasDEROUSSEAUX)

[![Platform: Windows](https://img.shields.io/badge/Platform-Windows%2010%20%2F%2011-0078D6?logo=windows&logoColor=white)](#)
[![Version](https://img.shields.io/github/v/release/Verolelb/OpenCap?label=Latest%20release)](https://github.com/Verolelb/OpenCap/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/Verolelb/OpenCap/total)](https://github.com/Verolelb/OpenCap/releases)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)

**OpenCap is a fast, elegant screenshot, screen-recording and annotation suite for Windows.** It stays discreetly in the notification area (system tray), starts with Windows, and answers a single keyboard shortcut: capture a region, annotate it in a full editor, record a video, pick a color, measure pixels or draw on the screen.

> **Windows only** — OpenCap is built for Windows 10 and Windows 11 (64-bit).

## Screenshots

| Home window | Image editor |
| --- | --- |
| ![OpenCap home window](assets/screenshot.png) | ![OpenCap image editor](assets/screenshot-editor.png) |

![OpenCap settings](assets/screenshot-settings.png)

## Features

### Capture
- **Region** — drag to outline any area of the screen. Fast: the screen is grabbed while the overlay is built, so the overlay appears almost instantly.
- **Full screen** — captures the whole screen where the mouse is.
- **Window** — pick an open window from a thumbnail grid.
- **Fixed region** — a frame of fixed size (configurable in Settings) that you move and click.
- **Freehand** — draw a free shape around the area to keep (transparent PNG).
- **Repeat last capture** — redoes the previous capture with the same frame.
- **Capture delay** (0–10 seconds) to prepare the screen.

### Video recording
- **Video** — records the screen or a region you select to a video file in the captures folder (`Video_date_time.mp4` or `.webm`).
- After you select the area, a small control bar opens in a **ready** state. Recording starts only when you press the red **Record** button.
- **Video in a fixed region** — a frame of fixed size (configured in Settings) that you move, then click to start. Card **Video (fixed region)** on the home window or `Ctrl + Alt + Shift + V`.
- **Coloured frame** — the area being recorded is outlined on screen: violet before recording, red while recording, amber when paused, with its size at the top-left. The frame lets clicks pass through and is **not captured in the video** (the control bar is hidden from the capture too).
- A **3-second countdown** (3, 2, 1) shows over the selected area, then recording begins.
- **Pause / Resume**, **Stop and save**, or **discard** the recording from the control bar. The bar can be moved anywhere on the screen.
- Choose the format in **Settings → Video format**: **MP4 (H.264)** (default) or **WebM (VP9)**. If MP4 is not available on the machine, OpenCap falls back to WebM automatically.
- **Sound** — the microphone (your voice) and the **computer sound** (what comes out of your speakers: browser, music, apps) are recorded with the video and mixed together. Both are on by default and can be switched in **Settings** (**Record microphone**, **Record computer sound**) or with the microphone and speaker buttons in the recording bar before you start. If a source is unavailable, the video records without it. Output: MP4 (AAC) or WebM (Opus). In **Settings**, **Webcam source** and **Microphone source** let you pick which camera and which microphone are used (system default by default); if the chosen device is unplugged, OpenCap falls back to the default device.
- **Optional webcam overlay** — turn on **Settings → Overlay webcam**, or click the camera button in the recording bar. A small live preview appears (bottom-left of the area by default): drag it anywhere you want. The webcam is added to the video at that exact place and size, mirrored, with rounded corners and a light border. The preview stays visible on screen during the countdown and the whole recording; it is not captured by the screen recording, so the webcam appears once in the video. Its position is remembered for next time. Off by default; if no camera is available, the video records without it.
- A notification confirms the save: click it to show the file in Explorer.

### Audio capture
- **Audio** — captures the **computer sound** (what comes out of your speakers: browser, music, apps) to an audio file in the captures folder (`Audio_date_time.wav` or `.mp3`). No microphone, no video.
- Card **Audio** on the home window or **Capture the screen sound** in the tray menu opens a small control bar: choose **WAV** or **MP3** (the choice is remembered), press **Record**, then **Stop and save**.
- WAV is uncompressed 16-bit stereo; MP3 is encoded at 192 kbps. A notification confirms the save: click it to show the file in Explorer.
- If no sound output is available, the bar shows that the sound could not be captured and closes.

### After capture
Choose what happens next: open in the **editor**, copy to the **clipboard**, **save** a PNG/JPEG automatically (named `Capture_date_time`), or **save + copy**. You can also choose whether OpenCap comes back on screen or stays in the notification area after a capture.

### Image editor
A complete annotation editor with tabs, layers and history.
- **Tabs** — each capture opens in its own tab (**Capture 1**, **Capture 2**, ...). Click a tab to switch, click its **×** to close it. Every tab keeps its own image, drawings, undo history, zoom and saved file. **Open** adds a new tab; closing the last tab starts a fresh blank tab.
- **Select and move** — the pointer tool selects any drawn element as its own layer: click to highlight it (dashed outline), drag to move it, Shift locks the move to one axis. Click empty space to deselect.
- **Draw and annotate** — pen, highlighter, line, arrow, rectangle, ellipse, text and numbered step stamps.
- **Text options** — choose from 12 fonts and a size from 6 to 300 px. Changing the font or size after typing updates the text already placed.
- **Fill option** — rectangles and ellipses can be transparent or filled, with a separate fill color. Turning **Filled** on or off, or changing the fill color, also applies to the last shape already drawn.
- **Hide sensitive information** — mosaic and blur tools.
- **Transform** — crop, rotate left/right, flip horizontally/vertically, grayscale, invert.
- **History and view** — undo/redo, zoom in/out, fit to window, thickness control and color palette.
- **File actions** — open, copy the image, save, save as (PNG or JPEG), show in folder.
- **Right-click context menu** — copy the image, save, save as, open, undo/redo, fit to window.
- **Maximize / Restore** button in the editor title bar.

### Built-in tools
- **Color picker** (pipette) with magnifier, HEX/RGB readout and click-to-copy.
- **Live magnifier** following the mouse, with pixel color and coordinates.
- **Ruler / guides** with pixel and centimeter measurements.
- **Whiteboard** to draw over the screen during presentations.

### Comfort
- **11 interface languages**: Français, English, Deutsch, Español, Italiano, Português, Nederlands, Polski, Русский, 简体中文, 日本語. OpenCap follows the Windows display language automatically; switch with the discreet globe button in the top-right of the home window or in **Settings → Language**.
- **Lives in the notification area** (Windows 11 app icons group, the panel opened by the chevron at the bottom-right), with a full right-click menu.
- Closing any OpenCap window (**X**, `Alt+F4`, taskbar Close) does **not** quit the app: it keeps running in the notification area. Click the tray icon to reopen it; use **Right click → Quit** to really exit.
- **Starts with Windows** (visible and togglable in Settings and on the home screen).
- **Assignable global shortcuts** for every capture mode and tool (13 shortcuts).
- **Transparent updates** from GitHub Releases: when OpenCap opens (and every 6 hours) it checks silently in the background. At startup, a small panel at the top of the home window shows **Checking for updates…** while it runs, then **OpenCap is up to date** for a few seconds. If an update exists, the panel shows the download progress, then **Restart now / Later**. The update also installs automatically the next time you close the app.
- A discreet **Buy me a coffee** link at the bottom of the home window (not shown on capture overlays).

## Download

Get the latest version from the [Releases page](https://github.com/Verolelb/OpenCap/releases/latest):

| File | Description |
| --- | --- |
| `OpenCap-Setup-<version>.exe` | **Recommended.** Installer with Start Menu shortcut, Desktop shortcut, uninstaller and automatic updates. |
| `OpenCap-Portable-<version>.exe` | Portable single-file version. No installation. Tells you when a new version is available. |

Windows SmartScreen may show a warning because the builds are not code-signed. Click **More info → Run anyway**.

## Automatic updates

The installed version checks GitHub Releases in the background when OpenCap opens (and every 6 hours). Nothing interrupts you and no window takes focus. At startup, a small panel at the top of the home window shows **Checking for updates…** while the check runs, then **OpenCap is up to date** for a few seconds. Later checks run silently. When an update exists, the panel shows the download progress and **Restart now / Later** once the update is ready. **Later** hides the panel for that version. The update also installs automatically the next time you close the app.

You can also click **Settings → Check for updates**.

The portable version does not replace itself; it shows a notification and a **Download** button in the panel that opens the latest release page.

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

During capture: **left click** confirms (single click in Region mode captures the whole screen), **Esc** or **right click** cancels.

## Build from source

Requirements: Windows, [Node.js](https://nodejs.org/) 20 or newer.

```bash
git clone https://github.com/Verolelb/OpenCap.git
cd OpenCap
npm install
npm start          # run in development
npm run build      # build installer + portable exe into dist/
```

Each release contains:

- `OpenCap-Setup-<version>.exe` — installer
- `OpenCap-Setup-<version>.exe.blockmap` — update data
- `OpenCap-Portable-<version>.exe` — portable version
- `latest.yml` — update metadata used by the automatic updater

## Credits

Created by [Verolelb](https://github.com/Verolelb). If OpenCap saves you time, you can [buy me a coffee](https://paypal.me/NicolasDEROUSSEAUX).

## License

OpenCap is **free software** under the [GNU General Public License v3.0](LICENSE) © Verolelb.

You can use it, modify it and share it. If you share a modified version, you must keep it under the GPLv3 and make its source code available. Nobody can turn OpenCap, or a version derived from it, into a closed or paid-only product.
