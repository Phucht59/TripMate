# B08 Prepared offline travel

The integrated baseline is `6d3a18d8058fe263132b7e8599312b7df9159e1d`. It merges B07 `97429c8c265dfda0a1a9fa7777920094852c6e46` with the existing cleanup on `main`, `eb816a6c7c7a3a1a4e1e83d510070f13e17f038f`. The README retains the quick start and the B07 link. The integrated regression receipt is `docs/evidence/foundation-20261201T033931373Z/receipt.json`.

## Storage and preparation

Android uses Drift 2.35.0 and its bundled SQLite dependency, resolved at sqlite3 3.9.2. The existing crypto 3.0.8 pin is now explicit for the logical package digest. Existing dependency versions, sources and package hashes are preserved. There is no database generator, platform storage plugin, or browser database. [Drift native documentation](https://drift.simonbinder.eu/platforms/vm/)

The local database stores the sealed owner grant and up to six sealed packages, each capped at 256 KiB before encryption. Preparation checks available disk space before writing and after staging. It requires a 64 MiB free reserve plus room for three maximum-size package copies. It uses SQLite's rollback journal, full synchronous commits and secure deletion. The transaction stages and reads back the encrypted package, validates its decrypted schema and digest, repeats the server authority check and publishes the grant and package together. A failure rolls back the uncommitted version. Explicit removal only changes the local store.

Every package includes environment, principal, installation and trip scope, the controlling confirmed revision, UTC preparation time, named timezone, catalog release and policy digest. It contains the full bounded plan with ordered day and item identities, an unscheduled bucket, timing fields, expected counts and a required-reference inventory. Only allowed names, addresses, facts and attribution are included. The catalog manifest explicitly permits offline fields for the two original synthetic sources. Field withdrawal contracts both the read projection and the clipboard projection. A required place absent from the eligible release blocks preparation. Optional missing fields stay unavailable. Credentials, origin notes, maps, coordinates, images, feed and companion fields are outside the package.

## Local authorization and reconnect

Android 11 and newer require a configured screen lock. A previously authenticated owner explicitly prepares a trip and confirms the device credential. Android Keystore encrypts the grant and package with an authentication-bound AES-GCM key, scoped by authenticated data for the installation, account and trip. The database is in the app-private directory excluded from Android backup. Stored trip IDs and a scope hash are SQLite lookup keys. The device PIN, Firebase token and trip content do not appear in those keys or in the local grant plaintext on disk. This policy protects the supported app path. Rooted-device and compromised operating-system variants are outside this admission. [Android Keystore authentication requirements](https://developer.android.com/reference/android/security/keystore/KeyGenParameterSpec.Builder)

The signed-out screen offers an explicit prepared entry. That entry checks the local grant, requests device authentication, verifies the scope and digest, and mounts a read-only Today and Trips shell. It can run without initializing Firebase. The online entry still resets the Firebase session and checks Auth and membership. A prepared grant and each package expire after 14 days. Backgrounding the prepared shell clears its displayed state and requires another unlock. Sign-out clears local display, revokes the key and removes downloads. A confirmed account switch removes the previous account's packages.

Reconnect asks the user to sign in. An already-unlocked grant for the same account is rechecked before the online shell is displayed. A locked download can be verified after device authentication from its online status control. An eligible older revision stays marked as older. Deleted or denied trips and sources with withdrawn required rights are suppressed and their payloads dropped. A temporary network failure preserves eligible saved data and marks the check unavailable. A closed trip remains readable for its owner. A disconnected device learns a remote restriction when it reauthorizes. The local grant expires independently.

## Visual changes

The B07 mobile screenshot showed the offline label below the calendar and outside the first viewport. The selected editorial reference places download status beside the active trip context. B08 places the compact status and saved revision before the schedule on mobile and above the calendar on desktop. It reuses the existing day navigation, itinerary expansion, calendar and Today/Trips layouts. The prepared shell marks Explore and Community online-only. Trip details remain readable without maps, images or a feed.

## Verification scope

| Contracts | Evidence |
| --- | --- |
| FE-29, SP-04, DC-15/27, UAT-08 | B08 storage tests, the clean lock and regression receipt, and separate Windows process tests for preparation, interruption and reopening the same SQLite file. |
| DC-14, AS-20/21, UAT-06/07, SUAT-08 | Prepared Today/Trips, day selection and place retrieval in the host widget and storage tests. Actual owner-phone cold start remains required. |
| DC-16, AX-11, DAT-10/15, UAT-12 | Device/account/expiry checks, sign-out, Viewer denial, source restriction, deletion and reconnect tests. Future ShareGrant variants remain open. |
| DC-22, UAT-11 | Local text, facts and clipboard eligibility without a map or remote media. External navigation remains conditional. |

`.\scripts\verify-prepared.ps1` runs separate Windows Flutter test processes with real SQLite and a fixture protector. The interrupted process deliberately exits after staging, before commit. The next process verifies the previous revision and writes a sanitized manifest and cold-opening receipt. The runner also captures the rendered Flutter widgets. Host results do not attest to Android Keystore or physical-phone behavior.

The API 36 emulator prepared a synthetic guide-derived trip with the Android credential prompt. The checkpoint stopped its Firebase processes, enabled airplane mode, disabled Wi-Fi and mobile data, forced the app to stop, then launched it again. After confirming the device lock it retrieved an eligible address in Today and the second itinerary day in Trips. The runtime, screenshots and RAM samples are under `docs/evidence/b08/`. Preflight sampled 62.5% before Firebase and 64.4% at Android admission. The combined checkpoint peaked at 91.3%, below its 94% stop ceiling. H2 remains open.

The owner confirmed an iPhone and no Mac. The current repo has no admitted signed iOS build or secure-origin browser installation and disconnected cold-start path. Chrome remains online-only. EG-05 requires opening the full prepared itinerary after the laptop and phone network are off and the app has been restarted on the actual phone. Parent acceptance stays unchanged.
