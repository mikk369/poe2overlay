# PoE2 Overlay — Research and Development Plan

**Research snapshot:** December 27, 2026  
**Primary goal:** Help the player sell items at a defensible price, avoid underpricing valuable rares, and decide whether crafting is worth the investment.  
**Assumptions:** Independent Windows 10/11 desktop companion, English-first, trade league first, original visual design, manual user-triggered actions. No automated gameplay.

## 1. Competitive research

| Tool | Advertised strengths | What to learn from it |
|---|---|---|
| Lootsmith | Market-aware loot filtering, browser-based price lookup and crafting simulation; Windows companion | Connect price data and crafting to the loot-picking workflow. |
| PoE Overlay II | Quick rare valuation, comparable trade searches, mod contribution and reliability, currency/unique pricing, reward evaluation, stash-currency tracking, campaign tools | Present price range, trust level, and the reasons behind a number; distinguish exchange items from rare equipment. |
| PoE2 MultiTool | Price checking, economy, regex, crafting simulation, build comparison, stash-value tools, reward tools, campaign and atlas guides | Modular tools, with crafting and progression added only after the price checker works well. |
| Exiled Exchange 2 | Clipboard-driven item parser, selectable trade stats and listing comparison | The reference workflow for manual stat selection and matching; the price is only as good as the filters. |
| Sidekick | Price checking, dangerous map modifier checks and companion utilities | Simple QoL features and minimal interaction. |
| Craft of Exile (PoE2) | Craft simulation, eligible outcomes, odds and cost analysis | Build a rule-based simulator, keep unknown weights explicit. |
| poe.ninja | Documented economy API, exchange and supported item summaries, market trends | Primary initial aggregate pricing source; never treat aggregate unique prices as exact for a specific roll. |
| poe2scout | Open-source economy/market service | Potential secondary source, subject to current API documentation and permission. |
| ExileBench / MrW Overlay | Pricing plus crafting decision support; MrW also offers loot filters | Direct competitors for the craft-or-sell experience. Differentiate on transparent matches, uncertainty and reliability. |

The Overwolf and standalone versions of PoE Overlay II are distribution variants of the same product, not separate competitors. Replay is advertised as Overwolf-only. Other tools' features were reviewed from public descriptions, not independently tested; their presence is not evidence that every implementation is permitted by GGG.

## 2. Product priorities

### P0 — Foundation and price checker
- Windows tray application, configurable shortcut, compact adjustable always-on-top panel; borderless/windowed compatibility testing.
- User copies one visible item using the normal game copy action, then explicitly requests analysis (manual paste also supported).
- Parse rarity, base, name, item level, quality, sockets, item category, roll values, implicit/explicit and special modifiers, corruption/sanctification and other states when present.
- Currency, stackable materials, essences, omens, runes and supported uniques: use current league aggregates, with source, time, volume/listing count when available, price per unit and total stack price.
- Rare/base item search worksheet: choose relevant mods and ranges, category, item level, defenses or weapon DPS, special states and base constraints. For the initial release, open the official trade site and let the user search and add a sample of matching listing prices manually. Show the worksheet next to the game, including filters to reproduce the comparison. Support saved comps and clipboard-imported user-provided text only.
- Automated comparable-listing retrieval is a separate **conditional** integration: only implement against an explicitly authorized/documented provider. Do not reverse engineer internal trade endpoints or obtain session cookies. Without this access, do not claim automatic reliable rare price checks.
- Show a defensible asking-price range, fast-sale asking suggestion, patient asking suggestion, confidence, matched listing count, price spread and evidence; manual override and local sale journal.
- Currency normalization: show Exalted/Divine/Chaos equivalents using the same league and timestamp. Never hard-code conversion rates.
- Distinguish stale price, no comparable, insufficient data and unavailable provider. None means zero.

### P1 — Crafting intelligence
- Item modifier inspector: tiers, possible remaining prefixes/suffixes where game rules allow, base/level restrictions, incompatible groups; flag ambiguities rather than guessing.
- Eligible mod pool based on patch-versioned, permission-cleared data.
- Crafting currency reference with current market costs, outcomes, destructive consequences and eligibility.
- Offline sandbox: simulate moves, undo/reset, compare alternative craft paths; no live application of currency.
- Craft-or-sell decision panel: present current value, estimated cost, outcome scenarios and conservative comparison; probability only if validated weights exist. Mark estimates with their assumptions.
- User records actual spends; estimate gross return and realized profit after sale.

