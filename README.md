# killroy · PoE2 item inspector

Independent Windows 10/11 desktop companion. Inspect one manually copied English item offline, or opt into [market aggregates](#optional-poeninja-aggregates) from a configured backend. No affiliation with Grinding Gear Games.

## Windows x64 private beta

For a local build run `npm.cmd ci` and `npm.cmd run package:win`. Launch `.cache\beta\killroy-win32-x64\killroy.exe`. Keep the whole folder together. Quit before rebuilding. The generated folder is ignored by Git. This is an unsigned local test build with no installer, telemetry or update service. Do not distribute it as a signed release.

Use the tray Diagnostics command for runtime version, display scale, shortcut status and rules version. It does not collect clipboard text. On monitor changes and when shown, the panel fits to the current work area. Physical multi-monitor, DPI and in-game focus checks remain manual.

To remove the app, quit from the tray and remove the generated folder. For a full reset, back up any wanted sales, then remove the killroy profile under %APPDATA%. An old facet-inspector shortcut can still be imported if its original file remains. User records are local unencrypted JSON.

## Quick start on Windows

Open PowerShell in the project folder (the folder containing `package.json`). If you already built killroy, run

```powershell
npm.cmd start
```

For a fresh checkout, install Node.js 22.14+ with npm, then run these commands instead. If startup reports missing dependencies or a missing `dist/apps/desktop/src/main/index.js`, use the same steps.

```powershell
npm.cmd ci
npm.cmd run dev
```

### Try it without the game

1. Select **Try example item**. Look for **Azure Mantle**, item level **78**, quality **15%** and **Corrupted**.
2. Select **Price** to see a fictional example. Select **Clear** to return to the start.
3. Open [the sample item](fixtures/items/example.txt) in a text editor. Press **Ctrl+A**, then **Ctrl+C**. In killroy, click **Inspect clipboard**. The same item should appear. This time **Price** should say **Live pricing unavailable**.
4. With killroy focused, press **Esc** to hide it. Click its diamond icon in the Windows notification area to reopen it. Check hidden icons if needed. To exit completely, right-click the icon and choose **Quit killroy**.

Ready to try a real item? Follow [Inspect an item](#inspect-an-item).

To check advanced modifiers, paste the [synthetic bow](fixtures/items/advanced.txt). In **Item**, the Cinders prefix covers both fire damage and accuracy. The Winter suffix and rune appear separately. The inspector shows the copied header verbatim. It does not validate tiers or decide which numbers are actual rolls.

## Development

Use Node.js 22.14+ and npm with access to the npm registry and Electron binary downloads. From the project root in PowerShell run

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd run test:desktop
npm.cmd start
```

`npm.cmd run dev` performs a full build and launches Electron against local files. Quit from the tray and rerun after editing. Use `npm.cmd run build` for strict TypeScript checks and Vite bundling into dist, then `npm.cmd start` to launch the existing build. No installer is produced. The lockfile pins dependencies. Electron may download its binary on first launch.

The parser, capture and shortcut tests also run without dependencies via `node --experimental-strip-types --test tests/*.test.mjs`. Node 22 may print experimental type stripping warnings.

## Inspect an item

1. Open the game in windowed or borderless mode. Hover an item and press Ctrl+C yourself.
2. Press **Ctrl+Shift+I** or use **Inspect clipboard** in the panel or tray. This global shortcut works outside the game too. Each request reads text once. Opening the panel alone does not read anything.
3. Alternatively choose **Paste text**, paste manually and select **Inspect text**. **Cancel** discards your draft. An oversized paste clears the field so a partial item cannot be inspected. Use **Original text** to check uncertain results.
4. Drag the title bar or resize the panel. **Hotkey** changes the global shortcut. A conflict keeps the previous working shortcut. Esc while focused or the close button hides the panel. Click the tray icon to reopen. **Clear** removes the displayed item. Quit via the tray.

On show, killroy checks whether the panel is still always on top. If the default window level fails, it uses [Electron’s pop-up menu level](https://www.electronjs.org/docs/latest/api/base-window#winsetalwaysontopflag-level-relativelevel), which can place the panel above the Windows taskbar.

The shortcut in shortcut.txt and explicitly recorded sales in sales.json are saved under Electron's userData folder (normally %APPDATA%\killroy). Until you save a new shortcut, killroy can reuse the previous facet-inspector shortcut. Hide retains the current view in memory. No telemetry, account access or game automation. Market requests are off by default.

## Currency and unique observations

In **Price → Manual aggregate**, enter the league and exact variant including state. Add a manually checked aggregate, local observation time, sample count and price per item. Optional rates mean units received per one quoted unit from the same observation. Save to see per-item and stack totals. Five samples and a one-hour freshness window are conservative app defaults. Missing rates stay blank. The session cache holds up to 24 exact matches. Re-enter the league and variant to recall a match. Clear or quit to erase saved observations.

### Optional poe.ninja aggregates

The [poe.ninja economy API](https://poe.ninja/docs/api) supports league discovery, exchange overviews and unique listing aggregates. The desktop app needs a trusted killroy backend. No service is bundled or hosted by default.

**Local development** — Quit any running copy from the tray first. From this checkout with dependencies installed, run

```powershell
npm.cmd run dev:market
```

Enter the project's public HTTPS URL or an operator email when prompted, or supply `KILLROY_CONTACT` in the session. The backend includes the contact in its User-Agent. This command builds the app, starts a backend on a temporary loopback port and launches Electron. Quit from the tray to stop both. No price request runs at startup. Use a shared backend for distribution.

**Using the Price tab**

1. Inspect currency with a stack size or an identified unique with a known base. Choose **Price → Load leagues**.
2. Select your league and the relevant exchange category, then **Check aggregate**. The app remembers the league in memory for up to an hour. Each new lookup needs a click. **Clear**, **Reload leagues** and quitting discard the selection.
3. For uniques, confirm the provider variant and corruption state against the original text. Check rolls, sockets and quality separately.
4. Check the retrieval time, source unit and evidence. Exchange quotes require positive traded volume. Unique quotes require at least five listings. The app hides ambiguous, missing, future or hour-old observations. Retrieval time accounts for HTTP cache age. The underlying market update time can be earlier. Aggregates do not establish sale prices.

Conversions use only rates from that overview. A reference orb converted back into its own unit keeps its exact stack size. If the round trip differs by more than 1%, killroy flags inconsistent rates and hides the quote. This tolerance is an app setting in code for provider rounding.

**Separate backend and packaged desktop**

**Backend setup** — Run the following in a PowerShell session on the backend host with Node.js 22.14+ from this checkout. Enter a contact you authorize the service to send to poe.ninja in its User-Agent. The service listens on `127.0.0.1:8787` by default. Set `PORT` to change it. For multiple users, put a single shared instance behind an HTTPS reverse proxy with access and request limits.

```powershell
$env:KILLROY_CONTACT = Read-Host "Public project HTTPS URL or operator email"
npm.cmd run economy
```

**Desktop setup** — Quit killroy from the tray first. In a separate PowerShell session, enter the trusted HTTPS origin without a path. A local development backend also accepts `http://127.0.0.1:8787`. Run the following after building.

```powershell
$env:KILLROY_ECONOMY_URL = Read-Host "Killroy economy service origin"
npm.cmd start
```

The packaged executable accepts the same environment variable. To go offline, quit and launch from a shell without that variable.

Only the selected league ID and category are sent as query parameters. The backend also sees ordinary connection metadata. Names, clipboard contents, variants, rolls and sales stay on your PC. There is no polling. The demo and rare worksheet never query the service. Manual entry remains available during outages.

The service uses the documented PoE2 economy routes, validates active leagues, limits responses, combines identical requests and caches up to 32 results in memory. It honors cache directives, ETags and Retry-After. A 304 preserves the observation time. Local limits allow two concurrent upstream requests and ten starts per five minutes. Stop the service to clear its cache. Review provider permissions before deployment or distribution.

## Rare price worksheet

Inspect an identified rare with a known base and choose **Price**. Try the [practice bow](fixtures/items/rare-bow.txt) or [practice coat](fixtures/items/rare-armour.txt) without the game. Rare comparisons work offline. The trade button opens the official site for a manual search. The app never fetches individual listings.

1. Enter league, variant and state. Select one currency and the lines that matter for this item. Check category, base and item level against the original text.
2. Choose **Exact** to reproduce the selected values on trade. Alternatively, choose **Ranges** and widen one or more bounds. Each interval must include the original value. The worksheet lists the changes. All other selected values stay exact.
3. Enter one independent listing ID and per-item price per line, for example `listingA 2.5`. Enter when you checked the listings and confirm the matches. Each mode keeps its own listings, time and confirmation. Editing a range clears the range sample. Changing a shared constraint or selected filter, leaving Price or inspecting another item clears both.
4. Review the minimum and maximum asks and the three quartiles. In Exact, **Faster**, **Typical** and **Patient** fill the lower quartile, median and upper quartile respectively. These are uncalibrated asking strategies. A sale and its timing are uncertain. You can edit the amount in either mode. Only **Copy ask** writes the price to the clipboard.

The bow shows 105 physical, 45 elemental and 7.5 chaos DPS. Each uses the mean of the displayed damage endpoints times displayed attacks per second, summing elemental components before multiplication. Copied modifiers are never added again. Unknown, repeated or malformed inputs leave the affected DPS unavailable. These figures describe weapon properties only. They exclude build and skill effects.

Ranges support DPS, attack speed, critical hit chance, armour, evasion, energy shield, block chance, quality and single leading modifier rolls such as life or resistance. Sockets, multi-value lines and rolls that include tier bounds stay exact. Use plain decimal bounds with up to four decimal places. Signed modifier rolls can have negative bounds.

At least five recent asks, a known item level and no unrecognized lines are required. Quartiles use linear interpolation. The worksheet suppresses estimates if an ask is at most one third or at least three times the median, or if the upper quartile exceeds twice the lower quartile. It checks spread before rounding for display. These checks cannot detect coordinated pricing. Evidence labels describe sample size and spread.

Record sale saves up to 200 manually reported transactions, independent of the estimate. Open Local sale history below the inspector to review or delete all entries. Copy sales.json while the app is closed to export. Clear only clears inspection data.

## Craft sandbox

Try fixtures/items/normal.txt. Open Craft, check the game patch and eligibility yourself, then enter a sell-now value and material costs in one currency. Simulate an Orb of Transmutation on Normal equipment or a Regal Orb on Magic equipment. Each step adds one unknown modifier. Enter hypothetical sale values to compare against selling now. Undo or reset the plan. Leaving Craft discards it.

Rules v1 summarize basic rarity changes from the [rarity reference](https://poe2db.tw/us/Rarity). The patch is user-specified and no live patch check is performed. Supported classes are body armours, boots, gloves, helmets, bows, rings, amulets and belts. Special states and unknown lines block simulation. No precise affix pools, probabilities, tier inference or profit guarantees.

## Milestone status

- **M1** Offline item inspection, grouped advanced modifiers, tray and shortcuts. Choose Try example item for fictional prices.
- **M2** Optional caching backend and manual snapshots. On December 27, 2026 the backend and desktop client retrieved live leagues, currency and unique accessories and calculated three currency equivalents for a test stack and a ring. Other categories and real in-game clipboard samples remain unverified. No automatic trading.
- **M3** Manual exact and range comparisons with weapon DPS, defence and modifier filters. No automatic listings or saved worksheets. In-game matching and calibration against real sales remain unverified.
- **M4** Limited simulator and manual scenarios.
- **M5** Local unsigned Windows package and diagnostics. Signing, real-game testing and resource profiling are pending.

See [the plan](PoE2_Overlay_Research_and_Development_Plan.md) and [development rules](AGENTS.md).

Fixtures are synthetic. Input is limited to 32,768 UTF-16 code units. Repeated item level, quality, socket and stack fields are flagged for manual review. The inspector also flags empty modifier headers, malformed number grouping and modifier values outside the safe integer range. It reads English thousands separators and keeps both ends of ranges such as `10-20` and `-5--2`. Unmarked modifiers are heuristic. Unknown lines can include descriptions and new patch formats. No complete base dictionary, localization or tier resolution. Verify against original text before relying on a field.

## Automated Windows checks

The rare worksheet checks cover separate exact and range samples, invalid bounds, resetting on league changes, asking-price selection, a simulated clipboard write and the minimum panel width.

The economy tests use a loopback server and synthetic provider data. The Electron suite runs the development launcher with a temporary profile, exercises the full local HTTP path and verifies backend shutdown. It checks that inspection makes no request, changing leagues clears quotes, Clear forgets the selection, outages preserve manual entry and a unique needs confirmation.

After building, `npm.cmd run test:desktop` launches Electron with a temporary profile and synthetic clipboard. It checks the always-on-top flag at startup and after tray restore, renderer isolation, settings, demo pricing, clipboard and manual text imports, oversized and invalid input, Clear, Escape handling and a second process restoring the panel. It tests shortcut conflicts, replacement and recovery after restart using the default shortcut and a temporary Ctrl+Alt combination. The test invokes tray menu callbacks, checks close-to-tray behavior, verifies advanced modifier grouping and renders synthetic markup as text. It checks two window sizes, currency conversion, rare comparisons, sale deletion and craft undo, then removes its profile after exit.

## Windows acceptance checks still required

- Verify physical tray clicks for show/hide/quit, physical Esc, focus return and shortcut release on exit.
- Check physical hotkey activation and conflicts with a shortcut owned by another application.
- Compare clipboard and paste with real English samples. Check malformed text, Clear, unknown fields and demo-only prices.
- Check resize, multi-monitor positioning, DPI scaling and always-on-top behavior over borderless and windowed PoE2. Exclusive fullscreen is unverified.
