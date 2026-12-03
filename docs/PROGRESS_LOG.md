# Progress Log

## 2026-11-28

### Product experience

- Resumed the fictional local-only “Fictional Shenzhen STEM Exchange” to check the existing workspace and data flow. Re-imported a 7-row, nine-column test itinerary; the confirmation screen showed the exact day/activity/meal fields and stated that pricing, currency, all fee terms, the attraction library, and other proposal sections would be retained. After confirmation, Studio reported: “导入成功，报价与费用条款均已保留。”
- Verified the project attraction snapshot and its full 50–80 word description remain in the preview. The local attraction picker reported “仅保存在本机” and no available library records, so this environment could not demonstrate selecting a shared attraction. The class-template library did show and preview the fictional five-day timetable; applying it timed out at the browser-control layer, so application was not confirmed.
- Actual embedded viewport was 699 CSS px, then 787px after requesting 1440px; split mode stayed disabled and the editor used the full available column. The itinerary table could not show all columns in this narrow viewport. No wide-desktop before/after comparison or click/time measurement was completed; there was no interface change in this cycle.

### Technical reliability

- Browser automation timed out while applying the timetable template and then became unavailable. No product error, data loss, or production write was observed. This isolated browser did not have a shared cloud library configured; production Supabase was not accessed.
- TypeScript check passed; all 65 automated tests passed; production build passed. Vite reports the existing large-bundle advisory (942.84 KB itinerary chunk and 1,287.08 KB main chunk). No source code, proposal schema, or customer data changed.
- PR #7 remains a draft: https://github.com/313hey/maple-leaf-proposal-studio/pull/7. This entry records the daily workflow evidence only; the desktop visual acceptance remains outstanding.

## 2026-11-25

### Product experience

- Verified friction: from a proposal preview, locating a title or itinerary field required leaving preview, finding the chapter, and finding the field. Click-to-edit reduces that route to one preview-content click; browser test confirmed the editor opened on the corresponding field. Before/after screenshots were captured in the local browser on the same fictional Shenzhen proposal.
- Added direct editing for cover/overview text, itinerary topic and activity, and attraction name, description, image, and display highlights. The selected preview content and editor control receive a Maple Leaf red focus outline. A persistent “返回全案预览” action provides a clear route back.
- Browser check: on an isolated localhost origin, clicked a Day 1 morning activity from full preview, verified the matching day/detail controls and focus, changed its text, and confirmed the full preview immediately reflected the change. Clicked the cover title and verified focus on the project-name field. No production data was accessed.
- Efficiency: preview-to-field is one click in the new flow versus three navigation/search actions in the previous workflow; this is a control-path count, not a time benchmark.

### Technical reliability

- Added pure mapping regression tests for cover, overview, day and attraction target keys. Existing project data, images, persistence, and export components are unchanged.
- Validation after implementation: TypeScript check passed; automated tests passed 65/65; production build passed. Browser testing used fictional IndexedDB data on localhost.
- Limitation: the embedded browser uses a narrow viewport, so split mode is disabled there. It verified editor routing and return-to-preview; desktop split highlighting is implemented but was not visually checked at a wide browser viewport. PDF/Word files were not exported because no proposal-page layout or export code changed.
- Draft PR: https://github.com/313hey/maple-leaf-proposal-studio/pull/6 (implementation commit 55d57a6ebb02c05108a4bd928f3d136c2519cdfa). No merge, deployment, or production data change.

## 2026-11-24

### Product experience

- No new interface problem was verified during this documentation-only update. The first scheduled full browser workflow is still pending.
- The daily cycle now records task friction separately from technical failures and requires before/after visual evidence for any UI change.

### Technical reliability

- Audited project loading, cloud synchronization, and complete backup behavior on the latest `main`.
- Identified that a cloud read error blocks the existing full project backup despite cached IndexedDB projects.
- Added an explicit local recovery export path and a regression test for pending edits, cached images, and remotely deleted records.
- Validation: TypeScript passed; 61/61 automated tests passed; production build passed. A local browser with an intentionally unavailable test cloud showed the fallback and exported one cached proposal.
- Draft PR: https://github.com/313hey/maple-leaf-proposal-studio/pull/3 (`codex/offline-backup-clarity`). No production data was accessed, and the PR is unmerged.
- Open risk: the browser check used a test cloud and one local cached project; production Supabase behavior should be checked before approving deployment.
- Special follow-up cycle: reproduced a backup race with 50 queued local saves (immediate backup saw 0; settled backup saw 50). Updated both backup paths to wait for queued writes and added a regression test. TypeScript passed, 62/62 automated tests passed, and production build passed. PR #3 remains draft and unmerged.

### Product process

- Product ownership update: expanded the existing daily 09:00 automation to require an isolated browser walkthrough from fictional customer brief through PDF export, separate UX and technical findings, weekly public-product research, and before/after evidence for UI changes. Added root `AGENTS.md`; revised vision and roadmap around the brief + cost sheet + itinerary goal. No product UI or production data changed in this documentation update.
- Validation of this documentation update: typecheck passed, 62/62 tests passed, and the production build passed. The first scheduled end-to-end browser walkthrough has not run yet.


## 2026-12-02

### Product experience

- Used an isolated localhost build with a fictional “Oxford STEM Exchange” proposal: created a new project, entered destination/audience/4-day duration, edited two itinerary cells, set £1,250 per student, selected one educational-activities inclusion, checked the five-page preview, and triggered PDF export. The export dialog closed after generation; the downloaded file itself was not inspected.
- The editor presents an explicit warning when changing duration and retains quote/terms. In this clean browser profile, the resource library had no shared attractions or class templates, so those could not be selected. At the observed 699 CSS px viewport, split preview was disabled and focused editing filled the editor area. No click/time benchmark or before/after pair was captured.

### Technical reliability

- The local app loaded and autosaved the fictional project; cloud credentials were absent, so the walkthrough remained local-only and did not touch production Supabase. Local test version was the workspace checkout at `8dd9b01`, not the latest PR #7 head; its changes do not verify PR #7’s desktop layout.
- Browser automation did load localhost. The browser viewport was too narrow to evaluate desktop split-screen; local dev server initially was not running and was started for this review. No production data changed.
- PR #7 remains a draft: https://github.com/313hey/maple-leaf-proposal-studio/pull/7. Latest head at review: `446f4b9006c988171dd6eaa1c80935229a55aae8`. Desktop split-screen visual acceptance remains outstanding.


## 2026-12-03

### Product experience

- PR #7's central question remains unresolved: at 699–787 CSS px the split mode is unavailable, so the desktop two-pane editing experience and its effect on real work cannot be accepted based on current evidence. No user-visible before/after screenshots or step/time comparison are available for this date.
- Next useful review: use a controllable desktop browser at a true laptop viewport, compare edit/preview on the same fictional task, and reject the split if either pane becomes cramped. Existing narrow-screen fallback should remain.

### Technical reliability

- Latest main is `0a838d230716e070c112a8d1aea5bc33de5774ad`; PR #7 is open as draft at the current review head before this log update. PR #3 is confirmed merged. PR #5 remains the separate roadmap/intake draft, so no overlapping roadmap change was made here.
- Browser environment connection timed out before the app could be opened. No code, proposal data, images, production Supabase data, or deployment was changed. No new tests were run today; prior 62/62 results belong to the local `8dd9b01` checkout, not the PR #7 head.
- PR #7: https://github.com/313hey/maple-leaf-proposal-studio/pull/7. Desktop validation remains outstanding.
