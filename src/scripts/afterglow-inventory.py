"""Verify the source frames and refresh the inventory columns of the QA ledger."""

import csv
import struct
from collections import Counter
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
HANDOFF = ROOT / "web_demo_design" / "TripMate-V5-Afterglow-Full-371-Frames-Codex-Goal"
LEDGER = ROOT / "docs" / "qa" / "afterglow" / "FEATURE-TRACEABILITY.csv"
GROUPS = {
    "01": ("/today", "TodayScreen", "Confirmed plan and contextual discovery", "FirestoreTrips / FirestoreDiscovery", "tripMeta, tripPlans, catalog", "owner / member"),
    "02": ("/today", "TodayScreen", "First trip and discovery", "FirestoreTrips / FirestoreDiscovery", "tripMeta, catalog", "owner / member"),
    "03": ("/explore", "ExploreScreen", "Singapore catalog and filters", "FirestoreDiscovery.catalog", "catalogReleases", "member"),
    "04": ("/explore", "ExploreScreen", "Search catalog and current feed page", "FirestoreDiscovery.catalog / posts", "catalogReleases, posts", "member"),
    "05": ("/explore?destination=singapore", "ExploreScreen", "Destination filter and places", "FirestoreDiscovery.catalog", "catalogReleases", "member"),
    "06": ("/explore → Place panel", "ContentDetail / AddPlaceToTrip", "Read place and add to itinerary", "FirestoreDiscovery.resolve / FirestoreTripEdits", "catalogReleases, tripMeta, editIntents", "member / trip owner"),
    "07": ("/explore → Guide panel", "ContentDetail / TripSourceAction", "Versioned guide and private copy", "FirestoreDiscovery.resolve / FirestoreTrips", "guideVersions, tripSources, tripMeta", "member / trip owner"),
    "08": ("/trips", "TripsScreen / SharedTrips", "List owned and shared trips", "FirestoreTrips / FirestoreSharing", "tripMeta, tripGrants, tripShareViews", "owner / viewer"),
    "09": ("/trips → New trip", "CreationForm", "Create private trip", "FirestoreTrips", "tripMeta, tripPlans, tripOperations", "owner"),
    "10": ("/trips/:tripId", "TripDetail / WorkspaceEditor", "Day selection and ordering", "FirestoreTripEdits", "tripMeta, tripPlans, editIntents", "owner"),
    "11": ("/trips/:tripId → Activity editor", "Activity editor", "Add catalog or custom activity", "FirestoreTripEdits", "tripPlans, editIntents", "owner"),
    "12": ("/trips/:tripId → Activity editor", "Activity editor", "Edit, remove and confirm", "FirestoreTripEdits", "tripPlans, editIntents", "owner"),
    "13": ("/trips/:tripId", "TripDetail / private notes", "Private trip settings and notes", "FirestoreTripEdits", "tripMeta, tripPrivate, editIntents", "owner"),
    "14": ("/community", "CommunityScreen / AfterglowCreate", "Feed, discussion, reactions and creation", "FirestoreDiscovery / FirestoreSocial", "posts, versions, socialIntents", "member / author"),
    "15": ("/community → Post panel", "ContentDetail", "Read publication and attachments", "FirestoreDiscovery.resolve", "posts, versions, profiles", "member"),
    "16": ("/community → New story", "Composer / GuideEditor", "Draft and publish by content type", "FirestoreSocial", "socialIntents, posts, guideDrafts", "author"),
    "17": ("/explore", "ExploreScreen", "Recognize a place or search manually", "FirestoreDiscovery.catalog", "catalogReleases", "member"),
    "18": ("/saved", "SavedScreen", "Filter private bookmarks", "FirestoreDiscovery.bookmarks / setSaved", "users/{uid}/bookmarks", "bookmark owner"),
    "19": ("/community → Profile panel", "CommunityScreen(author)", "Member profile and publications", "FirestoreDiscovery.profile / posts", "profiles, posts", "member"),
    "20": ("Account → Edit profile", "Account profile editor", "Update name and bio", "FirestoreDiscovery", "profiles", "profile owner"),
    "21": ("Account", "Account panel", "Preferences and account controls", "Active session", "members, profiles", "member"),
    "22": ("/trips/:tripId", "OfflineTripStatus", "Prepare and reopen offline trip", "PreparedDownloads", "Prepared package", "owner"),
    "23": ("/trips/:tripId → Sharing", "Sharing owner panel", "Preview, invite and revoke view access", "FirestoreSharing", "shareIntents, tripGrants, tripShareViews", "owner / viewer"),
    "24": ("Sign-in gate", "SessionGate", "Sign in and verify membership", "Firebase Auth / Firestore", "members", "invited member"),
    "25": ("/inbox", "InboxScreen / Conversation", "Conversation list and messaging", "InboxRepository", "directThreads, directMessages, directThreadReads", "participants"),
    "26": ("/inbox?post=:postId", "Post detail / InboxScreen", "Share a post in conversation", "InboxRepository / FirestoreDiscovery.resolve", "directMessages, posts", "participants and publication audience"),
    "27": ("/trips/shared/:viewId", "SharedItinerary / OfflineTripStatus", "Access and remove prepared itinerary", "FirestoreSharing / PreparedDownloads", "tripShareViews, Prepared package", "owner / viewer"),
    "28": ("Account / /trips/:tripId", "Account / TripDetail / SharedItinerary", "Owner and viewer boundaries", "Firebase Auth / Firestore rules", "members, tripMeta, tripGrants", "owner / viewer / signed-out"),
    "29": ("/community → New story", "Composer", "Audience and trip attachments", "FirestoreSocial", "socialIntents, posts, tripSources", "author"),
    "30": ("Account → Edit profile", "Profile customization", "Profile cover and avatar", "FirestoreDiscovery.updateOwnProfile", "profiles", "profile owner"),
}
MOMENT_VIEWER = (
    "/community → Moment viewer", "CommunityMoments / _MomentViewer",
    "View published cover and navigate author moments",
    "FirestoreDiscovery.postSummary / media gateway", "posts, Storage", "member",
)
DOWNLOADS_MANAGER = (
    "/trips/offline", "OfflineDownloadsScreen / PreparedDownloads",
    "Prepare, retry, open, verify and remove an owner download",
    "FirestorePreparedAuthority / PreparedStorage", "tripMeta, tripPlans, catalog, IndexedDB", "owner",
)
FRAME_WORKFLOWS = {
    "14.02": MOMENT_VIEWER,
    "14.03": MOMENT_VIEWER,
    **dict.fromkeys(("22.01", "22.02", "22.03", "22.04", "22.05"), DOWNLOADS_MANAGER),
}
GAPS = {
    "04.02": "Vietnamese labels, reference page alignment and broader accessibility coverage",
    "04.03": "Reference width, Vietnamese labels and accessibility coverage",
    "09.01": "Global navigation, Vietnamese labels, end date and source selector",
    "09.02": "Vietnamese labels, global navigation and accessibility validation",
    "09.03": "Vietnamese labels, date range and cross-browser accessibility coverage",
    "09.04": "Global navigation, Vietnamese labels, end date and browser coverage",
    "08.02": "Individual trip covers and long-page pagination",
    "08.03": "Individual trip covers, visual comparison and lifecycle labels",
    "08.04": "Reference tab layout and shared projection content",
    "04.05": "Keyboard and spacing comparison against the reference",
    "14.02": "Exact visual and cross-browser comparison",
    "14.03": "Gesture and background interruption coverage",
    "14.04": "Reference layout and focus regression",
    "14.05": "Draft recovery after closing and reopening",
    "14.06": "New-comment motion and interruption trace",
    "14.07": "Following feed",
    "14.08": "Reactions and multiple media",
    "14.09": "Exact visual and composer failure coverage",
    "15.02": "Multiple media",
    "15.03": "Discussion",
    "16.02": "Upload picker",
    "16.03": "Multi-select media",
    "16.04": "Multi-image post",
    "16.08": "Media ordering",
    "16.09": "Cover media",
    "16.10": "Persistent general story draft",
    "17.01": "Recognition provider",
    "17.02": "Recognition provider",
    "17.04": "Recognition provider",
    "17.05": "Recognition provider",
    "19.01": "Account journal",
    "20.01": "Full visual comparison of the profile editor",
    "21.02": "Locale setting",
    "21.03": "Dark-theme visual coverage",
    "22.01": "Exact visual comparison and Singapore offline admission",
    "22.02": "Motion trace and representative package sizes",
    "22.03": "Firefox and Safari network interruption coverage",
    "22.04": "Visual comparison and Singapore offline admission",
    "22.05": "Offline editing scope and Firefox/Safari reconnect coverage",
    "24.02": "Visual comparison and keyboard-only sign-in",
    "24.03": "Connectivity and error-state matrix",
    "25.02": "Directory lookup by display name",
    "27.01": "Offline viewer authority",
    "27.02": "Desktop offline state",
    "27.03": "Desktop offline cleanup",
    "29.01": "Configurable publication audience",
}
COUNTS = {"Desktop": 121, "Toan-trang": 8, "iOS-27": 121, "Android-15": 121}


