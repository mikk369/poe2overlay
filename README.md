# killroy · PoE2 item inspector

Independent Windows 10/11 desktop companion. Inspect English items offline or enable [hover checks and rare asking prices](#hover-checks-and-rare-asking-prices). [Currency and unique aggregates](#optional-poeninja-aggregates) use a separate backend. No affiliation with Grinding Gear Games.

## Windows x64 app

**Open killroy** from the Windows Start menu after installation. For portable use, run `release\killroy-win32-x64\killroy.exe` and keep its folder together. Follow [Inspect an item](#inspect-an-item). This local build is unsigned and has no telemetry or automatic updates. Quit from the tray before rebuilding or switching versions.

For a fresh build from a trusted checkout on Windows x64, use Node.js 22.14+ and run these commands from the project folder.

```powershell
npm.cmd ci
npm.cmd run package:win
npm.cmd run verify:win
npm.cmd run test:win
```

Packaging compiles into an empty staging directory, checks the [Electron archive integrity settings](https://www.electronjs.org/docs/latest/tutorial/asar-integrity), compares the packaged app with the staged files and records SHA-256 checksums in `release\killroy-files.json`. Verification detects file changes relative to this local manifest. A publisher signature is still required for distribution. The Windows test installs into temporary folders, verifies a shortcut update, checks overwrite protection and opens the packaged inspector with a temporary profile. It closes the test process and removes the test folders.

**Install or update for your Windows account** — After packaging, run `npm.cmd run install:win` in the checkout. This copies the checked build into `%LOCALAPPDATA%\Programs\killroy\<build ID>`, verifies the copy and creates or updates the **killroy** Start menu shortcut. It requires Windows PowerShell and Windows Script Host. Existing builds stay in place. Reinstalling the same build verifies its files before reusing it. To switch back, quit the active app and open the previous build's `killroy.exe`. All versions share the same user profile.

**Diagnostics and recovery** — The tray shows runtime and rules versions, display scale, available area in device-independent pixels, app process memory, economy mode, shortcut and recovery status. It does not collect clipboard text. On monitor changes, moves and restore, the panel fits to the work area. After a renderer failure the app tries one clean reload per session. Unsaved imports and worksheets are lost. A hidden panel stays hidden. A failed reload or second failure displays a restart message and exits.

**Uninstall** — Quit from the tray and remove the portable folder or the installed build folders and the **killroy** Start menu shortcut. For a full reset, back up wanted sales, then remove `%APPDATA%\killroy`. An old facet-inspector shortcut can still be imported if its original file remains. User records are local unencrypted JSON.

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
3. Open [the sample item](fixtures/items/example.txt) in a text editor. Press **Ctrl+A**, then **Ctrl+C**. In killroy, click **Inspect clipboard**. The same item should appear. This time **Price** should offer the rare worksheet and POE2FUN setup without fictional prices.
4. With killroy focused, press **Esc** to hide it. Click its diamond icon in the Windows notification area to reopen it. Check hidden icons if needed. To exit completely, right-click the icon and choose **Quit killroy**.

Ready to try a real item? Follow [Inspect an item](#inspect-an-item).

Select **Try mod check** to inspect [Ember Arc](fixtures/items/mod-check.txt) offline. Look for 90 physical DPS, 13.5 elemental DPS, one open prefix and two open suffixes. Switch to Craft to try adding a prefix or suffix. Both examples are synthetic and skip market queries.

**Reading modifiers** — Item and Craft show a tier badge only for an explicit English tier in a recognized prefix or suffix header. A bar shows where a value falls between its printed bounds. For example, `4(3-5)` is halfway up that range. Separate values get separate bars. A fixed value has no percentage. These are positions within copied ranges. They say nothing about the best possible tier, which direction is better or how often a roll occurs. Plain copies may lack this detail. Paste the [advanced bow](fixtures/items/advanced.txt) to check a multi-line prefix, negative range and rune. Verify the retained text against your item.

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

For the full parser, worksheet and craft simulator, use the clipboard or paste. For a quick price check without copying, use [hover mode](#hover-checks-and-rare-asking-prices).

1. Open the game in windowed or borderless mode. Hover an item and press Ctrl+C yourself.
2. Press **Ctrl+Shift+I** to open Price by default. Under **Hotkey**, choose **Item** or **Craft** as the shortcut destination for this session. **Inspect clipboard** in the panel or tray always opens Item. This global shortcut works outside the game too. Each request reads text once. Opening the panel alone does not read anything.
3. Alternatively choose **Paste text**, paste manually and select **Inspect text**. **Cancel** discards your draft. An oversized paste clears the field so a partial item cannot be inspected. Use **Original text** to check uncertain results.
4. Drag the title bar or resize the panel. **Hotkey** changes the global shortcut. A conflict keeps the previous working shortcut. Esc while focused or the close button hides the panel. Click the tray icon to reopen. **Clear** removes the displayed item. Quit via the tray.

On show, killroy checks whether the panel is still always on top. If the default window level fails, it uses [Electron’s pop-up menu level](https://www.electronjs.org/docs/latest/api/base-window#winsetalwaysontopflag-level-relativelevel), which can place the panel above the Windows taskbar.

The shortcut in shortcut.txt and explicitly recorded sales in sales.json are saved under Electron's userData folder (normally %APPDATA%\killroy). Until you save a new shortcut, killroy can reuse the previous facet-inspector shortcut. Hide retains the current view in memory. No telemetry, account access or game automation. Market requests are off by default.

## Hover checks and rare asking prices

1. In **Hotkey**, choose **Enable hover check**. The default is **Ctrl+Alt+D**. If another program owns it, choose a different letter. The clipboard shortcut stays separate.
2. Choose **Load POE2FUN league** and check the published league. Only select **Enable checks** if it matches your game. If the snapshot is 60–119 minutes old, choose **Check for newer data** or explicitly **Enable historical checks** for that batch. Historical asking prices may be out of date. If the league differs, use the manual worksheet. This personal, non-commercial integration works in the packaged app without a separate backend.
3. Choose **Hide for game** or press Esc with killroy focused. Click inside windowed or borderless PoE2, hover one item and press the hover shortcut once. Keep the pointer over the item and the game active until the panel returns. If the panel is still visible, killroy hides it before the check. Verify the base, state and rolls against **Hover text**. If recognition is ambiguous, select a supported base or use Ctrl+C and the clipboard shortcut.
4. The table shows recent **asking prices** for rares of that base, even if the hovered item has another rarity. Inspect a row to compare modifiers. Tick lines to require them and filter corruption separately. Sort by shared lines or price. Widen the panel to 720 pixels to put filters beside results. Other properties may differ. The app cannot determine sale probability.
5. **Stop POE2FUN checks** turns off automatic rare queries. **Clear** drops the displayed import and both market selections. Disable hover under **Hotkey** to release that shortcut. Hover and market choices reset on restart or renderer recovery.

**Adjusting matches** — Selected lines start exact. For a single leading roll with more than one observed value, move its slider to require a minimum from the item or sample. Signs, percent markers and special tags must still match. Choose **Exact** to reset a slider. **Ignore roll values** accepts any rolls with the same wording once all minimums are reset. For clipboard or paste, **Compare without printed bounds** drops recognized range annotations from the comparison, keeps the displayed values and clears modifier selections. These filters operate locally on the existing sample.

**Troubleshooting hover** — Esc only hides a focused inspector. It never requests a check. If another window has focus, click inside the game before retrying. If Windows reports the pointer outside PoE2, keep it on the game display until the panel returns. A focus change during capture discards the result. Dismissing a reopened inspector also discards any pending result.

**Screen privacy** — Hover mode uses Windows PowerShell and the installed Windows English OCR engine. A press reads one visible region up to 1440 × 1440 pixels around the pointer, clipped to the foreground window titled `Path of Exile 2`. Other visible text, including overlays or chat, may be included. The image stays in memory in the helper. Recognized text stays local. This path never requests clipboard access, sends keys or monitors the screen. Font, scale, localization, competing tooltips and exclusive fullscreen can prevent a match. Real game capture remains unverified.

**Rare source** — [POE2FUN's documented MCP service](https://poe2fun.com/crafting/mcp) and [terms](https://poe2fun.com/terms) were reviewed December 29, 2026 for private use. The main process loads the catalog and requests a single compact page for an exact catalog base and category, pinned to its batch. Only public catalog fields and fixed query parameters leave the PC, along with ordinary connection metadata. The provider can learn which bases you check. No account or API key is needed. The app keeps up to 24 parsed samples in memory for the current batch, allows one lookup at a time, spaces new listing requests by five seconds and honors Retry-After. Quit to discard all cached data.

**Snapshot age** — Current checks stop at 60 minutes. Historical checks require separate confirmation and show a warning with the snapshot age. All checks stop at two hours. While a snapshot is historical, you can check for newer data in Hotkey at most once per minute. A new snapshot needs confirmation. Connection failures, HTTP errors, rate limits and expired data have separate messages. Retry times are local and include the app's cooldown. There is no automatic retry.

Only the first five records at most from each of eight Divine bands are requested, excluding sub-Divine prices and the 300+ band. The service can return fewer. Duplicate IDs and rows lacking required evidence are skipped. This partial, price-stratified sample never feeds the worksheet estimator. There is no automatic official trade search, confirmation of sales or inference of low value from missing listings.

**Builds and references** — The Builds tab and hover results group matching text into potential build themes. Browser buttons open official Trade, poe.ninja builds and economy, POE2FUN, POE2WAY, PoE2 Scout, PoE Overlay, PoE2DB, InfinityBuilds, Hiddenstat, myPoe2Forge, PoE2 Overlord, Craft of Exile, PoE2 Crafting Guide and PoE2 Dictionary. Several link directly to Withered Wand when recognized. Check patch and league on each site. No pages are scraped and the [poe.ninja builds API](https://poe.ninja/docs/api) is closed to third parties.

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
2. Select your league and the relevant exchange category, then **Check aggregate**. Optionally tick **Check this league automatically** for later supported Price views, including the clipboard shortcut. A league or category change disables this option. **Clear**, **Reload leagues**, expiry after an hour and quitting discard the active selection.
3. For uniques, confirm the provider variant and corruption state against the original text. Check rolls, sockets and quality separately.
4. Check the retrieval time, source unit and evidence. Exchange quotes require positive traded volume. Unique quotes require at least five listings. The app hides ambiguous, missing, future or hour-old observations. Retrieval time accounts for HTTP cache age. The underlying market update time can be earlier. Aggregates do not establish sale prices.

Hover recognizes an explicit stack under a Divine, Exalted, Chaos or Regal Orb or an Orb of Alchemy, Augmentation, Transmutation or Annulment. Use the Currency category for these. Verify the OCR quantity. For unique aggregates use clipboard or paste.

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

Inspect an identified rare with a known base and choose **Price**. Try the [practice bow](fixtures/items/rare-bow.txt) or [practice coat](fixtures/items/rare-armour.txt) without the game. The worksheet works offline independently of optional POE2FUN results. The trade button opens the official site for a manual search.

1. Enter league, variant and state. Select one currency and the lines that matter for this item. Check category, base and item level against the original text.
2. Choose **Exact** to reproduce the selected values on trade. Alternatively, choose **Ranges** and widen one or more bounds. Each interval must include the original value. The worksheet lists the changes. All other selected values stay exact.
3. Enter one independent listing ID and per-item price per line, for example `listingA 2.5`. Enter when you checked the listings and confirm the matches. Each mode keeps its own listings, time and confirmation. Editing a range clears the range sample. Changing a shared constraint or selected filter, leaving Price or inspecting another item clears both.
4. Review the minimum and maximum asks and the three quartiles. In Exact, **Faster**, **Typical** and **Patient** fill the lower quartile, median and upper quartile respectively. These are uncalibrated asking strategies. A sale and its timing are uncertain. You can edit the amount in either mode. Only **Copy ask** writes the price to the clipboard.

The bow shows 105 physical, 45 elemental and 7.5 chaos DPS. Each uses the mean of the displayed damage endpoints times displayed attacks per second, summing elemental components before multiplication. Copied modifiers are never added again. Unknown, repeated or malformed inputs leave the affected DPS unavailable. These figures describe weapon properties only. They exclude build and skill effects.

Ranges support DPS, attack speed, critical hit chance, armour, evasion, energy shield, block chance, quality and single leading modifier rolls such as life or resistance. Sockets, multi-value lines and rolls that include tier bounds stay exact. Use plain decimal bounds with up to four decimal places. Signed modifier rolls can have negative bounds.

At least five recent asks, a known item level and no unrecognized lines are required. Quartiles use linear interpolation. The worksheet suppresses estimates if an ask is at most one third or at least three times the median, or if the upper quartile exceeds twice the lower quartile. It checks spread before rounding for display. These checks cannot detect coordinated pricing. Evidence labels describe sample size and spread.

Record sale saves up to 200 manually reported transactions, independent of the estimate. Open Local sale history below the inspector to review or delete all entries. Copy sales.json while the app is closed to export. Clear only clears inspection data.

## Craft sandbox

Try the [Normal boots](fixtures/items/normal.txt), [Magic boots](fixtures/items/magic-craft.txt) or [Rare ring](fixtures/items/rare-craft.txt). Open **Craft** to inspect the copied modifiers and plan two alternatives. The simulator makes no changes in game.

1. Enter the patch you checked and confirm the item is complete and eligible under standard rules. Choose one currency and enter your sell-now estimate. The patch and currency lock with the first step. There is no automatic patch check.
2. Select a material, enter its positive cost and choose **Simulate step**. With the optional [economy backend](#optional-poeninja-aggregates), open **Check material prices**, load leagues, choose a league and select **Check costs**. The exchange reference shows observation time, volume and available conversions. It never fills or updates costs. Use the same league and observation period for both paths.
3. Enter hypothetical downside and upside sale amounts. Switch to **Path B** to try another route. **Undo** and **Clear path** affect only the selected path. Any step change clears its sale assumptions. Leaving Craft, inspecting another item or resetting discards both plans.
4. Compare material totals and break-even sales. If selling now would bring 8 Chaos and materials cost 2, the crafted item needs to sell for 10 to break even. Selling for 5 loses 5 versus selling now. Selling for 12 gains 2. An unchanged sale price loses the material cost. The table assumes a buyer at the entered price.
5. In **After-sale calculation**, enter actual materials and gross sale for net proceeds after materials. Enter the acquisition cost too for realized profit. The calculation stays in memory and does not write to the sale journal.

Enter up to nine whole digits and five decimal places. Use zero for an explicit total loss or a known zero acquisition cost. Blank values remain unknown. Calculations use integer increments of 0.00001.

**Added slots** — Leave **All possible splits** selected for a range, or try a hypothetical outcome that fits the remaining slots. For example, choosing three prefixes and one suffix for Alchemy leaves two suffix slots. The choice describes a scenario and cannot force a particular result in game. Undo restores the previous possibilities. Unknown starting counts disable this choice.

Rules v2 cover a subset of [currency effects](https://poe2db.tw/us/Rarity) and [standard affix limits](https://poe2db.tw/us/Item_Rarity), reviewed December 27, 2026.

| Starting rarity | Material | Result in this simulator |
|---|---|---|
| Normal | Orb of Transmutation | Magic with one modifier |
| Normal | Orb of Alchemy | Rare with four modifiers |
| Magic | Orb of Augmentation | One additional modifier if a slot is open |
| Magic | Regal Orb | Rare with one additional modifier |
| Rare | Exalted Orb | One additional modifier if a slot is open |

Supported classes are body armours, boots, gloves, helmets, bows, rings, amulets and belts. The planner requires a known item level. Special states, unsupported modifier types and unknown lines block simulation. Each advanced prefix or suffix header counts once, including multi-line modifiers. Implicits consume no slots. Standard Magic items have one slot of each kind and Rare items have three of each. Unknown rolls produce ranges when either side is possible. Without a reliable count, Magic items allow only the Regal transition and Rare items have no supported steps. Verify all copied headers and limits yourself. Omens, special limits, exact rolls, tiers, probabilities and expected profits are outside this model.

## Milestone status

- **M1** Offline item inspection, grouped modifiers, copied tiers and roll positions, weapon DPS, tray and shortcuts. Choose Try example item for fictional prices.
- **M2** Optional caching backend and manual snapshots. On December 27, 2026 the backend and desktop client retrieved live leagues, currency and unique accessories and calculated three currency equivalents for a test stack and a ring. Other categories and real in-game clipboard samples remain unverified. No automatic trading.
- **M3** Manual exact and range comparisons with weapon DPS, defence and modifier filters. Optional POE2FUN rare asks with local minimum sliders, sorting and build clues. The client retrieved 32 Withered Wand asks in Conquerors of Wraeclast on December 29, 2026. No saved worksheets. In-game matching and calibration against real sales remain unverified.
- **M4** Five currency actions, affix slot ranges and hypothetical splits, two craft paths, optional material quotes and manual sale scenarios. No full modifier pool or spawn weights. Patch eligibility and sale values require player verification.
- **M5** Windows 1.0.0 app, optional per-user installation, verified packaging, display fitting, crash recovery, diagnostics and resource profiling. Signing and the physical Windows and in-game checks below remain open.

See [the plan](PoE2_Overlay_Research_and_Development_Plan.md) and [development rules](AGENTS.md).

Fixtures are synthetic. Input is limited to 32,768 UTF-16 code units. Repeated item level, quality, socket and stack fields are flagged for manual review. The inspector also flags empty modifier headers, malformed number grouping and modifier values outside the safe integer range. It reads English thousands separators and keeps both ends of ranges such as `10-20` and `-5--2`. Unmarked modifiers are heuristic. Unknown lines can include descriptions and new patch formats. No complete base dictionary, localization or tier resolution. Verify against original text before relying on a field.

## Automated Windows checks

The unit suite exercises Windows OCR on an in-memory synthetic tooltip when English OCR is installed. Desktop tests inject recognized text and a synthetic POE2FUN response. They check hover registration, no clipboard reads on hover, filtering, a fixed browser destination, recovery and automatic aggregate lookup.

The desktop suite simulates a 320 × 390 work area, monitor removal, a new item format, an observation expiring while hidden and a renderer failure. It checks that recovery keeps the panel hidden without reading the clipboard. Price refresh timers pause while hidden and immediately recheck freshness on return.

After `npm.cmd run build`, use `npm.cmd run profile:desktop` for a local baseline. It opens a synthetic rare worksheet in a temporary Electron profile, waits one second and samples at one-second intervals for five seconds each while visible and hidden. CPU is the change in [cumulative process CPU time](https://www.electronjs.org/docs/latest/api/structures/cpu-usage) relative to one core. Summed working sets may count shared pages more than once.

In one Windows run on December 27, 2026 the inspector appeared 179 ms after main process startup. The visible worksheet averaged 1.05% of one core with 328–336 MiB in summed working sets. Hidden, it averaged 0.18% and 329 MiB. This short synthetic check excludes the game and does not measure long-session behavior.

Craft checks compare both paths at minimum width, exercise undo and reset, reject reversed sale ranges, verify profit without saving a sale and confirm that optional material quotes leave entered costs intact.

The rare worksheet checks cover separate exact and range samples, invalid bounds, resetting on league changes, asking-price selection, a simulated clipboard write and the minimum panel width.

The economy tests use a loopback server and synthetic provider data. The Electron suite runs the development launcher with a temporary profile, exercises the full local HTTP path and verifies backend shutdown. It checks that inspection makes no request, changing leagues clears quotes, Clear forgets the selection, outages preserve manual entry and a unique needs confirmation.

After building, `npm.cmd run test:desktop` launches Electron with a temporary profile and synthetic clipboard. It checks the always-on-top flag at startup and after tray restore, renderer isolation, settings, demo pricing, clipboard and manual text imports, oversized and invalid input, Clear, Escape handling and a second process restoring the panel. It tests shortcut conflicts, replacement and recovery after restart using the default shortcut and a temporary Ctrl+Alt combination. The test invokes tray menu callbacks, checks close-to-tray behavior, verifies advanced modifier grouping and renders synthetic markup as text. It checks two window sizes, currency conversion, rare comparisons, sale deletion and craft undo, then removes its profile after exit.

## Windows acceptance checks still required

- Verify physical tray clicks for show/hide/quit, physical Esc, focus return and shortcut release on exit.
- Check physical hotkey activation, foreground window title, OCR accuracy, Ctrl+Alt+D conflicts, focus return and alternate hover bindings in PoE2.
- Compare clipboard and paste with real English samples. Check malformed text, Clear, unknown fields and demo-only prices.
- Check resize, multi-monitor positioning, DPI scaling and always-on-top behavior over borderless and windowed PoE2. Exclusive fullscreen is unverified.
