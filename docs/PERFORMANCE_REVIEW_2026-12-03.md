# Supplemental review supersedes the local-startup conclusions below

See [PR #8 focused review](PR8_REVIEW.md) for current measurements, browser-local IndexedDB v4 upgrade, and the unresolved multiple-tab stale-write blocker. The report below records the earlier PR implementation snapshot.

# Proposal Studio startup and directory review — 2026-12-03

## Findings and changes

**Product experience defect:** on a first device, the editor and “new proposal” action were held behind cloud hydration; the first cloud proposal was opened implicitly, so users could not use the workspace while the directory was loading. The project list also showed little useful metadata.

**Technical defects:** export code was part of the initial JavaScript bundle; there was no metadata-only directory cache; a Realtime update re-read all local project payloads, including embedded images.

Changes in this branch:

- Start with an editable local workspace and preserve edits made while startup is still reconciling. On a new device, load the proposal directory first and fetch a full proposal only after a user selects it.
- Cache up to 500 metadata-only directory entries in LocalStorage. Keep complete proposal data and images in IndexedDB. Cloud summaries now include destination, date, nights, audience and group size; no schema migration is needed.
- Reconcile against local pending writes and known cloud versions, retain remote-deletion tombstones, and use the summary cache for Realtime refreshes. Ignore a Realtime echo already represented locally.
- Split PDF/Word export and infrequently used libraries into on-demand chunks. Excel import was already dynamically loaded.
- Make the project list searchable using its summary fields and show destination, date, nights, group size and last update.

## Measurements

The browser measurements below use local Chrome at 1440×1000 with fictional proposals and a **mock Supabase endpoint**. They are not production Supabase measurements. Each number is a browser observation from this checkout, not an estimate, unless labelled otherwise.

| Measure | Before (`origin/main`) | After | Method / interpretation |
| --- | ---: | ---: | --- |
| Initial workspace visible | 774 ms | 774 ms | One paired cold-browser run; paint-to-workspace did not improve measurably. Other cold samples varied, so no FCP improvement is claimed. |
| “New proposal” action enabled | 1,950 ms | 698 ms | Paired run with an 800 ms mocked summary request and 250 ms detail request; **64% sooner**. This measures when the user can start work, not FCP. |
| Proposal directory visible | Not available until hydration/detail path completed | 1,569 ms | Cold, empty IndexedDB; mocked cloud summary. The summary response itself completed at 1,154 ms. |
| First selected proposal usable | Opened automatically at 1,483 ms | 264 ms after user selection | Separate local run with a 150 ms mocked detail response. The optimized flow intentionally waits for the user to select a listed proposal. |
| Cloud reads to list | 1 summary + 1 full detail | 1 summary; no detail until selection | After selection, total is 1 summary + 1 detail, with the same data path as before. |
| Fictional directory/detail response bodies | 367 B summary + 23,744 B detail | Same | 21-day payload without large images. The directory response has only summary fields; no proposal content or image is returned in it. |
| Resources transferred through first proposal open | 543,093 B | 293,646 B | Paired local Chrome `performance` resource transfer totals; about **46% less**. Includes app chunks and the mocked first-open flow, not production network compression. |
| Main JavaScript chunk | 1,287,166 B raw / 430,783 B gzip | 603,788 B raw / 179,233 B gzip | Production builds from `origin/main` and this branch. Main chunk is **53% smaller raw / 58% smaller gzip**. |
| Warm IndexedDB proposal visible | — | 248 ms | Local Chrome with a fictional project and image in IndexedDB; cloud remained mocked. |
| 501 proposal summaries | — | 804 ms; 2 requests; 141,064 B | Browser mock returned 500 rows then 1 row through the same 500-row range pagination. No detail requests. This is a simulated data set, not a large production account. |

The cold workspace paint stayed roughly the same. The demonstrated gain is that staff can begin a proposal about 1.25 seconds earlier under the tested slow-cloud condition, and the initial JavaScript transfer is substantially smaller. Dynamic chunks are still sizable: export is 651.61 KB raw (243.68 KB gzip); Excel is 942.84 KB raw (273.80 KB gzip). They load only when their feature is used. Vite still reports its >500 KB advisory for the main chunk as well as the lazy export and Excel chunks; the latter two are deferred until use.

## Browser evidence

All screenshots are from isolated localhost browser runs and fictional data. “Before” uses the baseline project-list workflow; “after” uses the metadata summary list. The proposal detail screenshot shows the selected 21-day fictional proposal. The offline screenshot shows local save alongside a visible cloud failure.

- Before: [project list](performance-evidence/2026-12-03/baseline-project-list.png)
- After: [metadata-rich project list](performance-evidence/2026-12-03/optimized-project-list.png)
- After: [proposal opened after selection](performance-evidence/2026-12-03/optimized-proposal-open.png)
- After: [warm local-cache startup](performance-evidence/2026-12-03/warm-cache.png)
- After: [501-item directory simulation](performance-evidence/2026-12-03/high-count-501.png)
- After: [local save preserved during simulated cloud failure](performance-evidence/2026-12-03/offline-local-save.png)

## Safety, scope and remaining risks

- No production Supabase endpoint was used. No production data, RLS policy, schema, proposal record, image, backup, or deployment was changed. No database migration is required.
- Full project details, pricing, itineraries, class data, attraction snapshots and images remain in the existing IndexedDB/cloud payload. The directory cache stores metadata only. Existing backup and restore code paths are unchanged.
- Existing reconciliation protects pending local edits, avoids accepting older cloud versions over newer local records, and keeps remote-deletion tombstones. Automated tests cover summary-only cache contents, cache updates, local recovery and deletion reconciliation.
- Repository policy review found `supabase/schema.sql` grants `anon` and `authenticated` roles `select, insert, update, delete` on `studio_projects`, `studio_attractions` and `studio_class_templates`, with permissive `using (true)` policies. This repository configuration allows anonymous visitors to read and modify business data. Production policy was not queried or changed. Treat this as a significant access-control risk; address it in a separately approved security project before claiming the deployed data is private.
- Summary-only projection avoids returning full payloads and images, but a JSON-field projection can still scan rows in PostgreSQL. No production query plan or statement-timeout behavior was measured. No index or schema change is included.
- The first project on a new device takes an explicit click and a detail request; the UX no longer silently downloads the full first proposal. The 501-record test rendered all rows in one dialog; very large lists may eventually need virtualized rows or server-side search.
- A complete customer-brief → costing → itinerary → PDF workflow was not run in this performance cycle. Browser checks focused on startup, project directory, opening a fictional proposal, local cache and cloud-failure behavior. A fictional 7-day proposal exported to a 6-page A4 PDF; all pages were rendered and visually inspected for clipping and alignment, with no export defect observed. Word export and a long-itinerary PDF were not checked. Export layout code was not changed.

## Validation

- `npm run typecheck`: passed.
- `npm test`: passed, 66/66.
- `npm run build` with Supabase environment variables unset: passed. Build warns that the intentionally lazy export and Excel chunks exceed 500 KB.
- Desktop browser: local Chrome, 1440×1000; cold cache, warm IndexedDB cache, delayed/error mock cloud, selected proposal detail, 501-row summary pagination, and fictional PDF export/render review. No production database access.
