# Cyfamod SMS mobile brand asset plan

This document is the implementation and release map for the approved `v1.0`
staff and student brand package under `assets/brand/`.

## Source of truth

| Brand role | Primary   | On primary | Shared structural color |
| ---------- | --------- | ---------- | ----------------------- |
| Student    | `#FF9D01` | `#0D1B3D`  | `#0D1B3D` deep navy     |
| Staff      | `#4C3FBF` | `#FFFFFF`  | `#0D1B3D` deep navy     |

`EXPO_PUBLIC_ROUTE` selects the role. App code must use semantic theme tokens
(`primary`, `primary-foreground`, `secondary`) instead of embedding these
values in screens.

## Usage map

| Asset                                      | Runtime or release use                       | Integration                                                |
| ------------------------------------------ | -------------------------------------------- | ---------------------------------------------------------- |
| `app-icon-1024.png`                        | Expo/iOS application icon                    | Selected per route in `app.config.ts`                      |
| `adaptive-icon-foreground-1024.png`        | Android adaptive icon foreground             | Selected per route; deep navy is the configured background |
| `splash-icon-1024.png`                     | Native launch splash mark                    | Selected per route in the splash-screen plugin             |
| `horizontal-logo-lockup.png`               | Optional wide-format collateral              | Use only in layouts explicitly designed for a wide mark    |
| `horizontal-logo-lockup-reversed.png`      | Optional wide-format dark collateral         | Use only in layouts explicitly designed for a wide mark    |
| `icon-256.png`                             | In-app horizontal brand row and icon-only UI | Used by `Logo`; its `icon` variant hides the text          |
| `icon-16.png` / `icon-32.png`              | Web favicon and very small UI contexts       | `icon-32.png` is selected per route for web                |
| `icon-64.png` / `icon-128.png`             | Future notifications, shortcuts, and docs    | Import only when a concrete use exists                     |
| `google-play-icon-512.png`                 | Play Console store listing                   | Upload manually; do not import into application code       |
| `google-play-feature-graphic-1024x500.png` | Play Console feature graphic                 | Upload manually; do not import into application code       |
| `source/*.svg`                             | Preferred editable master for future exports | Source only; never import directly into the app            |
| `source/*.pdf`, `source/*.eps`             | Print/design handoff                         | Source only; never import into the app                     |

Metro includes only statically imported runtime images. Keeping store and
source files in the repository does not put them into the shipped JavaScript
bundle.

## Implemented now

1. Both complete role packages are tracked under `assets/brand/staff/` and
   `assets/brand/student/`.
2. `app.config.ts` selects the correct native icon, adaptive foreground,
   splash mark, and favicon from `EXPO_PUBLIC_ROUTE`.
3. The shared `Logo` component renders the role crest beside the app name and
   role label, selects high-contrast text for dark surfaces, and preserves an
   icon-only option.
4. Theme primary, foreground, accent, ring, and auth-gradient values are
   route-aware; shared screens continue to use semantic tokens.

## Release checklist

Before publishing either app:

1. Run `npm run build:staff` and `npm run build:student`.
2. Build native staff and student previews and verify launcher masking on a
   physical Android device and an iOS simulator/device.
3. Verify the native splash and in-app landing screen do not crop the lockup.
4. Verify the horizontal crest/name/role row on white auth cards and dark
   landing backgrounds.
5. Verify focus, buttons, badges, charts, and dark mode use the active role
   color with readable foreground text.
6. Upload each role's 512px Play icon and 1024x500 feature graphic to its own
   Play Console listing.
7. Capture store screenshots only after the matching role build passes visual
   review.

## Change rules

- Do not overwrite the masters with screenshots or recompressed exports.
- Create a new versioned handoff when the crest, lockup, colors, or safe area
  changes.
- Keep the same filenames for compatible replacement exports so Expo config
  and app imports remain stable.
- Update `assets/brand/manifest.json` and this document whenever an asset gains
  a new production use.
