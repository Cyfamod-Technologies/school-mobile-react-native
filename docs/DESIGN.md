# Design Language

The visual language for this app (staff + student/parent). It is the single
reference for how screens should **look**: tokens, type, spacing, components, and
screen patterns. For how the code should be **written**, see
[SKILL.md](./SKILL.md); for how it is **organized**, see
[architecture.md](./architecture.md).

This language was synthesized from a set of reference apps (exam/education SaaS,
food ordering, and several fintech kits). We took the **structural** patterns
they share — stat tiles, gauge/donut analytics, card rows, segmented controls,
greeting headers, modal detail views — and kept our existing **Cyfamod brand**
(student orange or staff purple, with shared deep navy). Do not copy any single
reference screen; reach for these shared patterns instead.

The tokens below are the source of truth in [`src/lib/colors.ts`](../src/lib/colors.ts)
and are exposed as Tailwind color names via [`tailwind.config.ts`](../tailwind.config.ts).
**Always style with the token name (`bg-primary`, `text-muted-foreground`), never
a raw hex.**

---

## 1. Personality

- **Professional** — this is a school/exam management product; it must read as
  trustworthy and calm, not playful or loud.
- **Modern & minimal** — generous whitespace, few borders, soft elevation.
- **Educational & focused** — data (results, attendance, analytics) is the star;
  chrome recedes.
- **Friendly** — warm role accents and rounded geometry keep it approachable.

When a design decision is ambiguous, choose the calmer, more spacious option.

---

## 2. Color

The app is **light-first**. A dark palette exists for infra completeness but is
hidden behind `EXPO_PUBLIC_ENABLE_THEME_SWITCH`. Design for light; verify dark
does not break.

### Brand

The active app route selects the role color. Components continue to use the
same semantic token names, so shared screens do not branch on staff/student.

| Role               | Token                  | Light                   | Dark                    |
| ------------------ | ---------------------- | ----------------------- | ----------------------- |
| Student primary    | `primary`              | `#FF9D01`               | `#FF9D01`               |
| Staff primary      | `primary`              | `#4C3FBF`               | `#4C3FBF`               |
| On student primary | `primary-foreground`   | `#0D1B3D`               | `#0D1B3D`               |
| On staff primary   | `primary-foreground`   | `#FFFFFF`               | `#FFFFFF`               |
| Shared secondary   | `secondary`            | `#0D1B3D`               | `#172A55`               |
| On secondary       | `secondary-foreground` | `#F8FAFC`               | `#F8FAFC`               |
| Role tint          | `accent`               | orange/purple soft tint | orange/purple dark tint |
| On role tint       | `accent-foreground`    | role-aware              | role-aware              |

### Surfaces & text

| Role            | Token              | Light        | Dark         |
| --------------- | ------------------ | ------------ | ------------ |
| App background  | `background`       | `#F8FAFC`    | `#0B0F14`    |
| Body text       | `foreground`       | `#334155`    | `#F8FAFC`    |
| Card surface    | `card`             | `#FFFFFF`    | `#03060880`  |
| Card text       | `card-foreground`  | `#334155`    | `#F8FAFC`    |
| Muted surface   | `muted`            | `#EEF2F7`    | `#1E293B`    |
| Muted text      | `muted-foreground` | `#64748B`    | `#CED1DB`    |
| Border / hairln | `border`           | `#CBD5E1`    | `#1E293B`    |
| Input border    | `input`            | `#CBD5E1`    | `#0B0F1480`  |
| Focus ring      | `ring`             | role primary | role primary |
| Skeleton        | `skeleton`         | `#D5DEE8`    | `#334155`    |

### Semantic / status

| Role        | Token         | Light     | Dark      | Use                                  |
| ----------- | ------------- | --------- | --------- | ------------------------------------ |
| Success     | `success`     | `#16A34A` | `#22C55E` | Pass, present, positive delta, done  |
| Warning     | `warning`     | `#D97706` | `#F59E0B` | Pending, caution, medium priority    |
| Destructive | `destructive` | `#DC2626` | `#EF4444` | Fail, absent, negative delta, danger |

### Auth gradient