### P2 — Daily quality of life
- Currency dashboard, converter, trends/watchlist, local price history.
- Local item collection and valuation from items the user explicitly imports; no claimed complete stash import.
- Favorite trade filter worksheets, manual regex builder, user-customized map mod warnings.
- Personal build stat priorities, requirements, weapon DPS, resistances and defenses; manually import supported build data where licensed.

### P3 — Expansion
- Build upgrade comparison with opt-in build import.
- Loot filter generator/export with price thresholds, versioned syntax and manual user reload.
- Manual single-capture reward comparisons (only after validating relevant policy and data availability).
- Campaign and endgame reference guides, crafting recipe bookmarks.
- Price model trained only on lawfully acquired, suitably licensed/consented outcome data; no claim of access to competitors' proprietary sales models.
- Optional hosted sync and analytics only with informed consent, after core functionality is stable.

## 3. Price checker design — the most important feature

### User flow
1. Hover the item in the game and use its built-in copy function.
2. Trigger the overlay manually; it reads the clipboard once and parses the item.
3. See relevant fields, exchange/unique aggregate data immediately if available, and rarity-specific matching filters.
4. For rares, review explicitly selected comparable filters. Open official trade manually, record matching listing amounts (or use an approved provider if one becomes available).
5. Compare range and sample quality. Choose an asking price and copy it to the clipboard. The player lists the item themselves.
6. Optionally enter final sold price to calibrate future estimates. Nothing performs a transaction automatically.

### Match strategy by item type
| Type | Matching considerations |
|---|---|
| Currency/materials | Exact identity, league, amount, current exchange conversion, volume and freshness. |
| Uniques | Exact variant, roll-sensitive mods, special states, sockets/quality where relevant; aggregate data is only a starting point. |
| Normal/magic bases | Correct base, item level, special modifiers/states, sockets, desired starting affixes. |
| Rare weapons | Base/category, physical/elemental/chaos DPS where relevant, attack speed, critical stats and build-dependent affixes. Distinguish local from global stats; avoid double counting. |
| Rare armor | Base defense types and values, life, resistances, spirit and other build-specific stats; use manually chosen relevant rolls. |
| Jewelry/jewels | Build-relevant combinations, rolls, state, and open affixes when reliably identifiable. |
| Waystones/tablets | Tier, relevant mechanics/modifiers and quantity or other applicable properties; separate from generic equipment. |

### Estimation engine
- Keep the matching profile independent from the raw item. Start with hard constraints (league, category, variant and relevant state), then use selected important stats. Use tier/roll tolerances only when the user confirms them.
- Display exact and relaxed comparisons separately; do not silently mix them. Explain which constraints were relaxed.
- Normalize prices to one reference currency using the latest available snapshot, retaining original quoted units.
- Use only meaningful comparable observations. Identify stale listings, bulk vs unit mismatch, duplicate observations, suspicious low-price outliers and very wide distributions; flag rather than arbitrarily discard plausible bargains.
- A simple initial heuristic: show an empirical 25th percentile–median–75th percentile price summary, using a clear minimum sample threshold. A lower-quartile asking suggestion can be labeled faster-sale and median standard asking; a high-quartile suggestion may sit unsold. These are uncalibrated asking-price suggestions, not observed probabilities of selling. Suppress unsupported conclusions for small/poorly matched samples.
- Confidence combines sample size, relevance, price spread, freshness, known modifier mapping and currency-rate quality. Do not label it statistical confidence unless validated.
- Distinguish listing data, aggregate data, user-entered actual sales and model predictions. Listing disappearance is not proof of a sale.
- High-value or unusual mods trigger a manual confirmation rather than an aggressive automatic estimate. Unknown base/mod or missing data yields a partial/unknown result, not a cheap recommendation.

### Illustrative overlay (made-up numbers, no live market data)
Rare body armour:
- Comparable asking prices: 1.4–2.1 Divine (8 relevant samples)
- Faster-sale suggestion 1.4 Divine; typical asking 1.7 Divine; patient asking 2.1 Divine
- Confidence: medium — sample is limited; listings are asking prices, not sales.
- Filter reasons: armour value, maximum life, elemental resistances; verify item state and open suffix.
- Controls: Edit filters | Open official trade | Add comps | Copy asking price | Record sale | Open craft planner

## 4. Crafting economics

For a validated distribution of outcomes with probabilities p_i and estimated sale/market values V_i:

