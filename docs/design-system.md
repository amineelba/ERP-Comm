---
version: alpha
name: Global Comm Design System
description: Global Comm ERP's visual language — Vercel's Geist system (stark ink-on-near-white, hairline cards, tight-tracked Geist Sans/Mono type) carried over structurally, with the accent hue replaced by Global Comm's brand blue (#0000FF) wherever Vercel used its own black-primary / #0070f3-link identity. Same restraint, same type scale, same spacing/radius/elevation system — one brand hue instead of Vercel's ink-and-link-blue pairing.
source: adapted from Vercel Geist (see "Adaptation from Vercel Geist" below)

colors:
  brand: "#0000FF"
  brand-deep: "#0000CC"
  brand-soft: "#DCDCFF"
  on-brand: "#ffffff"
  ink: "#171717"
  body: "#4d4d4d"
  mute: "#8f8f8f"
  faint: "#a1a1a1"
  hairline: "#ebebeb"
  hairline-soft: "#f2f2f2"
  canvas: "#fafafa"
  canvas-elevated: "#ffffff"
  link: "#0000FF"
  link-deep: "#0000CC"
  link-soft: "#DCDCFF"
  error: "#ee0000"
  error-deep: "#c50000"
  warning: "#f5a623"
  warning-soft: "#ffefcf"
  warning-deep: "#ab570a"
  success: "#0000FF"
  gradient-brand-start: "#0000FF"
  gradient-brand-mid: "#4d4dff"
  gradient-brand-end: "#dcdcff"

typography:
  display-xl:
    fontFamily: Geist, Arial, sans-serif
    fontSize: 48px
    fontWeight: 600
    lineHeight: 48px
    letterSpacing: -2.4px
  heading-lg:
    fontFamily: Geist, Arial, sans-serif
    fontSize: 32px
    fontWeight: 600
    lineHeight: 40px
    letterSpacing: -1.28px
  heading-md:
    fontFamily: Geist, Arial, sans-serif
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.4px
  label-sm:
    fontFamily: Geist, Arial, sans-serif
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: -0.28px
  mono-eyebrow:
    fontFamily: Geist Mono, ui-monospace, SFMono-Regular, Menlo, monospace
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0
  body-lg:
    fontFamily: Geist, Arial, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0
  body-md:
    fontFamily: Geist, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0
  body-sm:
    fontFamily: Geist, Arial, sans-serif
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0
  button-lg:
    fontFamily: Geist, Arial, sans-serif
    fontSize: 16px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0
  button-md:
    fontFamily: Geist, Arial, sans-serif
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0
  code:
    fontFamily: Geist Mono, ui-monospace, SFMono-Regular, Menlo, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0

rounded:
  none: 0px
  sm: 6px
  md: 12px
  lg: 16px
  pill-category: 64px
  pill: 100px
  full: 9999px

spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 40px
  3xl: 64px
  4xl: 96px
  section: 128px