Auth screens use a route-aware brand gradient via `useThemeColors()`:
`authGradientStart` → `authGradientEnd` over `authBackground`. Staff uses the
purple family; student uses the shared deep-navy family so the orange lockup
keeps sufficient contrast.

### Color rules

- **One brand accent per screen.** The active role color marks the single
  primary action and key highlights; overuse cheapens it.
- **Navy is for structure**, not decoration — headers, the segmented-control
  track, high-emphasis secondary buttons.
- **Status colors are reserved for meaning** (pass/fail, up/down, priority).
  Never use `success`/`destructive` for ordinary emphasis.
- **Tint, don't saturate.** For icon chips and soft fills use `/10`–`/20`
  opacity of a token (`bg-primary/15`, `bg-success/10`), matching the existing
  `SectionCard` and `Badge` patterns.
- **No decorative gradients** on content surfaces, and **no hardcoded hex** — if
  a color is missing, add a token to `colors.ts`.
- **Opacity modifiers work on `bg-*` token utilities but NOT on `text-*` token
  colors.** Because the palette lives in hex-valued CSS variables,
  `text-secondary-foreground/70` falls back to **black** (verified on web),
  while `bg-primary/15` renders correctly. For **muted text on a colored
  surface** (e.g. labels on the navy hero) use the full token
  (`text-secondary-foreground`) and vary size/weight for hierarchy, or a static
  color with opacity (`text-white/70`). Never put a `/opacity` on a token text
  color.

---

## 3. Typography

Font family is **DM Sans**, loaded at root. Use the Tailwind family classes;
never load a new font without adding it to the root `useFonts` call.

| Weight   | Class                | Font file       |
| -------- | -------------------- | --------------- |
| Regular  | `font-sans`          | DMSans-Regular  |
| Medium   | `font-sans-medium`   | DMSans-Medium   |
| Semibold | `font-sans-semibold` | DMSans-SemiBold |
| Bold     | `font-sans-bold`     | DMSans-Bold     |

> Note: the `font-semibold`/`font-bold` Tailwind weight utilities also render,
> but prefer the family classes above so the correct DM Sans file is used.

### Scale

| Role         | Size / class      | Weight   | Use                                                 |
| ------------ | ----------------- | -------- | --------------------------------------------------- |
| Screen title | 30 / `text-3xl`   | Bold     | The page H1 (Students, Results, …) and hero numbers |
| Heading      | 24 / `text-2xl`   | Bold     | Greeting header, prominent sub-headings             |
| Section (H2) | 18–20 / `text-xl` | Semibold | Card titles, section headers                        |
| Subtitle     | 16 / `text-base`  | Semibold | List row titles, emphasized labels                  |
| Body         | 16 / `text-base`  | Regular  | Default paragraph / values                          |
| Label        | 14 / `text-sm`    | Medium   | Form labels, secondary row text                     |
| Caption      | 12–13 / `text-xs` | Medium   | Metadata, deltas, chip text, timestamps             |

### Type rules

- **Body text is `text-foreground`; supporting text is `text-muted-foreground`.**
- **One H1 per screen.** Everything else steps down.
- Keep line length comfortable; use `leading-5`/`leading-6` for multi-line
  descriptions (as in `SectionCard`).
- **No tiny text.** Never go below `text-xs` (12) for anything a user must read.
- Numbers in metric tiles may pair a large value with a small unit/suffix
  (`$3,540` + `.00`) — the large part is `text-2xl`+ bold, the suffix
  `text-sm text-muted-foreground`.

---

## 4. Spacing & layout

