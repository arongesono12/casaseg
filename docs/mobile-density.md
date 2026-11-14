# Compact mobile UI

This continues the compact CasaSeg direction established in the profile and navigation redesign. Brand colors, Inter, property photography, full-width covers, and the existing 18 px card corners remain recognizable.

## Shared sizing

| Element | Rule |
| --- | --- |
| Screen margins | 16 px |
| Section spacing | 16 px |
| Content spacing | 12 px |
| Card padding | 12–14 px |
| Standard controls | Minimum 44 px, content may grow |
| Explicitly large actions | Minimum 48 px |
| Decorative icons | Usually 16–20 px |
| Decorative icon tiles | 32 px |
| Body text | 16 / 22 px |
| Secondary text | 13 / 18 px |
| Metadata | 12 / 16 px |
| Page titles | 24 / 30 px |
| Input text | 16 / 22 px |

`src/constants/mobile-scale.ts` owns typography, control sizes, margins, and density rules. `theme.ts` re-exports them. Small text is not reduced below 12 px. System font scaling remains enabled. The iOS form field falls back to the flexible React Native input at larger font scales rather than clipping text inside a fixed native input height.

## Layout rules

- Put the back control beside the page title instead of reserving a separate row.
- Use short headings and full-width descriptions. Let longer translations wrap.
- Keep decorative icons in a heading row; avoid a full-height icon column beside several lines of content.
- Metrics put the icon beside the label and the value below it.
- Empty states use a small icon, a short explanation, and a content-width action.
- Forms use compact label spacing and consistent horizontal padding. Multiline fields retain enough room to edit.
- Use minimum heights for text-bearing controls, not fixed heights. Actions wrap when their labels or the font scale require more room.
- Keep genuine media, map, avatar, and onboarding composition sizes separate from control density.
- Preserve the fixed iOS top safe area and transparent header treatment from the navigation work.

## Applied surfaces

Shared page headers, primary and secondary buttons, empty/error/loading states, metric cards, form inputs, and phone inputs carry the density changes into screens that use them. Focused adjustments also cover Explore, authentication buttons and role selection, Settings, visits, contracts, payment cards, owner property lists and forms, subscription plans, owner/admin summaries, messaging rows, contact and legal screens, property detail sections, and notification rows.

Property cards keep the previously requested three single-line text rows and 18 px corners. The profile cover and avatar composition retain their approved dimensions.

Success feedback uses the shared `showSuccessToast` action. The banner slides down below the top safe area, expires after 3.5 seconds, and supports manual dismissal and reduced motion. A newer message replaces the previous one; old timers cannot clear it. Modal hosts ensure the banner stays above native sheets without rendering twice. Pending payment information and errors remain inline rather than being mistaken for success.

Explore and Saved share `PROPERTY_GRID` and `propertyGridLayout` for column counts, cell widths, spacing, and maximum width. Both use the same borderless, compact property-card presentation, including fixed widths on incomplete rows.

## Validation

- TypeScript and repository lint checks passed during implementation.
- The 14 typography, touch-target, palette, and contrast checks passed.
- The density-pass full unit run recorded 368 passes and three failures in auth-message localization, encounter lookup, and contract-document content, outside this layout work.
- Five additional toast lifecycle and grid-layout checks passed. Browser interaction checks verified automatic dismissal, replacement, manual close, modal visibility, and expiry when a modal closes, with no runtime errors. The temporary visual-test route was removed after verification.
- Browser previews at 390 px and 320 px cover Explore, Settings in dark mode, Contact, Help, the filter modal, and the menu. The four route checks reported no JavaScript errors or horizontal page overflow. Screenshots were inspected after fonts, images, and opening animations settled.
- The screenshots and machine-readable report are in `docs/compact-ui-preview/`. `scripts/capture-compact-ui.cjs` reruns those checks against a local Expo preview. The captured preview used demo data without loading account credentials.
- Native iOS/Android handset checks, including accessibility font-size and keyboard transitions, remain unverified.
