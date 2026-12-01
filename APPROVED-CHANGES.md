# Approved changes audit — 1.0.18

## Signed test APK — 1 December 2026 (1.0.28, version code 29)

- Includes all current installed design/layout defaults, individual recording
  export, and the requested single-tap Finish & save behavior.
- Built by the checked GitHub workflow, run `46666970000`, from source commit
  `43f1df673657012b6452ad029d676475dcdbce11`, then signed privately using the
  original recovered key. No local rebuild or new signing identity was used.
- All 34 packaged root app assets matched source byte-for-byte. Package,
  version, ZIP alignment and the original signing certificate were verified.
- Signed APK SHA-256:
  `dccd8cea8ad5c64a68da344d997ecd85aa89b47779d253733ae0e7dfbd0ad711`.
- Delivered as `Unscripted-1.0.28.apk` for installation over the existing app.
  The stable update feed remains unchanged pending phone testing.

Reviewed against this design/release conversation on 2 November 2026.

| Approved request | Installed implementation | Status |
| --- | --- | --- |
| Compact Everything dropdown among category chips | Static `libraryFiltersRow` markup and `.library-categories` styles | Fixed in 1.0.18: was incorrectly opt-in through 1.0.17 |
| Remove visible Search by meaning control | Hidden in installed markup and category CSS; search still works | Fixed default in 1.0.18 |
| Faint fading separator below categories | Installed visible divider | Fixed default in 1.0.18 |
| Leave library summary cards unchanged | No library card rendering changes in this correction | Preserved |
| Soft bottom sheet for Everything | `library-type-menu.js`, themed sheet | Included |
| Multiple entry types, Everything reset, remembered selection | Type union in `app.js`, persisted menu selection | Included and covered by tests |
| Compact pair summary-correction footer | Small prompt/input, Cancel left, Update summary right | Included |
| Hide First recording / Recording N on voice notes | No visible headings for audio; IDs and accessible labels preserved | Included |
| Smaller centred soft circles instead of disclosure triangles | 18px circles, centred 12px SVG, flex alignment | Included for disclosures and custom pickers |
| Compact Summary style + Delete entry, indicator beside label | Content-width summary control and shared footer sizing | Included |
| Simple backup home with last success and Back up now | Installed backup overview and persisted last-success field | Included |
| Password not needed each time to back up | Derived key encrypted by Android Keystore in no-backup storage | Included; existing password required once for setup |
| Restore and older backups under Advanced | Installed advanced section; restore needs recovery password | Included |
| Local backup file option | Existing full JSON exporter exposed prominently | Included; current file is unencrypted |
| Clear failed-backup feedback without losing last success | Persistent last error, checked upload/read-back before success | Included |
| Review designs before building APKs | Interactive chat mockups, limited optional appearance feed | Workflow recorded; correction build explicitly requested |

## Why the library layout was missing

The approved library arrangement was kept in a preview preset rather than promoted
into the normal app. `design-preview.js` moved the filter above search and hid the
divider whenever Preview was off. 1.0.18 removes that reversion path and installs
the approved markup and styles directly. Tests cover preview off/on, old cached
category previews, corrupt cache, and returning to installed design.

The 1.0.17 APK was compared byte-for-byte to the source modules for the sheet,
selection, entry corrections, soft-circle disclosures and backup implementation:
those modules were packaged. The omission was the default library layout.

## Still pending — not represented as delivered

- GitHub automated signing/release needs one-time secret setup. Current APKs are
  signed with the original key and provided directly; no stable-feed promotion
  was performed for this correction.
- Broader in-app live-layout previews beyond the current appearance-rule engine.
- True native background backups after the app closes.
- Streaming/resumable large-library export and restore, and confirmation of local
  export completion. Existing cloud limits remain 24 MB per clip, approximately
  8 MB for text metadata and 250 MB for restore audio in this version.
- Diagnose the previously reported cloud failure from an actual error or log.
- Real-device visual checks and hardware-backed key-storage lifecycle testing.

These future items are tracked in BACKLOG.md. The approved backup screen does not
imply these larger storage changes have been implemented.


## Approved compact entry layout — 2 November 2026 (1.0.19, version code 20)

- Slim joined toolbar for Refresh summary, Another perspective and Write a thought.
- Clarify beside the summary heading; compact correction editor with Cancel left and Update summary right. Manual Edit remains available.
- Topics scroll horizontally in one row; reduced section spacing and fading divider.
- Recording row: small Play, seek track with 9px thumb, duration, Transcript, then information. Controls share a centre line with equal 8px separator padding.
- Recording date/time appears only when information is opened. Transcript expansion and search-to-transcript continue to use the same per-recording content.
- Smaller red Delete entry; recording names remain available to accessibility and playback metadata.
- Installed default, independent of appearance preview. No audio, transcripts or stored entries migrated.

Validation: all 15 Android workflow checks pass; DOM interaction check covers info, transcript/rerender state, written notes, clarification draft/save/cancel and focus. Browser rendering could not be checked in this environment (browser download failed). Local APK built and signed with the original certificate; packaged UI assets match source byte-for-byte. Phone acceptance remains pending. Delivered directly without stable-feed promotion.


## Home text capture — 1.0.20 (3 November 2026)

Small themed Write a thought button below the main microphone. Written thoughts save locally as normal entries, with a title from the first line, and support adding recordings later. Cancel and blank submissions create no empty entries; failed saves retain text and repeated taps cannot duplicate a pending save. Existing entry text additions remain supported. All 16 workflow checks pass. Local APK signed with the original certificate; bundled assets verified against source. Phone acceptance pending; stable feed unchanged.
