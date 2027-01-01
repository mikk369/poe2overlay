# killroy changelog

## 1.0.0 — January 1, 2027

### Windows app

- Moved the portable Windows x64 app and checksum manifest to the `release` folder. Optional POE2FUN requests now use the same app version as diagnostics.
- The per-user installer now maintains one **killroy** Start menu shortcut. It verifies the selected build and preserves older builds, hotkey settings and sales.
- The app remains unsigned. Physical Windows and in-game checks are still pending.

### Item checks, craft outcomes and rare comparisons

- Added **Try mod check**, copied tier badges, per-value range bars, weapon DPS and a preview of standard slots and craft options. The clipboard shortcut can open Item, Price or Craft for this session.
- Added optional prefix and suffix scenarios to the craft planner. Replaying a path checks available slots after each step.
- Added minimum roll sliders, optional comparison without printed bounds, price sorting and a wide two-column view for POE2FUN samples. Filters stay local.
- Added synthetic parser, slot, listing and Electron regression checks. Real in-game text and physical hotkeys remain unverified.

### Hover shortcut and window focus

- Hide the inspector before checking the foreground game and discard late results after a user dismissal. Added **Hide for game** alongside the shortcut.
- Distinguish another active window, missing focus, unreadable title, invalid bounds, pointer issues and focus changes. Added tests for a second display, capture rejection and dismissal during a pending check.

### POE2FUN league loading

- Fixed a failed league lookup when POE2FUN's latest snapshot is 60–119 minutes old. The panel now shows the league, age, a manual refresh button and a separate historical check option. Current checks still stop at one hour. All results expire at two hours.
- Split connection, timeout, HTTP, format and snapshot errors. Added regression checks for delayed catalogs, mode changes, cached and in-flight expiry, and Windows display of historical asking prices.

### Hover price checks and market references

- Added a session-only Ctrl+Alt+D hover shortcut with alternate letters, a single local Windows OCR read and a separate clipboard shortcut that opens Price.
- Added opt-in POE2FUN same-base rare asks, league confirmation, snapshot expiry, local modifier and corruption filters and rate-limit handling. The offline estimator stays independent.
- Added automatic follow-up poe.ninja aggregate checks, limited currency stack OCR, sword filters, local build clues and browser shortcuts for trade, builds, crafting and item data.
- Added synthetic OCR, provider, input validation, shortcut, filtering, isolation and desktop regression checks. Physical in-game hover recognition remains unverified.

### Milestone 5 - Windows private beta

- Added unsigned x64 packaging with Electron fuse restrictions, work-area fitting and local tray diagnostics.
- Expanded desktop checks for currency, rare listings, sales and crafting.
- Adjusted minimum window size for small work areas and restored it on larger displays. Added a narrow layout, work area and memory diagnostics, and one clean reload after renderer failure.
- Paused freshness timers while hidden and rechecked prices on restore. Added a repeatable profile for visible and hidden worksheets.
- Built the beta in a clean staging folder. Checked Electron fuses and archive contents, added a per-file checksum manifest and provided an optional per-user installer with separate build folders.
- Added tests for display changes, unfamiliar item text, recovery without clipboard reads, altered packages, temporary installation and startup of the packaged executable.

### Milestone 4 - Craft inspector and simulator

- Added basic rarity upgrades, eligibility checks, scenario costs and undo.
- Added Orb of Alchemy, Orb of Augmentation and Exalted Orb actions. Grouped modifier headers determine open slots. Unknown rolls show possible prefix and suffix ranges.
- Added two independent paths with shared patch, currency and sell-now value. Compare material totals, break-even sales and gains or losses. Calculate realized profit separately without storing a sale.
- Added optional on-demand poe.ninja currency references through the existing backend. Manual cost entry works offline.
- Added synthetic Magic and Rare fixtures and tests for uncertain affixes, invalid steps, decimal amounts, missing data and both desktop paths.

### Milestone 3 - Rare price worksheet

- Added manual exact comparisons, asking quartiles, official trade link, copy ask and local sale journal.
- Added physical, elemental and chaos weapon DPS filters with visible calculations. Defence values, quality and single modifier rolls support editable bounds.
- Separated exact and range listing samples. Changing a range invalidates only the range sample. Changing shared constraints clears both.
- Added the full asking spread and exact-match quartile buttons. Only Copy ask writes the chosen amount to the clipboard.
- Applied outlier checks before rounding and included the threefold price boundaries. Added synthetic bow and armour fixtures and regression tests for filters, calculations and desktop workflows.

### Milestone 2 - Currency and unique observations

- Manual session cache, exact matching, freshness checks, conversion and stack totals.
- Added an opt-in poe.ninja economy backend, league picker, local item matching and per-stack estimates with volume or listing evidence. Verified live league discovery, currency and unique accessories through the backend.
- Added `npm.cmd run dev:market` to launch a temporary backend and desktop together. League selection lasts up to an hour or until cleared.
- Fixed rounding when converting an orb back to its own unit and added an inconsistent-rate warning.
- Added cache, rate-limit, mismatch, offline and Electron workflow tests using synthetic observations.

### Milestone 1 — Offline item inspection

#### Added

- A resizable, always-on-top Windows panel with tray controls and Escape to hide.
- A configurable global inspection shortcut, defaulting to **Ctrl+Shift+I**. killroy saves the shortcut locally and keeps the previous binding if a replacement fails.
- One clipboard read per inspection request and a manual paste option. Opening the panel leaves the clipboard unread.
- An English item parser and inspector for rarity, name, base, class, item level, quality, sockets, stack size, modifiers and item states. Original text and unfamiliar lines remain available for review.
- A fictional asking-price example available only through **Try example item**.
- An Electron shell with a sandboxed preload bridge, a React and TypeScript interface built with Vite, and separate item model and parser packages.
- Unit tests covering parsing, format changes, invalid input, shortcut conflicts and clipboard access.
- [Development instructions](README.md) and [architecture, coding and GGG compliance guidelines](AGENTS.md).

#### Changed

- Grouped copied advanced headers with their modifier lines. Fixed signed range bounds and English thousands separators. Empty headers, malformed number grouping and unsafe integers now appear for manual review.
- Restored always-on-top behavior when the default window level fails at startup or after hiding the panel.
- Added desktop regression checks for tray actions, resize, plain-text rendering and failed clipboard imports.
- Preserved repeated fields for review and stopped advanced modifier labels at unfamiliar headers.
- Cancel clears manual input. Oversized pastes are discarded in full. New inspections and shortcut settings return to the top of the panel.
- Shortcut changes replace the settings file only after the new value is written.
- Pinned dependencies and verified a clean Windows install, production build and automated Electron checks.
- Added a warning for oversized manual input and preserved malformed stack sizes and unsafe numeric fields for review.

#### Known limitations

- No live market data. Manual quotes and craft scenarios depend on user-provided evidence.
- Parser tests use synthetic samples. Unmarked modifiers and unfamiliar item formats may need manual review.
- Manual [Windows acceptance checks](README.md#windows-acceptance-checks-still-required) remain unverified.
