# Afterglow architecture

The desktop release uses Flutter and Riverpod with the existing `go_router` routes and a dedicated Afterglow switch. Afterglow replaces the shell and skins selected routes in the main app while retaining their repositories. Firebase Auth admits a fixture member and creates an account-scoped provider tree. Sign-out clears that tree and the Firebase Web session. The baseline catalog remains the authority on Singapore places and guides. [Original Web V1 architecture](../../architecture/WEB-V1-ARCHITECTURE.md)

```mermaid
flowchart LR
  UI[Afterglow Flutter desktop] --> Auth[Firebase Auth emulator]
  UI --> Repos[Account-scoped repositories]
  Repos --> Rules[Firestore Security Rules]
  Rules --> DB[(Firestore emulator)]
  DB -->|Bounded pending mutations| Worker[Publication and trip worker]
  Worker -->|Transaction and readback| DB
  UI -->|Bearer token and preview origin| Media[Loopback media gateway]
  Media --> Auth
  Media -->|Membership and current story checks| DB
  Media -->|Validated derivatives| Store[(Firebase Storage emulator)]
```

- Firestore owns trip revisions, publication pointers, membership, Saved, discussion, reviews, Inbox threads, private drafts and reaction summaries. Composite indexes and cursor limits support feeds and discussions. Search filters the current catalog in memory and the approved post search uses the recent feed page.
- The intent worker handles stable IDs for confirmation, stale revision protection and publication. A protected projection determines attached approved catalog references and renderer data. Client writes use explicit security rules for other bounded transactional flows.
- Media storage has a separate trust boundary. Direct client Storage reads are denied. The gateway encodes assets in process-local temporary storage, writes normalized derivatives to the emulator, and checks live authorization before each rendition request. No media bytes are stored in Firestore.
- Catalog and public bundles have separate caching behavior from membership and private data. Synthetic fixtures are confined to the local preview. Desktop prepared downloads do not yet have a storage and device-authentication adapter with the baseline's protections.

[Data model](DATA-MODEL.md) · [API contract](API-CONTRACT.md) · [Local runbook](DEPLOYMENT-RUNBOOK.md)
