# V4 verification record

**Release candidate, 2026-12-02.** Gemini gave visual sign-off in [visual-review.md](./visual-review.md). The final code passed 118/118 focused checks, independent TypeScript checking and both production builds. The broader Windows run finished with 598 passed and 66 inherited failures out of 664. Codex approved the source update after repeating cold starts in the rebuilt Next production runtime. Remote deployment is tracked separately by commit.

## Starting point

Local source and remote main were both `4a2f20de2a06b157feedee950a07a7c51faadbfd` on 2026-12-02. Antigravity 2.37.0 resumed the existing project conversation “Personal Workspace Frontend Refactoring” through its desktop UI. Its model selector showed Gemini 4 Carbon Medium. The working tree initially contained the V4 aesthetic brief.

## Verification status

- 2026-12-02, before the calendar fix: `node --experimental-strip-types --test tests/workspace-calendar.test.mjs` returned 4 passed, 3 failed. The three failures were record rescheduling, cleanup of an older duplicate and replay of a plan move.
- After adding the calendar PATCH handler and repairing the domain logic, `node --experimental-strip-types --test tests/workspace-calendar.test.mjs lib/hub/server.test.mjs` returned 15 passed, 0 failed. The handler tests use disposable in-memory SQLite, the actual route and the existing hub CAS writer.
- Scene baseline, 19:34 Beijing: `node --experimental-strip-types --test tests/kinetic-motion.test.mjs tests/cozy-art-scene.test.mjs tests/cozy-audio.test.mjs` returned 29 passed, 0 failed on the original scene implementation.
- At this initial checkpoint, full regression, final builds and browser review were still pending. Final counts appear above.

## Local runtime and integration

The dedicated acceptance server uses the normal Vinext/Cloudflare Vite plugins with a separate Miniflare data directory and the local sign-in route. All nine checked-in Drizzle migrations (89 SQL commands) were applied to this disposable D1. A signed-in HTTP run on port 5184 verified create, stale revision 409, lost-response resubmission, December-to-January move, fresh GET, prior history and deletion. A read-only check against the disposable SQLite file confirmed that it received the test write.

During integration the portal/nav/keyboard baseline run (`tests/hub-launchpad.test.mjs tests/hub-theme.test.mjs tests/module-navigation.test.mjs tests/kinetic-motion.test.mjs`) reported 31/31. The initial full inventory run across tests, lib/hub and modules reported 657 tests with 67 failures. A detached clean baseline at 4a2f20d is being compared by test name. Initial TypeScript check also saw stale generated Next route types and portal/scene interfaces still in progress. Final results supersede these interim observations.

The detached baseline suite used the same Node binary, restored asset pack, test selection, concurrency and Windows host. It reported 583 passed / 67 failed (650 tests); the in-progress V4 run reported 590 passed / 67 failed (657 tests). Comparing failure names found no added or removed failures at this stage. Notable baseline categories include the older novel canvas contract, module-relative fixtures, archived app harnesses and Windows file symlink permissions. The unrelated failures remain part of the full report and are not counted as passes.

Gemini's original project conversation delivered `design.md` and `research.md`. Its reply gave Codex work orders WO-01 to WO-07 and requested a second visual review before the main branch update.

## Browser and service review, 2 December

Chrome on the isolated D1 acceptance server verified quick entry with Enter, preserving an open draft across a theme switch, a calendar move from December to January, two real tabs resolving a 409, and an HTTP response lost after commit followed by a retry. The resulting database contained exactly one entry per generated ID. The guest layout had no page overflow or overlapping header controls at 320, 390, 768 and 1440 pixels in all four themes. Measurements were 60px for the desktop/tablet header, 56px on phones and 34px for the switcher.

The four scene suites passed 34/34. In real Chrome with ANGLE/SwiftShader at 390×844, all four WebGL scenes recovered after forced context loss and each recorded zero further drawing calls over a 260ms observation after reduced motion took effect. Effective canvas pixel ratio was 1.249–1.250. Warm Island retained all four accessible dock actions during context loss; the command dialog opened and closed with Esc. Physical phones and hardware GPU performance were outside this run.

The calendar route, storage and import-preview combined suite passed 24/24. Independent code review subsequently found draft handling on unrelated conflicts, continuous keyboard entry and post-import calendar refresh needed additional work. The results below track those fixes separately.

### Independent review corrections

The four calendar and import/API suites now pass **25/25**, including a route-level test that moves an older entry across months, preserves custom metadata and unrelated legacy rows, and rejects a malformed or newer backup with HTTP 422 without changing its stored revision. Chrome reproduced and then verified that a conflict from an unrelated status change preserves the user's unsaved draft on either resolution. Intercepting a failed status update or delete and using Retry submitted the identical operation and revision and retained independent input. A signed-in keyboard-only sequence saved two entries after a single initial focus. These checks used the local acceptance server or a browser-intercepted failure.

The first production Next.js webpack build compiled, passed its TypeScript stage and generated the dynamic homepage. The specified engineering suites plus launchpad, scene renderer and backup preview passed 100/100 before the additional malformed-backup case.

