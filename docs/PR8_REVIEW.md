# PR #8 focused review and supplemental validation

Review target: `af7660862ea039a39b7cf082645fb0b93b0210e0`. Tests ran locally with isolated browser profiles and fictional records. Supabase requests were intercepted at `https://maple-studio-test.invalid`; no production endpoint, data or RLS policy was accessed. PR stays Draft. **Not ready for production approval: a multiple-tab stale-write issue remains.**

## Findings by severity

- **P1 — fixed:** startup still read `projects.getAll()`, retaining every complete project and Base64 image. A new IndexedDB `project-directory` store holds summaries and startup reads only it plus the selected project's detail. Complete content and pending writes remain in existing stores. Project and directory writes share a transaction.
- **P1 — unresolved, reproduced:** two tabs in the same browser can read the same project, tab A save a new version, and tab B save its stale copy with a later timestamp. Tab B's save was accepted by the browser/cloud mock. Shared version bookkeeping does not bind writes to the version originally opened in each tab. This predates this review but blocks a reliable multi-tab editing claim. Do not merge until per-edit baseline/conditional local writes and a recovery UI are reviewed and tested.
- **P2 — fixed:** explicit restore of an intentionally deleted project retained the local deletion tombstone, making the restored detail invisible. Explicit `saveProjects` restoration now clears only incoming IDs' local deletion markers after successful local storage. Remote deletion reconciliation remains unchanged.
- **P2 — fixed:** blocked LocalStorage crashed workspace preference reads/writes and active-project selection. These optional operations now degrade safely; the IndexedDB directory remains usable. Corrupt or quota-limited LocalStorage does not prevent storage of complete projects.
- **P2 — fixed:** the 500-entry LocalStorage cap could omit legacy local entries during directory refresh. IndexedDB now provides the complete local directory; the optional LocalStorage cache no longer truncates at 500.
- **P2 — fixed:** an early rejected summary promise could be unhandled while local initialization was pending. It is now observed immediately and still handled by the existing startup failure flow.
- **P3 — remaining:** offline queues and complete backup operations still read full pending/backup records. This review removes full-record reads from ordinary startup, not the cost of uploading a large offline backlog or making a full backup.

## Local data upgrade

IndexedDB is upgraded from version 3 to 4, adding only `project-directory`. Existing `projects`, `attractions` and `pending-project-sync` payloads are not rewritten or deleted. A cursor builds summaries once for legacy users; later startup reads summary records and one selected payload. Upgrade is transactional; automated verification compares the complete legacy project and pending copy before/after, including Base64 image and quotation.

This is a **browser-local schema upgrade**, not a Supabase migration. The first upgrade still scans old records and is not faster than every previous startup. Old tabs may need to close/reload; an older version opening IndexedDB explicitly at v3 cannot use a v4 database. Rollback must account for this local version change. No production schema or data has been changed by this PR.

## Browser measurements

Actual local headless Chrome, 1440×1000, production Vite builds, warm HTTP cache, isolated IndexedDB. “Editor ready” means the selected project name is visible after reload, not navigation FCP. Heap is `performance.memory.usedJSHeapSize` sampled at that point, **not peak process RAM**; GC causes noise. Single runs, no production latency claims.

| Fixture | Before editor ready / sampled heap | After editor ready / sampled heap |
| --- | --- | --- |
| 50 projects × 1 MiB synthetic Base64 text | 145 ms / 54 MiB | 88 ms / 8 MiB |
| 100 projects × 1 MiB synthetic Base64 text | 152 ms / 5 MiB (GC noise; another baseline was 106 MiB) | 66 ms / 8 MiB |
| 500 projects × 1 MiB synthetic Base64 text | 494 ms / 507 MiB | 74 ms / 11 MiB |
| 50 projects × valid random PNG (~1.204 MB Base64 each) | 154 ms / 64 MiB | 103 ms / 10 MiB |
| 100 projects × valid random PNG (~1.204 MB Base64 each) | 247 ms / 121 MiB | 120 ms / 10 MiB |
| 500 projects × valid random PNG (~301 KB Base64 each; ~144 MiB total) | 146 ms / 150 MiB | 77 ms / 9 MiB |

