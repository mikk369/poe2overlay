# killroy development guide

Read PoE2_Overlay_Research_and_Development_Plan.md before changing scope. Current work is authorized through M3. Wait for the user to authorize the next milestone. Keep README progress and limitations current.

After each completed phase or work item, update CHANGELOG.md, run the checks below, commit the relevant changes, push to the tracked branch and verify the remote commit. Leave unrelated changes untouched. Report any failed checks or blocked pushes.

## Architecture

- apps/desktop/src/main owns Electron lifecycle, single instance, tray, shortcuts, clipboard, settings and all privileged I/O. Register a replacement before releasing the working shortcut. Roll back on persistence failure.
- preload exposes only the typed commands in bridge.ts. Validate sender, main frame, local URL and command arguments in main. Keep sandbox and context isolation enabled, Node disabled, navigation and new windows denied. Never expose generic IPC, shell or file access.
- renderer is a local Vite/React UI. Render untrusted input as plain text with a restrictive CSP. Keep imports in memory. Persist only the shortcut in M1.
- packages/item-model describes observations. packages/item-parser transforms bounded English text without I/O. Preserve raw evidence, line annotations, numeric tokens and unknown fields. Missing values stay unknown. Never infer a precise base, affix tier or local/global effect from ambiguous text.
- packages/mock-provider is exclusively for the explicit synthetic demo. Never present its values for clipboard or paste imports.
- Future matching profiles, market providers, valuation and storage belong outside parsing and rendering. Require league, variant, state, source, timestamp, units and sample quality before suggesting prices. Separate aggregates, asking prices and verified sales. Flag stale or insufficient data. Never silently relax matches or treat missing data as zero.

## Development standards

Use strict TypeScript, named domain types, small pure functions and explicit error states. Use type-only imports across process boundaries. Keep sandbox preload runtime imports limited to Electron. Use erasable TypeScript for Node tests. Avoid logging pasted text or secrets. Add synthetic or permission-cleared fixtures for format changes and regression tests for failure paths. Run npm test and npm run build, then follow README desktop checks. Report skipped checks. Keep generated output out of source control.

## GGG compliance and project safeguards

These are conservative project rules based on the plan. Before each release review [GGG developer policy](https://www.pathofexile.com/developer/docs), [API reference](https://www.pathofexile.com/developer/docs/reference) and [terms](https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy). Stop and resolve uncertain permissions before enabling integrations.

- The player copies an item manually. One explicit inspection requests one clipboard read. No polling, hidden capture, simulated input, game macros or automated gameplay, crafting, listing, trading or pickup.
- No injection, game file changes or extraction, process memory access, packet inspection or anti-cheat bypass.
- No account credentials, session cookies, undocumented endpoints, reverse engineering, prohibited scraping or rate-limit evasion. M1 has no network provider. Future sources require documented authorization, provenance, licensing, caching and dynamic rate-limit handling. Keep trade searches manual unless expressly authorized.
- Use independent branding and original assets. Never imply GGG endorsement, guaranteed account safety or guaranteed prices. Review privacy, deletion, signing and update integrity before distribution.
