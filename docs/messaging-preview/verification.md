# Messaging visual verification — 2026-11-15

Reviewed the actual ConversationRow, MessageListHeader, ChatHeader, and MessageComposer components in an isolated local preview with sample data and local callbacks. No account messages were sent or deleted. The temporary preview route and runner were removed after verification.

## Browser checks

| Viewport | Theme | Result |
| --- | --- | --- |
| 390 × 844 | Light | Passed |
| 360 × 844 | Light | Passed |
| 320 × 844 | Dark | Passed |

At every width, checked inbox, revealed archive/delete controls, archive navigation, composer, disabled empty send, clearing after sending, and visit shortcut. No horizontal overflow or page runtime errors. Single-line composer height is at most 48 px. Screenshots are saved alongside this report as inbox-, actions-, and chat- PNGs named by width.

Visual review confirmed compact avatars, single-line message previews and property labels, aligned timestamps and unread badges, and compact header actions. Shared controls retain 44 px tap targets with 18–20 px action icons.

Removed Android's extra font padding from unread counters and composer; aligned multiline input text to the top. The composer now starts with one line instead of the browser textarea's default two-line space. Text scaling remains enabled.

## Validation and limits

TypeScript and Expo lint passed. These screenshots use React Native Web in Edge; they are not native iOS or Android captures. No Android device or configured emulator was available, and this Windows environment cannot run an iOS simulator. Native keyboard behavior, safe-area integration, system text scaling, and native swipe/ripple rendering still require device verification on both platforms.