The valid 500×1.204 MB fixture did not complete ingestion; it was stopped and is **not** a startup result. A smaller valid PNG fixture (500×~301 KB, ~144 MiB total) completed; see supplementary result below. Initial synthetic ingestion was also corrected to batched writes; failed fixture runs are excluded.

Legacy v3 → v4 one-time startup, synthetic 1 MiB images: 50 records 717 ms / 10 MiB; 100 records 432 ms / 18 MiB; 500 records 622 ms / 10 MiB. These numbers include local upgrade overhead and are noisy. The benefit is bounded retained payload memory on subsequent starts, not a claim that migration is free.

## Business checks

- **Browser integration using actual store functions and a mock cloud:** create, open full detail, rename, copy, delete, explicitly restore; quotation `1250`, itinerary `Robotics`, and Base64 cover survive. Full backup serialization and parser preserve the original image. These are browser API integration checks, not a complete click-through of every management dialog.
- **Offline/reconnect mock:** failed cloud save leaves `Recover me` locally plus a pending record. Reconnect retry returned `synced:1, conflicts:0, failed:0` and the mock cloud contained the record.
- **Independent remote-version conflict mock:** retry returned `synced:0, conflicts:1, failed:0`; `Pending local edit` and the pending marker remained. Same-browser multiple tabs are the unresolved case above.
- **LocalStorage blocked:** actual desktop browser still displayed `.workspace`; no page errors. Unit tests cover malformed JSON, write failures, 501 directory entries, single-record image preservation and explicit restore after deletion.
- **Exports:** fictional 7-day PDF generation and 6-page A4 render review were already completed on the previous PR #8 head. Word export now downloaded successfully in the browser; ZIP XML contains the programme title, GBP quotation and itinerary. Word was not rendered in Microsoft Word, and PDF was not repeated after this store-only change. No visual export parity claim is made for long/image-heavy documents.
- Automated legacy-upgrade regression verifies original project, image, quotation and pending copy remain byte-for-byte equivalent as JavaScript objects.

## PR order and PR #7 desktop check

Main remains `0a838d230716e070c112a8d1aea5bc33de5774ad`; PR #7 remains `b00d2fd2ba06cc93fd183b7e8cf632b014841fe7`. PR #7 was inspected in a detached checkout, without modifying its branch. At actual 1440×1000 desktop size, split mode displayed a 566 px editing pane, 656 px preview and 142 px chapter navigation. Screenshot visually confirms both panes are visible. This checks cover-editor layout only; wide itinerary/class editing, narrower laptop widths and the complete workflow still need acceptance.

After PR #8 is approved and merged, merge updated `main` into PR #7's branch (or rebase by agreement), preserving PR #8's startup/cache code and PR #7's breakpoint/layout changes. Then run typecheck/build and the focused desktop layout interactions on that combined version. The final `git merge-tree` dry run found conflicts in two preference/breakpoint blocks of `src/main.tsx`: retain PR #8’s guarded LocalStorage get/set calls and PR #7’s 1024 px cutoff plus `(max-width:1023px)` listener. Preserve the rest of PR #8’s startup flow and PR #7’s workspace CSS. Resolve those two blocks when updating PR #7; current branches are not automatically merge-compatible. No branch was merged or deployed during review.

## Evidence

- [500-entry baseline](performance-evidence/pr8-review/before-500.png)
- [500-entry optimized](performance-evidence/pr8-review/after-500.png)
- [PR #7 desktop panes](performance-evidence/pr8-review/pr7-desktop.png)
- [LocalStorage unavailable](performance-evidence/pr8-review/blocked-localstorage.png)

Anonymous database permissions are tracked separately in `SECURITY_AUDIT_ITEMS.md`; no security policy code is included in this review.

## Final automated checks

`npm run typecheck`: passed. `npm test`: **69/69 passed**, zero failed/skipped. `npm run build`: passed; existing >500 KB chunk advisory remains (main ~604 KB, lazy export ~652 KB, lazy Excel ~943 KB). Multiple-tab stale-write behavior is a manually reproduced unresolved finding; passing automated checks do not resolve it.
