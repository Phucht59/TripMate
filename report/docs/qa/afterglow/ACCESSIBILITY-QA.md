# Afterglow accessibility QA

## Verified in Chrome

- Browser zoom at 100%, 125%, 150% and 200% used a separate temporary Chrome profile per level. Browser document widths were 1422, 1138, 948 and 711 CSS px. Device-pixel ratios verified the real zoom factors. All four Quick Create rows fit inside the viewport and Escape dismissed the menu. The test uses Chromium's default zoom setting. [Chromium zoom preferences](https://chromium.googlesource.com/chromium/src/+/refs/heads/main/chrome/common/pref_names.h)
- A keyboard interaction closed Quick Create with Escape, reopened it with Enter from the restored anchor, then chose the travel-tip editor using End, Arrow Up and Enter. Separate route captures used reduced motion.
- The Moments viewer was exercised with reduced motion. It exposes a dialog heading, labeled previous and next controls, and manual navigation with Left and Right. The browser used Left, Escape and the visible close control. The modal remained usable at 512 CSS px.
- Representative calculated contrast ratios are 14.76:1 for light ink on ivory, 6.66:1 for white on action coral, 15.87:1 for dark body text on its canvas and 6.63:1 for selected dark coral on its tint.
- The profile cover and avatar chooser exposes six mutually exclusive checked choices. Chrome and Edge keyboard-selected a preset with Space, canceled a draft selection and confirmed the saved choice; receipts are in .local/afterglow-profile-photo-picker/{chrome,edge}/. This does not replace full tab-order or screen-reader testing.

```powershell
. ./.local/activate.ps1
node firebase/tests/browser/afterglow-zoom.mjs 7415 .local/afterglow-zoom
node firebase/tests/browser/afterglow.mjs 7415 .local/afterglow-keyboard afterglow --keyboard
```

Browser evidence is in `.local/afterglow-zoom-prefs/`, `.local/afterglow-draft-keyboard/chrome/` and `.local/afterglow-current/chrome/`. Full keyboard traversal, screen reader testing, high contrast, Vietnamese UI copy and browser zoom outside the sampled Quick Create path remain open.