A **4-point scale** (Tailwind's default `1 = 4px`). Prefer these steps:
`1 (4) · 2 (8) · 3 (12) · 4 (16) · 5 (20) · 6 (24) · 8 (32)`.

| Context                        | Value                   |
| ------------------------------ | ----------------------- |
| Screen horizontal padding      | `px-4`–`px-5` (16–20)   |
| Card inner padding             | `p-4`–`p-5` (16–20)     |
| Gap between stacked cards      | `gap-3`–`gap-4` (12–16) |
| Gap between major sections     | `gap-6` (24)            |
| Gap inside a row (icon ↔ text) | `gap-3`–`gap-4`         |
| Grid gutter (stat tiles)       | `gap-3` (12)            |

### Layout rules

- **Always wrap scrollable screens in `<Screen>`** (`src/components/screen.tsx`)
  — it owns safe-area insets and horizontal padding. Never re-implement insets.
- **Screen background is `bg-muted`**, not `bg-background` — the slightly
  grayer surface lets white cards float. Use `<Screen className="bg-muted">`
  consistently; white (`bg-card`) is reserved for cards, not the page.
- **Single-column, mobile-first.** Content is a vertical stack of full-width
  cards and sections. The only grids are compact 2-up stat tiles.
- **No desktop tables.** Tabular data (results, attendance, roster) becomes
  card rows or a compact list, not a scrolling spreadsheet.
- **Breathe.** When unsure, add space rather than pack tighter. Large touch
  targets over density.

---

## 5. Shape, elevation & motion

### Radius

| Element                         | Radius             |
| ------------------------------- | ------------------ |
| Buttons, chips, pills, avatars  | `rounded-full`     |
| Standard card / surface         | `rounded-2xl` (16) |
| Feature / hero card             | `rounded-[28px]`   |
| Inputs, segmented control track | `rounded-xl` (12)  |
| Active segment, small tiles     | `rounded-lg` (8)   |
| Icon chips (in rows)            | `rounded-2xl` (16) |

### Elevation

- Use the shared **`cardShadow`** from [`src/components/ui/card.tsx`](../src/components/ui/card.tsx)
  for every floating surface — a **soft** shadow (color `#0F172A`, opacity 0.06,
  radius 8, elevation 2). Reuse it; don't re-declare shadow props.
- **Prefer soft elevation over visible borders.** Cards float on the tinted
  background; hairline `border` is only for inputs, dividers, and dense lists.
- **Avoid large/dark shadows** and **never nest a card inside a card.** Group
  related content with spacing and section headers instead.

### Motion

- Subtle and quick: **150–250ms**, ease-out. Motion should confirm an action,
  never decorate.
- Pressables use `active:opacity-70` (see `SectionCard`) for touch feedback.
- Prefer layout/opacity transitions; avoid bouncy or long animations.

---

## 6. Components

Build from `src/components/ui` first. These are the canonical primitives — their
current API is the contract; extend variants rather than forking.

### Button (`ui/button.tsx`)

- Pill shape (`rounded-full`), label `font-semibold`.
- Variants: `default` (role-color filled — the primary action), `secondary` (navy
  filled), `outline`, `ghost`, `destructive`. Sizes: `sm · default · lg · icon`.
- **One `default` (primary) button per screen.** Secondary actions use
  `outline`/`ghost`/`secondary`.
- Built-in `loading` (spinner matches label color) and `disabled` (opacity 0.5)
  states — use them, don't hand-roll.

### Card (`ui/card.tsx`)

- `rounded-2xl bg-card p-4` + `cardShadow`. The default container for any grouped
  content. Compose stat tiles, list rows, and charts inside it.

### SectionCard (`ui/section-card.tsx`)

- Tappable navigation row: leading tinted icon chip (`bg-primary/15`, 48×48,
  `rounded-2xl`), title + description, trailing chevron in a `bg-muted` circle.
- The pattern for "menu"/settings/entry-point lists.

### Badge (`ui/badge.tsx`)

- Pill chip, optional leading `dot`. Variants: `default` (role color),
  `success`, `destructive`, `warning`, `outline`. Theme-aware fills.
- **Status & priority indicators.** Map meaning to variant:
  `success` = pass/present/done, `warning` = pending/medium, `destructive` =
  fail/absent/urgent, `outline`/`default` = neutral tags.

### SegmentedControl (`ui/segmented-control.tsx`)

- Track `bg-secondary p-1 rounded-xl`; active segment `bg-card rounded-lg`.
- In-context view switching (e.g. `MCQ · Written · Viva`, `Term 1 · Term 2`,
  `Featured · Top`). Set `scrollable` when options overflow.

### Other primitives

`accordion · avatar · checkbox · input · modal · select · skeleton`. Prefer
these over new components. **Detail/filter panels use `modal`** (a centred
card that fades in over a dimmed backdrop), not a full-screen route.

### Forms

- Use **`FormField`** (`src/components/forms/form-field.tsx`) with React Hook
  Form + Zod — not hand-wired `Controller` + `Input`.
- **Label above the field.** Rounded input (`rounded-xl`), `border-input`,
  visible focus via `ring`. `FormField` handles keyboard type, autocomplete,
  the error line, and the password show/hide toggle from its `type` prop.
- OTP entry is a row of single-character boxes (`type="otp"`); large numeric
  keypads use the numeric keyboard, never a custom pad unless designed.

---

## 7. Composed patterns

Recurring compositions synthesized from the references. Build these from the
primitives above.

### Greeting header

Top of an authenticated home screen: `Good Morning, {name}` (H1) + date caption
on the left, notification/action icon buttons (`Button` `icon`/`ghost`) on the
right. Optionally a full-width primary CTA below (e.g. "Add New Exam",
"Invite Students").

### Stat / metric tile

A small `Card` holding: a tinted icon chip, a caption label, a large value, and a
delta `Badge` (`success` for ▲, `destructive` for ▼). Lay out **two per row** in
a `gap-3` grid for KPIs (Total Students, Average Score, Attendance %, Pass Rate).

### Section header + list

Row with a Section-weight title on the left and a `ghost` "See all" action on
the right, followed by a stack of **list rows**: leading circular avatar/icon
chip → title + subtitle → trailing value/`Badge`/chevron. Right-aligned values
carry status color (score, +/- change).

### Analytics blocks

Charts live inside `Card`s with a title + optional range `SegmentedControl`:

- **Donut / gauge** with a centered total (enrollment, pass rate) — role color +
  navy + one muted tone; avoid rainbow fills.
- **Line / area** for trends over terms, with a tooltip bubble on the active
  point.
- **Bar** for per-subject/per-term comparisons.
- **Progress bars** for goals/completion (`bg-muted` track, `bg-primary` fill).
- **Heatmap / radar** for performance-by-subject, using a single-hue intensity
  ramp (role color or navy), not multi-color.

Keep charts legible: label axes sparingly, lead with the headline number, use
brand + status colors only.

### Onboarding

Full-bleed illustration → title (H1) → one-line subtitle
(`text-muted-foreground`) → progress dots → single primary `Button`, with a
quiet secondary ("Skip"/"Sign in") beneath.

---

## 8. Required states

**Every screen and data surface must handle all of these** — a screen is not
done until it does (enforced in [SKILL.md](./SKILL.md)):

- **Loading** — `skeleton` primitives mirroring the final layout, not a bare
  spinner mid-screen.
- **Empty** — centered illustration/icon + one line of context + a primary
  action where relevant ("No exams yet — Add your first").
- **Error** — friendly message + Retry; never a raw error string.
- **Refresh** — pull-to-refresh on scrollable lists.
- **Keyboard** — inputs stay visible; forms scroll and dismiss on tap-away.
- **Offline** — respect the global `OfflineBanner`; don't duplicate it.

---

## 9. Accessibility

- **Minimum touch target 44×44.** Size small icon buttons with padding to reach
  it (`size="icon"` + adequate hit area).
- **Every interactive element** gets `accessibilityRole` + `accessibilityLabel`
  (and `accessibilityHint` where useful) — as `SectionCard` does.
- **Contrast:** body text `foreground` on `card`/`background` meets AA. Don't
  place `muted-foreground` on tinted fills for essential text.
- **Never encode meaning by color alone** — pair status color with a label,
  icon, or `Badge` text (pass/fail, present/absent).
- Respect Dynamic Type where feasible; don't hard-clamp font scaling on content.

---

## 10. Do / Don't

**Prefer**

- ✓ Calm, spacious single-column layouts
- ✓ Large touch targets and legible type
- ✓ Soft elevation, few borders, generous radius
- ✓ One role-color primary action per screen
- ✓ Status color reserved for real status
- ✓ Tokens for every color; `Screen` for every scroll view

**Avoid**

- ✗ Desktop tables and dense spreadsheets
- ✗ Tiny text (< 12) and cramped spacing
- ✗ Large/dark shadows and nested cards
- ✗ Decorative gradients on content
- ✗ Hardcoded hex or a second accent color
- ✗ Generic admin-dashboard chrome that buries the data