components:
  nav-bar:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.body}"
    typography: "{typography.body-md}"
    borderColor: "{colors.hairline}"
    padding: "{spacing.sm} {spacing.lg}"
  nav-link:
    textColor: "{colors.body}"
    textColorActive: "{colors.brand}"
    typography: "{typography.body-md}"
    rounded: "{rounded.full}"
    padding: "{spacing.xs} {spacing.sm}"
  button-primary:
    backgroundColor: "{colors.brand}"
    backgroundColorPressed: "{colors.brand-deep}"
    textColor: "{colors.on-brand}"
    typography: "{typography.button-lg}"
    rounded: "{rounded.pill}"
    padding: "0px 14px"
  button-secondary:
    backgroundColor: "{colors.canvas-elevated}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    typography: "{typography.button-lg}"
    rounded: "{rounded.pill}"
    padding: "0px 14px"
  button-primary-sm:
    backgroundColor: "{colors.brand}"
    backgroundColorPressed: "{colors.brand-deep}"
    textColor: "{colors.on-brand}"
    typography: "{typography.button-md}"
    rounded: "{rounded.sm}"
    padding: "0px 6px"
  button-ghost-sm:
    backgroundColor: "{colors.canvas-elevated}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    typography: "{typography.button-md}"
    rounded: "{rounded.sm}"
    padding: "0px 6px"
  button-category-pill:
    backgroundColor: "{colors.canvas-elevated}"
    textColor: "{colors.ink}"
    textColorActive: "{colors.brand}"
    typography: "{typography.button-md}"
    rounded: "{rounded.pill-category}"
    padding: "0px 16px"
  button-icon-circular:
    backgroundColor: "{colors.canvas-elevated}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    typography: "{typography.body-lg}"
    rounded: "{rounded.full}"
    padding: "0px"
  text-input:
    backgroundColor: "{colors.canvas-elevated}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    borderColorFocus: "{colors.brand}"
    typography: "{typography.body-md}"
    rounded: "{rounded.sm}"
    padding: "{spacing.xs} {spacing.sm}"
  feature-card:
    backgroundColor: "{colors.canvas-elevated}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: "{spacing.lg}"
  feature-card-elevated:
    backgroundColor: "{colors.canvas-elevated}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: "{spacing.lg}"
  data-table-row:
    backgroundColor: "{colors.canvas-elevated}"
    borderColor: "{colors.hairline}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rowSelectedBackground: "{colors.brand-soft}"
  status-badge:
    backgroundColor: "{colors.hairline-soft}"
    textColor: "{colors.body}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: "{spacing.xxs} {spacing.xs}"
  code-block:
    backgroundColor: "{colors.canvas-elevated}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    typography: "{typography.code}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
  app-shell-sidebar:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.body}"
    textColorActive: "{colors.brand}"
    activeIndicator: "{colors.brand}"
    borderColor: "{colors.hairline}"
    typography: "{typography.body-md}"
    padding: "{spacing.sm} {spacing.md}"
  hero-band:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.display-xl}"
    padding: "{spacing.section} {spacing.lg}"
  footer:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.body}"
    typography: "{typography.body-md}"
    borderColor: "{colors.hairline}"
    padding: "{spacing.3xl} {spacing.lg}"

---

## Overview