Expected incremental value = sum(p_i × V_i) − current item's estimated value − currency costs

Include outcomes that damage the item, fail, or leave it unchanged. If weights or outcome values are unknown, show a scenario table instead of inventing probabilities. Show the exact patch version and data coverage, material costs, assumptions about saleability and risk, and compare the estimated return against selling the item as it stands. A positive estimate is not a guaranteed profit. Start with a few well-understood currency transitions and tests before supporting complex combinations.

## 5. Technical architecture

Recommended initial stack for a developer familiar with TypeScript/React/Vite/Node:
- Electron + React + TypeScript + Vite: standalone Windows desktop UI and tray overlay.
- Node.js/TypeScript: small optional network service/cache for shared economy data (needed for a public app consuming poe.ninja, which asks desktop integrations to proxy and cache).
- SQLite: local settings, parsed items, cached snapshots, saved comparisons, sale and craft logs. Do not require a remote SQL database for MVP.
- Patch-versioned JSON/SQLite modifier datasets from permission-cleared sources; maintain provenance and validation.
- Vitest (pure engine/parser), integration tests, Playwright/Electron UI checks and manual Windows game tests.

Architecture:

    Manual item copy → Requested clipboard read → Item parser → Item model
                                                            ├─ Match worksheet
                                                            ├─ Economy lookup/cache
                                                            ├─ Comparison estimator
                                                            └─ Craft rules/simulator
                                                                  ↓
                                                        Overlay / Dashboard
                                                                  ↓
                                                        Local SQLite repository

    Optional shared service → authorized economy sources → cached snapshots
    Optional approved comparable-listing provider (disabled by default)

Electron main process owns OS hotkeys, overlay lifecycle, file/DB/network access; renderer runs with context isolation and no Node integration. A narrow, schema-validated IPC bridge exposes app commands, not arbitrary filesystem or shell execution. Render copied item/mod/listing content as untrusted text. Don't read clipboard in the background. Store no account passwords or POESESSID. Prefer official browser links and, if eventually authorized, public OAuth with least scopes, token protection and revocation. Sign releases, verify update signatures and supply privacy/uninstall information.

Suggested repository:

    apps/desktop/
      src/main/             # tray, window, hotkey, secure IPC
      src/preload/
      src/renderer/
    apps/economy-service/   # optional hosted proxy/cache, no user credentials
    packages/item-parser/
    packages/item-model/
    packages/pricing-engine/
    packages/market-providers/
    packages/crafting-engine/
    packages/game-data/
    packages/storage/
    fixtures/items/
    fixtures/market/
    docs/

Storage: item_snapshots, market_snapshots (provider, league, captured_at, expires_at), comparable_sets, comparable_observations, valuations, sale_records, craft_sessions, craft_steps, data_versions, preferences. Cache by league/category and query fingerprint. Record sample/source confidence metadata separately from prices.

## 6. Data sources and integration gates

| Source | Use | Constraint |
|---|---|---|
| poe.ninja documented economy endpoints | League IDs, exchange summaries, supported unique/tablet categories and trends | Official provider documentation permits economy use, requests proxy/cache for desktop apps, honor ETags, contact User-Agent and reasonable volume; underlying PoE2 updates roughly hourly. No build/profile/auth endpoints. |
| GGG Currency Exchange history | Supported historical exchange data | Use documented public CDN feed where sufficient; history does not guarantee current executable price. |
| Official PoE2 trade website | Player manually searches comparable gear | Link to site instead of automating undocumented trade APIs. Validate authorized alternatives before enabling automatic retrieval. |
| Community item/mod/craft references | Build item data and validate rules | Permission/license check required for reuse. No client file extraction or scraping prohibited resources. Manually maintained data/test fixtures for first release. |
| GGG official passive-tree export | Later passive tree features | Check license and version. |
| Local user data | Explicit item imports, comps, actual sale/crafting logs | Local-first, deletion/export available; user awareness, no unauthorized monitoring. |

Important constraints as of this research date: GGG documents limited PoE2 API coverage, no supported PoE2 account/public stash APIs, no general trade listing endpoint in its developer reference, and no new OAuth applications being processed. Their rules prohibit reverse engineering unsupported endpoints. Therefore automatic rare listing integration and full account stash import cannot be promised. Price check market data is not a guaranteed sale price. Avoid competitor UI/code/assets unless separately authorized/licensed.

## 7. Roadmap

