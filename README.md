# Facet · PoE2 item inspector

Independent Windows 10/11 desktop companion. M1 implements offline inspection of one manually copied English item. No affiliation with Grinding Gear Games.

## Development

Use Node.js 22.14+ and npm with access to the npm registry and Electron binary downloads. From the project root in PowerShell run

```powershell
npm.cmd install
npm.cmd test
npm.cmd run dev
```

Dev performs a full build and launches Electron against local files. Quit from the tray and rerun after editing. Use `npm.cmd run build` for strict TypeScript checks and Vite bundling into dist, then `npm.cmd start` to launch the existing build. No installer is produced. The first successful install should generate package-lock.json. Commit it for reproducible installs.

The parser, capture and shortcut tests also run without dependencies via `node --experimental-strip-types --test tests/*.test.mjs`. Node 22 may print experimental type stripping warnings.

## Inspect an item

1. Open the game in windowed or borderless mode. Hover an item and press Ctrl+C yourself.
2. Press **Ctrl+Shift+I** or use **Inspect clipboard** in the panel or tray. This global shortcut works outside the game too. Each request reads text once. Opening the panel alone does not read anything.
3. Alternatively choose **Paste text**, paste manually and select **Inspect text**. Use **Original text** to check uncertain results.
4. Drag the title bar or resize the panel. **Hotkey** changes the global shortcut. A conflict keeps the previous working shortcut. Esc while focused or the close button hides the panel. Click the tray icon to reopen. **Clear** removes the displayed item. Quit via the tray.

Only the shortcut is intentionally saved in shortcut.txt under Electron's userData folder (normally %APPDATA%\facet-inspector). Hide retains the current view in memory. No telemetry, account access, game automation or market requests.

## Milestone status

- **M1 implemented, desktop validation pending.** Single always-on-top panel, tray, configurable shortcut, isolated preload, manual inputs, parser and inspector. Try example item → Price shows fictional fixture data. Imported items have no valuation. Craft is unavailable.
- **M2 and beyond deferred.** No live prices, matching, valuation engine, crafting logic or packaging. See [the plan](PoE2_Overlay_Research_and_Development_Plan.md) and [development rules](AGENTS.md).

Fixtures are synthetic. Input is limited to 32,768 UTF-16 code units. Unmarked modifiers are heuristic. Numeric tokens may include bounds. Unknown lines can include descriptions and new patch formats. No complete base dictionary, localization or tier resolution. Verify against original text before relying on a field.

## Windows acceptance checks still required

- Run a clean install and full build. Launch twice and confirm one panel. Verify tray show/hide/quit, Esc, focus return and shortcut release on exit.
- Test shortcut persistence after restart and conflict with an occupied combination. Confirm launch, show and settings never import clipboard text.
- Compare clipboard and paste with real English samples. Check malformed text, Clear, unknown fields and demo-only prices.
- Check resize, multi-monitor positioning, DPI scaling and always-on-top behavior over borderless and windowed PoE2. Exclusive fullscreen is unverified.