Global Comm ERP's design system is Vercel's **Geist** system carried over structurally — the near-white canvas (`{colors.canvas}` — #fafafa), near-black ink for text and borders (`{colors.ink}` — #171717), hairline card borders (`{colors.hairline}` — #ebebeb), and the tightly-tracked Geist type scale — with **one deliberate substitution**: everywhere Vercel used its own identity color (the `#0070f3` link blue, and the black primary-button fill), Global Comm ERP uses **Global Comm Blue (`{colors.brand}` — #0000FF)** instead. The restraint is Vercel's; the color is Global Comm's.

This keeps the system's core discipline intact — one ink tone carries headings/body/borders, one accent hue carries every interactive/brand signal — while making every primary button, active nav item, link, focus ring, and selected-row state instantly read as Global Comm rather than Vercel.

**Key Characteristics (inherited from Geist, unchanged):**
- Near-black ink (`{colors.ink}`) carries headings, body, and borders on a near-white canvas (`{colors.canvas}`).
- Hairline-bordered white cards (`{colors.hairline}` on `{colors.canvas-elevated}`); depth via 1px border + whisper shadow, never heavy elevation.
- Geist Sans for tightly-tracked display type, Geist Mono for uppercase technical eyebrows and code.
- Two button shapes by context: pill (`{rounded.pill}`) for marketing/primary actions, tight 6px square (`{rounded.sm}`) for app/nav chrome.
- Whitespace is structural; sections breathe at 96–128px, cards sit at 24–32px internal padding.

**What changed for Global Comm:**
- **Primary/accent color is `{colors.brand}` (#0000FF)**, not ink-black and not Vercel blue. It fills primary buttons, marks active nav/tab state, colors links and focus rings, and tints the selected-row background (`{colors.brand-soft}`) — the single hue that says "this is Global Comm."
- **Ink stays neutral.** Headings, body copy, and hairlines remain the #171717/#4d4d4d/#ebebeb ladder — text should never compete with brand color for attention. Brand blue is reserved for things the user can *act on* (buttons, links, active state, selection), matching P3's "server-authoritative, UI-is-not-the-control" spirit: color signals affordance, not decoration.
- **The Vercel multi-hue mesh gradient is dropped.** It was Vercel's own decorative signature (cyan/violet/magenta/amber). Global Comm ERP is an operational app, not a marketing site with a hero — where a gradient wash is used at all (login screen, empty states), it is a monochrome blue bloom (`{colors.gradient-brand-start}` → `-mid` → `-end`), keeping the "one hue only" rule.
- **Semantic colors are untouched.** Error (#ee0000) and warning (#f5a623) stay universal-red/amber — they signal risk, not brand, and must stay legible against both current and future brand colors.
- **`{colors.success}` maps to `{colors.brand}`**, following the same pattern Vercel used (its link-blue doubled as the positive/active signal) — avoids introducing a second saturated hue (e.g. green) into a deliberately one-accent system.

## Colors

### Brand & Accent
- **Global Comm Blue** (`{colors.brand}` — #0000FF): the ERP's entire accent system — primary button fill, links, focus rings, active nav/tab indicators, selected-row tint. Darker press tone `{colors.brand-deep}` (#0000CC), pale wash `{colors.brand-soft}` (#DCDCFF) for selection backgrounds and soft badges.
- **On-brand** (`{colors.on-brand}` — #ffffff): text/icon color on brand-blue fills. Contrast ratio of white on #0000FF is ~8.6:1 — passes WCAG AAA for normal text.

### Surface
- **Canvas** (`{colors.canvas}` — #fafafa): default page background.
- **Elevated** (`{colors.canvas-elevated}` — #ffffff): cards, buttons, inputs, code blocks, table rows.
- **Hairline-Soft** (`{colors.hairline-soft}` — #f2f2f2): faint fill for status badges, alternating rows, inset wells.

### Text
- **Ink** (`{colors.ink}` — #171717): headings, high-emphasis text.
- **Body** (`{colors.body}` — #4d4d4d): paragraphs, table cells, secondary copy.
- **Mute** (`{colors.mute}` — #8f8f8f): captions, metadata, low-emphasis labels.
- **Faint** (`{colors.faint}` — #a1a1a1): placeholders, disabled text.

### Borders
- **Hairline** (`{colors.hairline}` — #ebebeb): the 1px border on every card, input, table row, and divider.

### Semantic
- **Error** (`{colors.error}` — #ee0000), deep press `{colors.error-deep}` (#c50000): validation, destructive actions, overdue/failed states.
- **Warning** (`{colors.warning}` — #f5a623), soft `{colors.warning-soft}`, deep `{colors.warning-deep}`: caution, pending/at-risk states.
- **Success** (`{colors.success}` = `{colors.brand}` — #0000FF): approvals, paid/completed states.

## Typography

Unchanged from Geist: **Geist Sans** (fallback Inter) for all UI/prose, **Geist Mono** (fallback JetBrains Mono) for code and uppercase section eyebrows. Weight is binary — 600 for headings, 500 for buttons/labels/eyebrows, 400 for everything else. Display type carries tight negative tracking (-2.4px at hero scale, -1.28px at section scale); body type sits neutral. See the token table in the frontmatter above for the full scale.

## Layout

4px base spacing scale (`{spacing.xxs}` 4px → `{spacing.section}` 128px), unchanged from Geist. Card interiors at 24–32px; section/page bands at 96–128px vertical rhythm. Centered max-width container (~1200px) for marketing/portal surfaces; the internal app shell uses a fixed sidebar + fluid content area (see `{components.app-shell-sidebar}`), which Geist's own marketing-site layout doesn't need to define — added here because Global Comm ERP is an app, not a landing page.

## Elevation & Depth

Unchanged from Geist: flat hairline by default (Level 0), a whisper micro-shadow for lightly-raised cards (Level 1), and a finely-layered soft shadow for menus/modals/tooltips (Level 2). Depth is deliberately minimal — a crisp 1px hairline before any shadow.

## Shapes

Unchanged from Geist: bimodal radius language — 6px squares for functional/app chrome, full pills for primary actions and category tabs, 12–16px on content cards in between.

## Components

All component specs from Geist carry over one-for-one (`nav-bar`, `text-input`, `feature-card`, `code-block`, etc. — see the token table above), with `backgroundColor`/`textColorActive`/`borderColorFocus` swapped from ink/Vercel-blue to `{colors.brand}` wherever the original spec used its own identity color for an interactive or active state. Two components are added for the ERP app shell (not present in Vercel's marketing-site spec, since it has no authenticated app surface to design for):

- **`app-shell-sidebar`** — persistent left navigation for the authenticated app. Background `{colors.canvas}`, body-grey text `{colors.body}`, active item in `{colors.brand}` with a `{colors.brand}` left-edge indicator bar, bottom/right hairline border.
- **`status-badge`** — small pill for document/workflow status (draft, sent, accepted, overdue, paid, etc.). Neutral hairline-soft fill by default; status color (brand/warning/error) applied per state via the workflow engine's status-to-color mapping (config, not hardcoded — P9).
- **`data-table-row`** — dense list row for the record grids that dominate ERP screens (leads, quotes, invoices, projects). Hairline border, brand-soft tint on selection — Geist's marketing pages have no equivalent since they don't present tabular data.

## Do's and Don'ts

### Do
- Keep the canvas near-white and let near-black ink carry headings, body, and borders — color is reserved for the brand accent, not for text.
- Use `{colors.brand}` (#0000FF) for every primary interactive/brand signal: primary buttons, links, focus rings, active nav/tab state, selected rows.
- Keep the two-button-shape rule: pill for primary/marketing actions, 6px square for app/nav chrome.
- Step the grey text ladder deliberately: ink → body → mute → faint.
- Keep semantic colors (error/warning) universal — never recolor them to brand blue.

### Don't
- Don't tint large surfaces (page backgrounds, big panels) with brand blue — it's an accent system, not a fill system.
- Don't reintroduce Vercel's multi-hue mesh gradient or its cyan/violet/magenta/amber palette — Global Comm ERP is a single-accent-hue system.
- Don't mix button shapes within one context.
- Don't use brand blue for destructive or warning states — those stay red/amber regardless of brand color.
- Don't loosen Geist's tight display-heading tracking.

## Adaptation from Vercel Geist

Source: Vercel's Geist design language (internal analysis, `DESIGNvercel.md`). Global Comm's brand identity supplies exactly one input to this system: **brand color = #0000FF** (Global Comm Blue). Everything else — type scale, spacing scale, radius scale, elevation levels, component geometry — is carried over unchanged, because those are Geist's engineering-grade restraint, not its branding.

Mapping applied:

| Vercel token | Vercel value | Global Comm token | Global Comm value | Rationale |
|---|---|---|---|---|
| `colors.primary` (button fill) | #171717 (ink-black) | `colors.brand` | #0000FF | Primary actions should read as Global Comm, not as unbranded black. |
| `colors.link` | #0070f3 (Vercel blue) | `colors.link` = `colors.brand` | #0000FF | One accent hue for both "brand" and "interactive" — no separate link color needed. |
| `colors.violet/cyan/pink/magenta` + gradient trio | multi-hue | *(dropped)* | — | Those hues are Vercel's own decorative identity; a single-accent system uses only brand-blue tints for any decorative gradient. |
| `colors.ink/body/mute/faint/hairline/canvas` | as specified | unchanged | unchanged | Neutral ladder is brand-agnostic engineering restraint, kept as-is. |
| `colors.error/warning` | as specified | unchanged | unchanged | Semantic, not brand — must stay legible and universally recognizable regardless of brand color. |

This mapping is treated as a standing design decision for Phase 1 (§8, architecture v2.0) and should be revisited only through the change-control process (architecture §22.4) if Global Comm's brand guidelines change.