| Milestone | Indicative solo effort | Acceptance criteria |
|---|---|---|
| M0 — Data/permission spike | 3–5 days | Verify current GGG policy, supported sources, pricing adapter mock, Windows hotkey/window approach; verify whether any authorized rare listing feed exists. |
| M1 — Item reader | 1–2 weeks | User-initiated read, clipboard/manual paste, tray, one overlay panel and escape close; parser fixtures including unknown and patch-drift cases. |
| M2 — Currency and unique price lookup | 1–2 weeks | Correct league, conversion/stack handling, observed time, provider caching, offline and stale states. |
| M3 — Rare price assistant | 2–3 weeks | Matching worksheet, manual comparable import, estimator, confidence, copy ask, official trade link, local sale history. Test price-fixing/outliers and misclassification. Authorized automatic retrieval only if approved. |
| M4 — Craft inspector and simulator | 2–4 weeks | Verified subset of modifier rules, eligible outcomes, cost/scenarios, undo, fixture tests, no live gameplay changes. |
| M5 — Polish/private beta | 1–2 weeks | DPI/multi-monitor, low resource use, packaging, security, diagnostics, opt-in telemetry if desired, patch update and fallback tests. |
| Later | Re-estimate | Loot filter, build, stash and endgame extensions only if useful and supported. |

Timing is a rough part-time/solo planning estimate, not a commitment; acquiring licensed data or integration permission may substantially change scope/timing.

## 8. Testing and safety checklist
- Parse real user-provided sample text for varied item types, lines, localized numeric formatting later, multi-part modifiers and missing fields. Use synthetic fixtures when real examples are not yet supplied.
- Test exact-vs-relaxed search comparisons, currency rate mismatch, unit/stack quantity, duplicates, zero observations, stale or extreme prices, uncertain variants, incorrect league and non-tradable item.
- Calibrate against user-recorded actual sales; do not treat listing medians as verified sale prices.
- Test hotkey conflicts, focus loss, window snapping/DPI, multiple monitors; prefer borderless windowed initially.
- Never inject into or modify game processes/files or read memory/network packets; no automated crafting, trading, price changes, loot pickup or repeated macros.
- One manual keypress for a clipboard/screen read; game action macros, if ever implemented, must meet GGG's manual invocation/single-action rules. No hidden or continuous reads.
- No unauthorized internal API access or anti-cheat bypass. Handle dynamic rate limits, retries, and upstream failures; no rate-limit evasion.
- Public app clearly independent from GGG, with original branding and interface.
- Recheck policy for each release; never promise zero account risk or complete price accuracy.

## 9. First Codex task

Build only M1 as an independent Windows Electron/React/TypeScript desktop app. Implement tray controls, secure preload/IPC, configurable manually invoked overlay hotkey, one clipboard read per action, manual paste, and an item parser with fixture tests. Render a compact own-design item inspector with Price and Craft tabs; mark unimplemented data as unavailable. Provide a mocked provider and fixture-based valuation UI without claiming live rates. No game injection, hidden reads, session cookie access, automatic gameplay, or unsupported APIs. Document install/dev/test/build and limitations in README. Confirm tests before proceeding to M2.

## Sources
Public information reviewed December 27, 2026 (product claims, not app testing):
- Lootsmith: https://lootsmith.app/
- PoE Overlay II: https://www.poeoverlay.com/poe2
- PoE Overlay II downloads: https://www.poeoverlay.com/download/poe-overlay-ii
- Overwolf listing: https://www.overwolf.com/app/kyusung4698-poe_overlay_ii
- PoE2 MultiTool: https://poe2mt.com/
- Exiled Exchange 2: https://github.com/Kvan7/Exiled-Exchange-2
- EE2 quick start: https://kvan7.github.io/Exiled-Exchange-2/quick-start
- Sidekick: https://github.com/Sidekick-Poe/Sidekick
- Craft of Exile: https://beta.craftofexile.com/?game=poe2
- ExileBench: https://exilebench.com/overlay
- MrW Overlay: https://poe2.mrwproject.com/
- GGG developer policy and API guidelines: https://www.pathofexile.com/developer/docs
- GGG API reference: https://www.pathofexile.com/developer/docs/reference
- GGG data exports: https://www.pathofexile.com/developer/docs/data
- GGG terms: https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy
- poe.ninja public economy API and usage rules: https://poe.ninja/docs/api
- poe2scout source: https://github.com/poe2scout/poe2scout
- Official PoE2 market: https://www.pathofexile2.com/trade

