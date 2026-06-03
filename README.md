# Video Speed Controller

Control the playback speed of any HTML5 video on any webpage. Supports YouTube, Vimeo, Twitch, streaming services, and embedded videos across all sites.

## Features

- **HUD overlay** — Adjust speed directly on the video via a sleek badge with − / + buttons
- **Drag to reposition** — Move the HUD to any corner of the video
- **Preset speeds** — 11 one-click presets from 0.25× to 4×
- **Custom speed** — Enter any value from 0.1× to 16×
- **Keyboard shortcuts** — D (increase), S (decrease), R (reset), Z (slow-motion 0.25×), X (fast-forward 2×)
- **Per-domain speed memory** — Optionally remember your preferred speed per website
- **Configurable step size** — Choose 0.1×, 0.25×, or 0.5× increments
- **i18n** — Fully localised into 52 languages
- **Accessible** — ARIA labels, keyboard navigation, RTL support, screen-reader friendly
- **Dark theme popup** — 340px popup with a modern dark UI

## Permission Justifications

The extension requests only the minimum permissions necessary to function:

| Permission | Reason |
|---|---|
| `storage` | Saves user preferences locally: step size, remembered speeds per domain, HUD corner positions, keyboard bindings, and toggle state. All data stays on-device in `chrome.storage.local`. |
| `activeTab` | Allows the popup to communicate with the content script in the currently active tab (sending speed changes and querying video status). Only activated when the user clicks the extension icon. |
| `tabs` | Required by the background service worker to (a) query the active tab when the popup opens, and (b) listen for tab URL updates so it can re-apply a remembered per-domain speed after a page loads (`chrome.tabs.onUpdated`). |
| `scripting` | Declared for Manifest V3 compliance. Enables potential future programmatic script injection. The current extension relies on statically declared `content_scripts` in `manifest.json`. |
| `<all_urls>` host permission | Needed to inject the content script and HUD CSS into every webpage where HTML5 `<video>` elements may appear, including embedded videos in cross-origin iframes. Without this, the extension could not work on arbitrary sites. |

**No data is collected, transmitted, or sent to any server.** All stored data is local to the user's browser and can be cleared at any time via `chrome.storage.local`.

## Chrome Web Store Description

> **Control the speed of any HTML5 video on any website.**
>
> Video Speed Controller adds a clean, draggable speed-control badge to every video on the web. Hover over a video to reveal the HUD, then click − or + to adjust playback speed in real time.
>
> **One-click presets** — Quickly switch between 0.25×, 0.5×, 0.75×, 1×, 1.25×, 1.5×, 1.75×, 2×, 2.5×, 3×, and 4×.
>
> **Custom speed** — Type any speed between 0.1× and 16× for fine-grained control.
>
> **Keyboard shortcuts** — Use D/S to nudge speed up/down, R to reset, Z for slow motion, X for fast forward. Customisable in settings.
>
> **Remember speed per domain** — Optional toggle that keeps your preferred speed for each website across visits.
>
> **Draggable HUD** — Click and drag the speed readout to reposition the badge to any corner of the video. Position is remembered per domain.
>
> **Works everywhere** — Supports YouTube, Vimeo, Twitch, Netflix, Coursera, and any site using HTML5 `<video>` elements, including embedded players in iframes.
>
> **Accessible & internationalised** — Full ARIA labelling, keyboard operability, RTL language support, and translations in 52 languages.
>
> **Privacy-first** — No data collection, no analytics, no external servers. All preferences are stored locally in your browser.
>
> Video Speed Controller is open source and free.

## Installation

1. Download from the Chrome Web Store, or
2. Clone this repo and load as an unpacked extension at `chrome://extensions` (Developer Mode).

## Directory Layout

```
video-speed-controller/
├── manifest.json          # Extension manifest (MV3)
├── background.js          # Service worker: defaults init, per-domain speed restore
├── content.js             # Content script: video detection, HUD, keyboard shortcuts
├── hud.css                # HUD overlay styles (namespaced .vsc-*)
├── popup.html             # Popup shell
├── popup.css              # Popup theme (340px, dark)
├── popup.js               # Popup logic: presets, custom speed, settings
├── _locales/              # 52 language translations
│   ├── en/messages.json
│   └── ...
├── icons/                 # Extension icons (16, 32, 48, 128 px)
├── README.md
└── privacy-policy.html
```

## Keyboard Shortcuts

| Key | Action |
|---|---|
| `D` | Increase speed by step size |
| `S` | Decrease speed by step size |
| `R` | Reset to 1× |
| `Z` | Slow motion (0.25×) |
| `X` | Fast forward (2×) |

Shortcuts only activate when no input/textarea/select is focused, and modifiers (Ctrl, Meta, Alt) are not pressed.

## Building / Contributing

1. Ensure icons exist in `icons/` (16, 32, 48, 128 PNG).
2. Load the folder as an unpacked extension in Chrome.
3. For new translations, copy `_locales/en/messages.json` into a new language folder and translate the `message` fields only.

## License

MIT