### Final regression scope and UI corrections

The seven suites listed in Gemini's WO-07, plus the launchpad, spatial renderer, backup preview, cozy audio and kinetic motion suites, passed **117/117**. The larger same-host Windows inventory reported **597 passed, 66 failed, 663 total**. A clean checkout of the original main had **583 passed, 67 failed, 650 total**. Comparing every failing test name (including nested failures) found zero newly failing tests and one former failure replaced by assertions that cover all server-supported backup entries and reject the campus game's native storage at preview time. The 66 inherited failures are still open. In five novel UI suites, both versions produced the same 7 passes and 47 failures with matching names and initial errors. Several VM fixtures still target the earlier data-act UI or expect older backup harness methods. We did not remove or relax assertions to obtain the comparison. Separate real Chrome coverage includes entering the novel workspace, saving and reloading text, and cancelling an exit with an unsaved manuscript while preserving iframe, route and unload protection.

Signed-in import checks on local D1 verified immediate calendar refresh following a fully successful import or a partially successful multi-module import. Pending edits survived and a later stale save returned 409 without replacing the imported data.

After the visual review, the kinetic calendar contrast was measured using computed foreground colours and the rendered background. Across 59 visible text samples, the minimum was 6.49:1. The other themes had minimums of 6.70:1 (classic), 8.44:1 (night harbor) and 4.94:1 (cozy). At 320 and 390 pixels the cozy island dock and feedback button have 10px of clearance. Chrome verified hit targets for all four dock actions and feedback, and opened the feedback dialog and the full catalog. In the other themes, feedback is accessible in the footer and mobile navigation; in an immersive application, it is in the workspace menu. Browser checks verified focus return, the correct module ID on the feedback form, and preservation of the iframe. Signed-in 1440px screenshots captured a cross-month edit with expanded history followed by the saved January entry.

The Vinext/Sites production build completed. On this project Vinext and Next write different definitions to .next/types/routes; running tsc immediately after switching build systems surfaced four cached validator errors. Regenerating the Next route declarations with pnpm exec next typegen and then running pnpm exec tsc --noEmit --pretty false completed with exit code 0.

### Final module review

In Chrome on the isolated D1 runtime, all eight games opened their working native interface and returned through the hub. All three archived apps were reachable from their old deep links and returned safely. Signed-in module checks included an editable SpecKit canvas, a six-node novel canvas that fits at 100% with manual zoom to 110%, a novel manuscript saved and read back after reload, the Agent graph and step controls, four synthetic radar events and a working reading drawer, saved research tags in a new synthetic project, and the evening companion's signed-in workspace. Locally generated fixture content was used for database writes. The tests placed no paid language-model calls.

Chrome isolated a development hydration warning to two presentation attributes set by the parent iframe before React had hydrated the embedded document. The same-origin child now signals readiness after its effect runs, and the parent verifies the sender and origin before setting motion or embedding attributes. The research and evening modules' signed-in reruns reported zero hydration, console or page errors. The unhydrated homepage HTML in a local Next production process returned HTTP 200 and the requested theme for all four deep links.

The final Vinext development browser recheck exercised ten module menu open/close cases on desktop and mobile. The launcher and brand marks no longer overlap (minimum gaps 19px on desktop and 16px on mobile). There were no JavaScript page errors or React hook/hydration warnings; guest requests to account-only endpoints returned the expected 401. HTML, body and modal controls use the dark scheme where appropriate. See the four public desktop images in docs/screenshots and their phone counterparts in docs/screenshots/mobile. Additional local evidence is in outputs/v4-visual-final, outputs/v4-modules and outputs/v4-portal-review-fixes.

The module tests verified real navigation, stored edits and drawing controls. They did not run a full playthrough of each game, a paid generation call, or a live crawl of all RSS feeds.

A subsequent cold-start run against the compiled Next production server found a separate timing issue opening the evening module: while navigating its iframe, the document existed briefly before documentElement, and accessing dataset raised a TypeError. The development matrix had passed. This production finding required a guard and a rerun before publication.

### Joint sign-off

The final guard waits for a frame window, document and documentElement before applying portal presentation attributes; React-owned module routes also wait for their hydration-ready signal. The existing load event or the readiness message retries the operation. A direct regression covers the previously missing root, the blank intermediary and both React and static frames. On the rebuilt Next production server, one Chrome run passed all 16 cold deep links (four themes × four apps), and an independent second run opened and closed module menus on 12 fresh desktop/mobile pages with zero page errors. Changing theme and motion preserved the running iframe and updated its presentation in both the Next and Vinext runtimes.

The exact release candidate passed **118/118** targeted Node checks, **pnpm exec tsc --noEmit --pretty false**, **pnpm build:vercel**, and **pnpm build**. The final broad comparison by failure name reported **598 passed / 66 failed (664 tests)** against **583 passed / 67 failed (650 tests)** in the original main. There were no new failure names. Gemini signed off the visual implementation, closing two release blockers and six high-priority issues and recording three non-blocking visual notes. Codex completed the code review and the production cold-start recheck before authorizing the source push.
