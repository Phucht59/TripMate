# Afterglow motion QA

| Pattern | Implemented state and check |
| --- | --- |
| M23 Quick Create | The anchor shows compose or close and holds the page layout. The popover translates 8 px and scales from 0.88 to 1 with a 240 ms entrance and 180 ms reverse travel. Alpha has a separate 140 ms transition. Opening during exit resumes from the current transform and alpha. Dismissal removes menu semantics and input when reverse travel starts. Reduced motion sets the endpoint directly. |
| M23 interruption and focus | Chrome exercised open, close and reopen in rapid succession, outside click and pixel comparison outside the popover. Escape restored the anchor. End and Arrow Up moved through real composer choices. |
| M23 Community anchor | The feed composer uses the same menu and focus behavior as the header. The browser verified Escape and Enter, then left the route with the menu open and used browser Back to confirm it stayed closed. |
| M06 story reaction | The button shows the pending state and uses the confirmed Firestore response to apply the selected heart and count. The browser verified the second photo stays selected while the like commits. A dedicated icon animation and timing trace remain open. |
| M07 Moments | The viewer uses a 280 ms fade in and a 190 ms fade out. The decoded photo reveals over 160 ms. Progress advances for seven seconds after the image is ready and pauses for held pointers, progress controls with focus, explicit pause or a backgrounded page. Reduced motion uses immediate transitions and manual navigation. |
| M09/M13 story composer | Draft dismissal distinguishes full close, unsaved edits and approved draft persistence. Photo and video are fetched within the draft's existing route. Motion traces around dialogs, carousel transitions and errors remain open. |

```powershell
node firebase/tests/browser/afterglow.mjs 7415 .local/afterglow-motion/chrome afterglow --motion --trace-motion --keyboard
```

The Chrome trace captures the repeated Quick Create input and render work between two user-timing marks. The capture after adding the independent alpha controller is in `.local/afterglow-motion-current/chrome/quick-create-trace.json`. Frame-time and timing budget validation remain open.

The download manager progress bar advances at five completed preparation stages. An interrupted server read leaves the first confirmed package visible and replaces the active candidate control with Retry. The indicator reports preparation phases. Per-byte transfer progress and a rendering trace remain open.
