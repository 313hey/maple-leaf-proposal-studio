# Product Roadmap

## North star

A study tour specialist uploads a customer brief, cost calculation sheet, and itinerary, then reviews and edits a professional proposal before PDF/Word export. Preserve human control over facts, pricing, and client promises. The current Studio supports substantial manual editing and Excel itinerary import; brief and cost-sheet intake and complete draft generation remain future work.

## Priorities by user value

| Priority | Product experience | Technical reliability | Evidence needed |
| --- | --- | --- | --- |
| Now | Walk through a complete fictional 7–21 day proposal in the browser each day; record confusing entry points, repeated work, preview and PDF issues. Make common preview content directly editable. | Finish draft PR #3: explicit local backup during cloud failure and complete queued saves before backup. | Before/after screens; preview-to-field actions reduced from chapter navigation + field search to one content click; automated and browser checks. |
| Next | Reduce the work required to import an itinerary, choose reusable resources, and enter a quotation. Improve one proven friction point at a time without redesigning the entire Studio. | Make pending, failed, and conflicting sync states easy to understand and recover; profile slow 21-day editing before changing saves. | Before/after task completion and click counts; no lost data. |
| Later | Define structured intake for customer briefs and cost sheets, map it to editable proposal sections, and prototype a reviewed draft flow. | Plan backward-compatible storage and source tracking; assess privacy, accuracy, and cost before any AI integration. | Representative input files, user review, export quality, and explicit approval for high-risk steps. |

## Ongoing discovery

At least weekly, compare current public examples from mature SaaS products, Canva, and professional itinerary tools. Record source links, the specific interaction principle, and whether it solves a measured Studio problem. Keep product experience findings distinct from technical defects in `docs/PROGRESS_LOG.md` and reorder this roadmap by actual user value.

Do not migrate or delete production data, merge, or deploy as part of autonomous roadmap work.


## Workspace design evidence — 2026-12-02

- Canva documents separate page navigation modes (single page, scroll, thumbnails, grid) and fit/fill zoom; Notion offers side peek while keeping the underlying view interactive. These patterns support keeping proposal editing contextual while preserving explicit focused-edit and full-preview modes.
- Constraint for Studio: a split view is useful only when both panes have enough width. Keep the narrow-screen fallback; validate the desktop minimum widths and export parity in a real desktop browser before treating the split layout as accepted.
- Sources: [Canva page view settings](https://www.canva.com/help/page-view-settings/); [Notion database views and side peek](https://www.notion.com/help/views-filters-and-sorts).
