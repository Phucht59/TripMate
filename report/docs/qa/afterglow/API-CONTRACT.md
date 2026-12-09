# Afterglow API contracts

The V5 desktop build uses the existing Firebase Auth, Firestore and local intent worker. [`firestore.rules`](../../../../src/firebase/firestore.rules) define member and fixture admission for each client action. The [data model](DATA-MODEL.md) describes the records and lifecycle.

| Action | Client contract and server result |
| --- | --- |
| Discussion | Read up to 12 `postComments` ordered by `createdAt` and document ID. Send using a caller-generated document ID and server timestamp. An identical retry under the same ID returns the stored comment. A different body under the same ID fails. Only the creator can delete the comment. |
| Review | Read up to 12 `placeReviewEntries` ordered by `updatedAt` and profile ID. Submit one score in the range 1–5 with a comment. An author edits their own row against its last server timestamp and may delete it. |
| Reaction | Read the current published story's summary and the caller's private reaction. Set the desired membership in a transaction that increments the aggregate only when the private row changes. Rules require both mutations with the matching delta. |
| Follow | Commit the requested state through the actor's deterministic relationship path and return the confirmed server state. Following feed uses the current release and chronological cursor. The viewer can advance past a window with no followed stories. |
| Moments | Resolve the current story header using a server-only read for each slide and when the viewer returns to the foreground. An unavailable or denied story provides no cover. The image or poster then uses the same authenticated post media request as other published media. |
| Direct message | Commit a generated message ID, a thread pointer and server timestamps together. Both participants must be authorized. The latest page has a limit of 12 with older cursor reads. A post reference is subject to the current publication rules when followed. |
| Recipient search | Query `recipientDirectory` for the active release using a case-insensitive display-name prefix or `@handle` prefix and a cursor for up to 12 matches. Selecting a result verifies the current profile before opening the conversation. |
| Inbox draft attachment | Resolve a currently published post header for the draft card. The composer waits for the selected post to be confirmed. Sending still uses the post ID and server rules recheck publication. |
| Profile | Confirm profile membership, validate the owner-edited values, and persist cover and avatar asset keys against the allowlist. Display text and photo credit come from the profile and bundled catalog. |
| Account preferences | Read `members/{uid}/settings/preferences` from the server after verified sign-in. A missing document returns `Asia/Singapore` and reminders enabled. Updates transact the current account values and server timestamp; only the account owner can read or write the document. The server validates the time-zone allowlist and boolean reminder value. Appearance, language, date format and reduced motion remain device-local. |
| Photo or video story | `socialIntents` controls review and publish. Preview returns a short-lived digest of the reviewed projection. The publish operation uses that digest and attachment IDs, and commits the visible pointer, immutable version and attached media metadata together. |

The owner download manager reads one inventory snapshot from local storage and loads the owned trip list through its existing server cursor. Preparation reports storage, itinerary, encryption, authority and commit stages. A failed preparation preserves the prior committed package. A retry performs a fresh capture and authority check. Entering offline mode unlocks and reconciles the local packages, ends the online Auth session and mounts the prepared read-only repository. Reconnect signs in and applies current server restrictions before displaying the online shell.

## Loopback media gateway

Requires the preview `Origin` and a Firebase Auth `Authorization: Bearer` header. The gateway checks active membership against the main emulator. Firestore and Storage are accessed through fixed loopback service URLs. [Local setup](STATUS.md#local-photo-uploads)

| Request | Result |
| --- | --- |
| `POST /v5/media/drafts?scope={32 lowercase hex characters}` | Raw JPEG, PNG or WebP up to 10 MB, or an MP4/WebM file up to 32 MB and 30 seconds with video enabled. Returns `id`, `width`, `height`, `displayBytes`, `thumbBytes` and `kind: video` for video. A retry of identical normalized bytes within one draft returns the same ID. |
| `GET /v5/media/drafts/{id}/{thumb\|display}` | Returns the current owner's rendition, with `Cache-Control: private, no-store`. |
| `GET /v5/media/posts/{post}/{id}/{thumb\|display}` | Returns a rendition only if the requesting member can resolve the current post and that version references the asset. |

The gateway returns small JSON failure codes for malformed input, unauthorized sessions, unsupported or oversized media, excessive uploads and unavailable dependencies. The client keeps the composer open on upload failure. Video assets load their poster first and fetch an MP4 on explicit user action.