def dimensions(image):
    with image.open("rb") as file:
        header = file.read(24)
    if header[:8] != b"\x89PNG\r\n\x1a\n" or header[12:16] != b"IHDR":
        raise ValueError(f"Invalid PNG header in {image}")
    return struct.unpack(">II", header[16:24])


def main():
    with (HANDOFF / "docs" / "FRAME-HANDOFF.csv").open(encoding="utf-8-sig", newline="") as file:
        source = list(csv.DictReader(file))
    counts = Counter(frame["Platform"] for frame in source)
    if counts != COUNTS:
        raise ValueError(f"Unexpected frame counts: {counts}")
    existing = {}
    if LEDGER.is_file():
        with LEDGER.open(encoding="utf-8-sig", newline="") as file:
            existing = {(row["platform"], row["frame"]): row for row in csv.DictReader(file)}
    rows = []
    for frame in source:
        platform = frame["Platform"]
        identifier = frame["Frame ID"]
        image, html = frame["PNG reference"], frame["HTML reference"]
        expected = (int(frame["PNG width"]), int(frame["PNG height"]))
        if dimensions(HANDOFF / image) != expected or not (HANDOFF / html).is_file():
            raise ValueError(f"Invalid frame references for {platform} {identifier}")
        candidate = platform in ("Desktop", "Toan-trang")
        group = frame["Group"].split("-", 1)[0]
        gap = GAPS.get(identifier, "") if candidate else ""
        work = FRAME_WORKFLOWS.get(identifier, GROUPS[group]) if candidate else ("",) * 6
        route, component, workflow, api, entities, permission = work
        previous = existing.get((platform, identifier), {})
        rows.append(dict(
            platform=platform, frame=identifier, group=frame["Group"],
            state=frame["Title"], source_png=image, source_html=html,
            overlay=frame["Overlay policy"], motion=frame["Motion IDs"],
            route=route, component=component, workflow=workflow, api=api,
            entities=entities, permission=permission, gap=gap,
            priority="reference" if not candidate else "P1",
            test_case=previous.get("test_case", f"V5-{identifier}" if candidate else ""),
            status=previous.get("status", "NOT TESTED" if candidate else "REFERENCE ONLY"),
            evidence=previous.get("evidence", ""),
        ))
    if len({(row["platform"], row["frame"]) for row in rows}) != len(rows):
        raise ValueError("Duplicate platform and frame ID")
    LEDGER.parent.mkdir(parents=True, exist_ok=True)
    with LEDGER.open("w", encoding="utf-8-sig", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)
    print(f"Verified all {len(rows)} PNG dimensions and HTML paths across {len(GROUPS)} groups.")


if __name__ == "__main__":
    main()
