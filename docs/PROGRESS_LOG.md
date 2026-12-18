# Progress Log

## 2026-12-18 (canvas resource drawer)

### Product experience

- Canvas mode now has a 「资源库」 drawer on the right, open by default and toggled from the canvas toolbar. The 「景点与介绍」 tab searches the attraction library (name, city, tag, alias); a card opens to show its photos and Chinese/English introduction with copy buttons, and 「加入」 adds it to the attraction pages. The 「图片」 tab shows images already used in the proposal, images from opened attractions, and images uploaded from the computer.
- Drag and drop onto the page: an attraction dropped on a day's title, morning, afternoon or evening text is written into that slot and added to the attraction pages; dropped elsewhere it is added to the attraction pages. An image dropped on the cover, overview, a day or an attraction becomes that image. Image files can also be dragged straight from the computer. Clicking an image instead offers 封面 / 概览页 / 第 N 天 buttons.
- Empty sections in canvas mode show as blank pages that open their form when clicked (released earlier today).
- Not yet addressed: free positioning of elements on the page; highlights, pricing and sample class still edit through the side panel.

### Technical reliability

- Validation: TypeScript passed; 77/77 automated tests passed (3 new drop-target tests); production build passed. Drag and drop not checked in a browser before release.

## 2026-12-18 (canvas mode)

### Product experience

- Added a Canva-like 「画布编辑」 mode, the default on screens 900px and wider. All pages show in one scrolling canvas with page labels. Clicking a title, subtitle, overview text, day title, morning/afternoon/evening text or attraction name/description opens a text box right on the page; Enter (Ctrl/Cmd+Enter for multi-line text) or clicking away saves, Escape cancels. Clicking anything else slides in the section's form panel, which closes with ×. The earlier edit, split and preview modes stay in the top switcher; narrow screens fall back to edit mode.
- Not yet addressed: images, highlights, pricing and program pages still edit through the side panel only.

### Technical reliability

- Validation: TypeScript passed; 74/74 automated tests passed (1 new inline-target test); production build passed. Not checked in a browser before release because the branch cannot be previewed here.

## 2026-12-18 (usability pass)

### Product experience

- Walked through the live site with a fictional 3-day Shanghai proposal in an isolated browser (cloud unreachable from that browser, so only local storage was used). Filled the cover, one itinerary cell, the pricing page, and exported one PDF and one Word file; both downloads completed on the deployed build with on-demand export loading.
- Fixed: the "project days changed, recheck the price" reminder appeared on a blank proposal with no price or fee clause, stayed on every section and repeated in the export dialog. It now appears only when a price or fee clause exists.
- Fixed: a starter proposal stayed named 「新研学方案」 in the project menu after its title was filled. Projects still carrying a default name are now shown by their proposal title; custom names are unchanged.
- Fixed: the header showed raw technical errors such as "TypeError: Failed to fetch" with a check mark. Network failures now read 「已存在本机，暂时连不上云端」 or 「暂时连不上云端，请检查网络后刷新」 with a cloud-off icon; the full message stays in the tooltip.
- Fixed: the itinerary table's cell editor spilled over the next column in split view.
- Not yet addressed: Tab moves focus to the next cell without opening it for editing; the itinerary table needs horizontal scrolling in split view.

### Technical reliability

- Validation: TypeScript passed; 71/71 automated tests passed (3 new display-helper tests); production build passed. The usability fixes were not checked in a browser before release because no local browser was available.

## 2026-12-18

### Product experience

- Addressed the 2026-11-25 walkthrough finding that selected attractions followed library order and needed manual reordering. A newly added batch now follows the order in which the itinerary first mentions each attraction (Chinese name, English name or alias). Attractions the itinerary does not mention keep their selection order after the matched ones. Attractions already in the proposal and the replace action are unchanged.

### Technical reliability

- First-load JavaScript reduced from 1,287 KB (433 KB gzip) to 633 KB (188 KB gzip). The PDF/Word export libraries (docx, pdf-lib, html-to-image) now load only when the user exports a file.
- Validation: TypeScript passed; 68/68 automated tests passed (3 new ordering tests); production build passed and the export chunk is loaded by dynamic import.
- Limitation: no browser was available in this environment, so no in-browser walkthrough or PDF/Word export was run on this branch. Export code itself is unchanged; please export one PDF and one Word file before approving.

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

## 2026-12-18 (usability pass 2)
- Itinerary grid: Tab / Shift+Tab moves to the next / previous cell for editing; help text mentions it.
- Itinerary grid in split view is narrower (780px) so less sideways scrolling.
- Preview opens fitted to the page width instead of the whole page height (was ~44%).
- A project that never reached the cloud can now be deleted while offline; failed deletes say plainly the project was not deleted.
- Checks: typecheck, 73/73 tests, build.

## 2026-12-18 (new design canvas, separate entry)
- Product owner asked for a rebuilt editor "the way you think is better", and agreed it can go live as a separate entry with the old editor unchanged.
- New "新版设计" button next to the workspace modes opens a free-form design canvas (`src/design/`): every text, picture, shape and logo can be moved, resized, rotated, layered, locked, aligned and distributed, with snapping guides, multi-select, undo/redo and keyboard shortcuts.
- Templates (three covers, overview, highlights, attractions, attraction feature, day pages, itinerary list, pricing, closing, blank) fill in the proposal's own content; "用方案内容生成整套" builds a whole set from the proposal. Missing content is marked and the PDF export warns about it.
- Left panels: templates, text styles, elements, attractions (project's chosen ones plus the full library, with images and blurbs that can be dragged in), images, layers.
- PDF export renders the design pages directly; the old export is unchanged.
- The design is stored as an optional `design` field on the same project, so older projects and the old editor are unaffected.
- Checks: typecheck, 89/89 tests (12 new design tests), build. The design editor is lazy-loaded (82 kB JS).
