# Zen Tweaks

A [Sine](https://github.com/CosmoCreeper/Sine) mod for [Zen Browser](https://zen-browser.app) that collects many small tweaks in one place. Every tweak is its own section with its own on/off setting, so you only get what you switch on.

Colors always come from Zen's own CSS variables, so Zen Tweaks follows whatever theme or color mod you use.

## Tweaks

| # | Tweak | What it does | Needs JS |
|---|-------|--------------|----------|
| 1 | Caret | Urlbar and text-field caret: accent color, glide between characters, selectable shape and thickness | Yes |
| 2 | Ctrl+Tab switcher | Tab switcher shown while Ctrl is held, in a list style or a cards style | Yes |

### 1. Caret

Settings: on/off, shape (line, block, underline, outline), thickness, color source and glide time.

Works in the urlbar (including the floating urlbar), the tab rename field, the find bar, bookmark and library search fields, and other single-line fields. Number, password and textarea fields keep the native caret, because their caret position can't be measured from the text.

### 2. Ctrl+Tab switcher

Hold Ctrl and press Tab to open a switcher with tab previews. It lists only tabs that are loaded, so unopened essentials and asleep tabs are left out.

Settings:

- **Switcher:** off (native Ctrl+Tab) or on. Off by default.
- **Style:** a compact list with a wide preview on the right, or horizontal cards.
- **Animations:** full, reduced or off. Your system's reduced-motion setting is respected too.
- **Tab order:** recently used first, or tab strip order.

Keys while Ctrl is held:

| Key | List style | Cards style |
|-----|-----------|-------------|
| Tab / Shift+Tab | next / previous | next / previous |
| Down / Up arrow | next / previous | |
| Right / Left arrow | | next / previous |
| Home / End | first / last | first / last |
| Enter or release Ctrl | switch to the selected tab | switch to the selected tab |
| Esc | cancel | cancel |

The mouse works too: hover to select, click to switch, wheel to step, click outside to cancel. A quick Ctrl+Tab tap switches tabs without showing the panel.

If another mod also replaces Ctrl+Tab, turn it off first. Two of them will fight over the shortcut.

## Install

1. In Sine's settings, install the mod by entering `<your-username>/Zen-Tweaks`.
2. Because this mod contains JavaScript, Sine's setting that allows JS from unofficial sources must be on.
3. Open the mod's settings in Sine and switch on the tweaks you want.

After updating, if a new setting doesn't appear, remove the mod in Sine and add it again. Sine keeps a copy of `preferences.json` from the installed version.

## Files

| File | Purpose |
|------|---------|
| `theme.json` | Mod manifest: name, version, the CSS file and the scripts to run |
| `preferences.json` | Settings shown in Sine (dropdowns, with separators between tweaks) |
| `chrome.css` | All styling. One numbered section per tweak. Sine loads only this file for CSS |
| `zen-tweaks-<tweak>.uc.js` | One script per tweak that needs JavaScript |
| `README.md` | This file |
| `LICENSE` | MIT |

## Naming convention

Everything is prefixed `zen-tweaks-<tweak>-<setting>`: preference names, CSS variables, element ids and CSS classes. This keeps tweaks from colliding with each other or with other mods. Every tweak gets an on/off dropdown as its first setting.

## How settings reach the code

- Each setting is a real preference in `about:config`, named exactly like its `property` in `preferences.json`. Dropdown values are strings.
- Sine also puts each setting on the mod's theme element as an attribute, so CSS can match it with `:root:has([zen-tweaks-<tweak>-<setting>="value"])`. Changes apply live, with no restart.
- Scripts read settings either with `Services.prefs.getStringPref(...)` or by reading CSS variables with `getComputedStyle`.

## Adding a new tweak

Follow these steps in order. Replace `<tweak>` with the tweak's short name.

1. **Pick the prefix.** All names start with `zen-tweaks-<tweak>-`.
2. **`preferences.json`:** add a `separator` with the tweak's name, then an on/off dropdown named `zen-tweaks-<tweak>-enabled` as the first setting, then the tweak's other dropdowns. Give every setting a `defaultValue`. Use dropdowns until another type is confirmed to work.
3. **`chrome.css`:** add the next numbered section. Put every rule for the tweak in `chrome.css`; Sine ignores other CSS files in the repo.
   - Defaults on `:root` as `--zen-tweaks-<tweak>-<setting>`.
   - One `:root:has([zen-tweaks-<tweak>-<setting>="value"])` rule per option.
   - The off switch last in the section.
4. **Colors:** use only Zen's variables (for example `--zen-primary-color`, `--zen-colors-primary`, `--zen-colors-border`) with a neutral fallback such as `currentColor`. Never hard-code a color or a named palette.
5. **JavaScript only if CSS can't do it.** If needed:
   - Create `zen-tweaks-<tweak>.uc.js` with the `==UserScript==` header and `@include main`.
   - List it in `theme.json` under `scripts` with `"include": ["chrome://browser/content/browser.xhtml"]`.
   - Keep it isolated. Guard against loading twice, clean up on window unload, and fail safe so the native behavior stays if the script throws.
   - Read settings with `Services.prefs` or CSS variables.
6. **Selectors:** never guess class names, ids or variables. Check them in the Browser Toolbox (Ctrl+Shift+Alt+I, with `devtools.chrome.enabled` and `devtools.debugger.remote-enabled` on in `about:config`).
7. **Docs and version:** add the tweak to the table above, and bump `version` and `updatedAt` in `theme.json`.
8. **Publish and test:** push to GitHub, then in Sine remove and re-add the mod so new settings and files are picked up. Check that the settings appear and that a changed setting applies live.

## Notes

- Windows is the tested platform.
- Zen's internals change between versions. Tweaks that touch Zen elements or scripts may need adjusting after a Zen update.

## License

MIT. See `LICENSE`.
