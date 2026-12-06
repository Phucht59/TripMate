# Afterglow changes

## Desktop fixture release in progress

- Added a centered Afterglow empty-search state with a working clear-filters action.
- Changed filtered guide results into a compact, divided list with working guide navigation.
- Added inline guide saving using the existing account-scoped bookmark transaction.
- Batched visible guide bookmark lookups into account-scoped queries of at most 20 IDs.
- Added five bundled, attributed Singapore guide thumbnails with a photo credit dialog.
- Added the remaining three reviewed Singapore guide thumbnails and included license links and modification notes in accessible credits.

- Added an Afterglow-only review step before creating a trip, with a return path that preserves the entered details and the existing final-create retry behavior.
- Matched the review's responsive two-column photo and summary arrangement using the licensed Singapore image and its attribution.
- Arranged the creation form alongside the same credited destination image on wide screens, stacking the layout for narrower widths.
- Added an anchored Afterglow start-date calendar with cancel, Escape and explicit confirmation; corrected stale validation errors as fields are edited.
- Added an inline prompt when dated trip creation is submitted without a start date.
- Preselected the source destination when creating a trip from a guide or template, including after returning from review.
- Added confirmation before discarding edited trip creation details.
- Added a browser unload warning while trip creation has unsaved edits or an uncertain submission.
- Reconciled browser Back with the trip creation discard confirmation and restored the original route when editing continues.
- Suspended the Today trip sync observer while its replacement snapshot is loading, preventing reuse of a retained old result.
- Marked a closed trip revision listener unavailable, preserved authorization and quota errors, and enabled explicit reconnection.
- Clarified place-review validation for missing stars, missing comments and excessive length.
- Preserved review conflict results across Firestore transactions so a stale edit reports a conflict instead of a generic connection error.
- Added specific guidance when a stale session attempts to delete an updated review.

- Added the Afterglow desktop shell, supplied T branding, warm color tokens, global search, Quick Create and persisted light or dark appearance to the canonical Flutter entry point.
- Reworked the Explore landing page around licensed Singapore photography, real categories and the existing catalog. Preserved the original Web V1 and Coastal routes outside the opt-in build.
- Added member discussions, 1–5-star place reviews with comments, direct messaging with shared story links, and an account editor for licensed cover and avatar options.
- Added photo and video upload through authenticated local Storage, story preview, cover ordering, private draft restore and story likes. The media gateway encodes bounded derivatives and enforces current membership and publication access.
- Added the owned-trip chooser from Account to the existing view grant and revocation workflow.
- Added directory search by display name and handle, names in the conversation rail, and a confirmed post preview in the Inbox composer.
- Added Community feed tabs, private follow relationships and member suggestions backed by the directory.
- Added Community Moments from authorized published media, with a progress indicator, manual navigation and a reduced-motion mode.
- Anchored Community Quick Create in the feed composer and reused the existing story, photo/video, trip, guide and review flows.
- Added an opt-in Afterglow offline build with an encrypted browser vault and a service worker that caches the app shell.
- Added the owner download manager, stage feedback, retry, actual storage usage and a read-only mode switch under Trips.
- Added All trips, Upcoming and Completed filters to the Afterglow owned-trip list, with access to Shared with me alongside them.
- Reworked the Afterglow owned-trip results into a responsive gallery with a licensed Singapore destination photograph and source credits.
- Added all trip filter controls to the shared list and encoded the owned filter in the route for reload and navigation.
- Corrected Upcoming to use each trip's time zone at the current instant.
- Refreshes the trip list when its repository changes and discards a late page after refresh.
- Added browser checks for real data changes, interrupted menu animation, four Chrome zoom levels and isolated Firestore export, import and rules rollback.

[Preview and evidence](STATUS.md) · [Open acceptance items](KNOWN-ISSUES.md)
