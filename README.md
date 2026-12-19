# Zen Tweaks

A growing collection of small, switchable tweaks for [Zen Browser](https://zen-browser.app), packaged as a [Sine](https://github.com/sineorg/sine) mod. Each tweak has its own settings and its own on/off switch, so you only get what you turn on.

## Tweaks

### 1. Caret
A custom text caret for every single-line text field in the browser (urlbar, find bar, tab rename, library search, bookmark name, and others), including fields inside popup panels.

- **Glides** smoothly between characters
- **Shape:** Line (default), Block, Underline or Outline
- **Thickness:** 1px to 8px
- **Color:** Zen accent color (default), the field's text color, or a custom color
- **On/Off** switch. If the script fails or is off, the native caret stays.

## Install

1. In Zen, open Sine's settings and turn on the option that allows installing JavaScript from unofficial sources. This mod needs it for the caret.
2. Enter `https://github.com/Zain3967/Zen-Tweaks` in Sine's install box.
3. Restart Zen. If nothing changes, clear the startup cache from `about:support`.

## Settings

| Setting | Options | Default |
|---|---|---|
| Caret: Custom caret | On, Off | On |
| Caret: Shape | Line, Block, Underline, Outline | Line |
| Caret: Thickness | 1px to 8px | 2px |
| Caret: Color | Zen accent color, Text color, Custom | Zen accent color |
| Caret: Glide speed | Off, Fast, Normal, Slow, Floaty | Normal |

Thickness applies to the Line shape, and to the underline and outline strokes.

### Custom caret color

Colors are never hard-coded in this mod. To use a custom color, choose **Custom** in the Color setting and define this variable in your own `chrome.css` (in your profile's `chrome` folder, for example `%APPDATA%\zen\Profiles\<profile>\chrome`):

```css
:root {
    --zen-tweaks-caret-custom-color: /* any CSS color, or one of Zen's variables */;
}
```

If the variable isn't defined, the Custom option falls back to the Zen accent color.

## Adding a new tweak

Every tweak follows the same layout, so they can't collide with each other or with other mods. Pick a short tweak name, for example `hover`, and use it as a prefix everywhere.

1. **Settings** go in `preferences.json`. Name each entry `zen-tweaks-<tweak>-<setting>`, and give the label a `<Tweak>: ` prefix. Add an `on`/`off` dropdown first, so the tweak can be switched off. Only `"type": "dropdown"` has been confirmed to work.
2. **Styles** go in `chrome.css`. Copy the caret section's layout:
   - defaults on `:root` as `--zen-tweaks-<tweak>-<setting>`
   - one `:root:has([zen-tweaks-<tweak>-<setting>="value"])` rule per option, because CSS can't pass an attribute into a variable
   - the off switch last in the section, so it wins
   - add the tweak to the list at the top of the file
3. **Script (only if CSS can't do it)** goes in `zen-tweaks-<tweak>.uc.js`. Add an entry for it under `scripts` in `theme.json`, copying the caret's entry. A separate file per tweak means one failing script can't break the others. Read settings from the CSS variables with `getComputedStyle(document.documentElement)`, and make sure the native behavior stays if the script doesn't run.
4. **Colors** come from Zen's CSS variables only (for example `--zen-primary-color`). Never hard-code a color or palette.
5. Bump `version` and `updatedAt` in `theme.json`, and add the tweak to this README.

## Troubleshooting

Run these in the Browser Toolbox console (Ctrl+Shift+Alt+I, after enabling `devtools.chrome.enabled` and `devtools.debugger.remote-enabled` in `about:config`).

Check that the settings reach the page (each mod setting should show up as an attribute):

```js
[...document.querySelectorAll('[id^="theme-"]')].map(e => e.id + " " + e.getAttributeNames().join(", "))
```

Check that the caret script is running (should print `true`):

```js
window.__zenTweaksCaret
```

Check which field has focus and what its caret color is (click into the field within 5 seconds):

```js
setTimeout(()=>{let e=document.activeElement;while(e?.shadowRoot?.activeElement)e=e.shadowRoot.activeElement;console.log(e.localName+(e.id?"#"+e.id:""),getComputedStyle(e).caretColor)},5000)
```

## Known limits

- **Native caret fields:** number fields, password fields and multi-line text areas keep the native caret, because their caret position can't be measured from the text. They still get the accent (or chosen) color from the root rule.
- **Text layout:** right-to-left text and centered or right-aligned fields keep the native caret.
- **Web pages:** the caret doesn't affect text fields on web pages. Their caret thickness can be changed with the `ui.caretWidth` pref in `about:config`, which is global.
- **Popups:** fields inside popups use a caret placed inside the popup. If a popup refuses to render it, the native caret stays for that popup.
- **Updates:** the script depends on Zen keeping ordinary `input` fields. Zen updates can break individual tweaks, so check this README's troubleshooting commands if something stops working.

## License

Choose a license and add a `LICENSE` file.
