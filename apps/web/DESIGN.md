---
name: Spendio
description: A personal money tracker for Indonesia, set by each person to look the way they want.
colors:
  paper: "#f3f5f8"
  surface: "#ffffff"
  ink: "#0f172a"
  ink-soft: "#5b6577"
  rule: "#e4e8ee"
  rule-strong: "#d0d7e1"
  accent-green: "#15803d"
  accent-contrast: "#ffffff"
  income: "#147a3a"
  warning: "#a16207"
  danger: "#dc2626"
  paper-dark: "#0b1220"
  surface-dark: "#121a2b"
  raised-dark: "#172137"
  ink-dark: "#e7ecf3"
  ink-soft-dark: "#97a3b6"
  rule-dark: "#222e45"
  accent-green-dark: "#4ade80"
  income-dark: "#4ade80"
  danger-dark: "#f87171"
typography:
  display:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2rem, 10.5vw, 2.75rem)"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  headline:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
    lineHeight: 1.55
    letterSpacing: "-0.025em"
  money:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 700
    lineHeight: 1.4
    fontFeature: "tnum"
  body:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.43
  label:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.4
  tab-label:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 700
    lineHeight: 1.2
  sentence:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(3rem, 5vw, 4.75rem)"
    fontWeight: 800
    lineHeight: 1.04
    letterSpacing: "-0.04em"
    fontFeature: "tnum"
  section-title:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.035em"
  auth-heading:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  evidence-sentence:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
rounded:
  sm: "0.45rem"
  md: "0.6rem"
  lg: "0.75rem"
  xl: "1.05rem"
  2xl: "1.35rem"
  3xl: "1.65rem"
  full: "9999px"
spacing:
  unit: "0.25rem"
  unit-compact: "0.2125rem"
  card: "1rem"
  card-lg: "1.25rem"
  page-phone: "1rem"
  page-tablet: "1.5rem"
  page-desktop: "2.5rem"
  section-gap: "1.5rem"
  public-gutter-phone: "1.25rem"
  public-gutter-tablet: "2rem"
  public-gutter-desktop: "4rem"
  public-section-phone: "4rem"
  public-section: "6rem"
components:
  button-primary:
    backgroundColor: "{colors.accent-green}"
    textColor: "{colors.accent-contrast}"
    typography: "{typography.body}"
    rounded: "{rounded.xl}"
    padding: "0 16px"
    height: "44px"
  button-outline:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "0 16px"
    height: "44px"
  input:
    backgroundColor: "#f3f4f5"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "4px 14px"
    height: "48px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.2xl}"
    padding: "{spacing.card}"
  balance-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.display}"
    rounded: "{rounded.3xl}"
    padding: "{spacing.card-lg}"
  nav-item-active:
    backgroundColor: "#eaf4ee"
    textColor: "#14663a"
    rounded: "{rounded.xl}"
    padding: "10px 12px"
  tab-bar-add:
    backgroundColor: "{colors.accent-green}"
    textColor: "{colors.accent-contrast}"
    rounded: "{rounded.2xl}"
    size: "56px"
  sheet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.3xl}"
  month-chip:
    textColor: "{colors.ink-soft}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "0 12px"
    height: "36px"
  month-chip-selected:
    backgroundColor: "#eaf4ee"
    textColor: "#14663a"
    rounded: "{rounded.full}"
  heat-cell:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "4px 6px"
    height: "44px"
  auth-form-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    width: "44%"
  auth-evidence-panel:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
  auth-compact-panel:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.3xl}"
    padding: "{spacing.card}"
---

# Design System: Spendio

## Overview

**Creative North Star: "The Familiar Money App, Played Straight"**

Spendio looks like the money apps people in Indonesia already trust, and it is built to their standard of craft. One thumb logs a purchase seconds after paying, and the balance reads at a glance. The world is quiet on purpose. The ground is cool near-white, the surfaces are white and lift on a soft shadow, the ink is deep slate, and corners are generously rounded. One accent colour does a small, fixed job. Every number is set in one friendly grotesk, extra-bold and tabular, so money stands out from its labels and lines up in columns.

The look belongs to the person using it. The accent (six presets or any custom colour), colour mode, corner scale, density and typeface are all Appearance settings. They are stored on the account through the preferences API and applied as attributes on `<html>` before the first paint, so every rule below is written in tokens, never in fixed values. The defaults (green, soft corners, comfortable density, Manrope, system mode) are the canon direction. Dark mode keeps the same structure on deep slate and swaps the shadows for hairlines.

The visual rejections are the owner's: no generic admin-dashboard template (stat-card grids and charts under a sidebar), nothing gamey or busy, no stiff bank app, and no themed costume.

The public pages (the landing page, sign in and sign up) are the same world in Persuade mode, not a marketing skin over it. They use the same ground, cards, ink, accent and type. The landing page shows one sample year as Insights would read it back: one sentence the size of a headline, with the app's own cards as the evidence, and sections the visitor can operate. It has no slogan beside a phone mockup and no feature-icon grid. Sign in and sign up are Operate pages, so the form leads and a sample month sits beside it as supporting evidence.

**Key Characteristics:**
- Cool near-white ground (#f3f5f8) with white cards; deep slate (#0b1220) in dark mode.
- One accent, used only for the primary action, the active tab or nav item, and selection.
- Manrope throughout, with extra-bold tabular figures for money; Atkinson Hyperlegible Next as the legible option.
- Income green with "+", spending in ink with a true minus (U+2212), red only for overspend and negatives.
- Phones get a bottom tab bar and bottom sheets. Desktop gets a 15rem sidebar and a full-width canvas capped at 1920px.
- Public pages lead with a live sentence about a sample month, prove it with working pieces of the app, and label every sample figure as sample.

## Colors

The palette is cool slate neutrals with one user-chosen accent and a few colours that carry fixed meanings.

### Primary
- **Accent** (default green #15803d light, #4ade80 dark): the user's colour. The presets are Green, Blue #2563eb, Red #dc2626, Purple #7c3aed, Amber #b45309 and Slate #475569, each with a dark-mode partner. A custom hex gets its dark-mode value by mixing 30% toward white, and its contrast text is chosen by luminance (`customAccentTokens` in `src/lib/appearance.ts`). It fills the primary button, the tab-bar Add button and the dashboard's Add tile. It colours the active tab label and the brand mark.
- **Accent tint** (`--accent`: the accent mixed 9% into the surface, 16% in dark; text is the accent mixed 75% into ink): the active sidebar item, selected toggles and chips, active filter chips, the avatar initial, and the one-time `fresh-row` flash on a row that was just saved.

### Neutral
- **Paper** (#f3f5f8, dark #0b1220): the page ground.
- **Surface** (#ffffff, dark #121a2b): cards, the sidebar, the tab bar. Popovers and sheets use **Raised** (#ffffff, dark #172137).
- **Ink** (#0f172a, dark #e7ecf3): text, spending amounts, and the strongest chart mark.
- **Ink Soft** (#5b6577, dark #97a3b6): secondary text, labels, axis ticks.
- **Rule** (#e4e8ee, dark #222e45) for row dividers. **Rule Strong** (#d0d7e1, dark #2e3c58) for input and outline-button borders.
- **Secondary / Muted** (ink mixed 5% and 4% into the surface): input fills, segmented-control tracks, hover rows.
- **Ink steps** (`ink(percent)` in `components/insights/parts.tsx`: `color-mix(in oklab, var(--color-foreground) N%, var(--color-card))`): one hue in many steps that works in both modes. These are the only fills for charts, heatmaps and meters. 100% marks the selected period, 24% the others, and 9% a meter track.
- **Heat grid shades** (`SHADES` in `components/marketing/month-calendar.tsx`): the public pages' daily calendar puts each spending day into a quartile of the month and fills it with `ink()` at 8%, 20%, 66% or 90%. A day with no spending stays the card colour with a Rule border. Day numbers and amounts are Ink on the two light shades and the card colour on the two dark ones. The steps are set so both pairs clear 4.5:1 in light and dark mode (card text on 66% is about 6.4:1).

### Meaning colours
- **Income** (#147a3a, dark #4ade80): income amounts, always with "+", and income bars.
- **Warning** (#a16207, dark #fbbf24): budget pace running ahead, and bills that are due today or overdue (their status text, overdue days in the bills calendar, the "Still open" box, "Short by" in the account check, and the `bg-warning-soft` count badge on Recurring and on the More tab). A bill that is only coming up stays muted.
- **Danger** (#dc2626, dark #f87171): overspent budgets, negative balances, negative net and savings rate, errors and destructive actions.

### Named Rules
**The Accent Has Three Jobs Rule.** The accent marks the primary action, the active tab or nav item, and selection (as the `bg-accent` tint). It is never used for decoration, a status, a heading or a link into data. Two exceptions are approved: the existing "See all" and "Manage" links on the phone dashboard's section headers, which stay accent, and the wordmark's square full stop, which follows the accent as the brand's only decorative use of it.

**The Ink Spends Rule.** Spending is ink with a true minus sign (−Rp 110.000). Income is green with "+". Red never means "money went out"; it means overspent, negative, or an error.

**The Tokens Not Values Rule.** Because each person sets their own appearance, colours are always referenced through tokens (`--primary`, `--accent`, `--income`, `ink()`). A literal hex in a component would break someone's theme.

## Typography

**UI and money font:** Manrope (`--font-manrope`), falling back to ui-sans-serif and system-ui. It is a rounded grotesk with open figures and heavy weights, so balances read clearly. **Legible option:** Atkinson Hyperlegible Next (`data-font="legible"`), which replaces Manrope everywhere through `--font-ui`. Heading, body and brand all read from the same `--font-ui` variable, so there is one family in use at a time.

### Hierarchy
- **Display** (800, clamp(2rem, 10.5vw, 2.75rem), line-height 1.1, -0.03em, tabular): the total balance only. It is the one large figure on the dashboard.
- **Headline** (800, 1.75rem, rising to 1.875rem from 640px, leading-tight, tracking-tight): page titles. The dashboard's h1 is visually hidden.
- **Title** (800, 1.125rem, tracking-tight): section headers above cards and Insights card titles. Dialog titles use 800 at 1.25rem on phones and 1.125rem from 640px.
- **Money** (700, 0.9375rem, tabular): amounts in rows and lists. Summary figures step up to 1.5rem or 1.875rem at 800.
- **Body** (500 or 400, 0.875rem): row text and descriptions. Inputs use 1rem on phones so iOS does not zoom, and 0.875rem from 640px.
- **Label** (600, 0.8125rem, Ink Soft): field labels, card captions, deltas.
- **Tab label** (700, 11px): the phone tab bar.

On the public pages the type steps up, still in one family and still 800 for anything that leads:
- **Sentence** (800, 2.5rem on phones, 3.75rem from 640px, clamp(3rem, 5vw, 4.75rem) from 1024px, line-height 1.04, -0.04em, tabular, balanced): the landing page's opening sentence, and nothing else. The closing line reuses its weight and scale (2.5rem, 3.75rem, then 4.5rem from 1024px, line-height 1.02).
- **Section title** (800, 1.875rem on phones, 3rem from 640px, line-height 1.05, -0.035em): each landing section's h2, written as a full sentence with a full stop ("Every account, one number."). The one-line sub under it is 1.125rem Ink Soft, kept to 38ch.
- **Auth heading** (800, 1.75rem, 1.875rem from 640px, 2rem from 1024px, leading-tight, tracking-tight): the sign-in and sign-up h1, with a 0.9375rem Ink Soft sub.
- **Evidence sentence** (800, 1.625rem, line-height 1.15, -0.03em, tabular): the sample-month sentence beside the auth form from 1024px. In the compact panel below 1024px it is 1.25rem. It is always smaller than the auth heading, because the form leads.
- **Context line** (400, 0.875rem to 0.9375rem, Ink Soft, sentence case): the plain line that says what the figures are ("December 2026, all accounts, sample figures"). It is a caption joined with commas, not an uppercase kicker.

**The Tabular Money Rule.** Every money figure carries `tabular-nums` or `data-money`, so amounts line up in columns everywhere.

**The Comma Rule.** Metadata runs are joined with commas ("Makan di Luar, BCA, Yesterday"). Middle-dot separators are not used.

## Layout

- **Spacing:** Tailwind's spacing scale with a base of 0.25rem. Compact density (`data-density="compact"`) changes the base to 0.2125rem, which scales every padding and gap at once. Cards pad 1rem (1.25rem from 640px on hero and Insights cards). Sections stack 1.5rem apart, and desktop columns sit 2rem apart.
- **Page gutters:** 1rem on phones, 1.5rem from 640px, and 2.5rem from 1024px. Main content has 8rem of bottom padding on phones to clear the tab bar.
- **Phones (under 1024px):** a sticky top bar (the wordmark, plus the initial, which opens Appearance), one column, and a fixed bottom tab bar: Home, Activity, a raised Add, Budgets, More. More opens a sheet listing Insights, Accounts, Categories, Recurring, Savings and Appearance. The phone layout is approved and frozen. Two later additions were approved with the bills feature: the Bills card under the quick actions, shown only when a bill is due within a week, and the due count on More.
- **Desktop (1024px and up):** a fixed 15rem sidebar holding the brand, a full-width Add transaction button, the navigation, and Appearance and the account at the foot. The content area is full width, capped at 1920px. A narrower cap (max-w-6xl) was rejected by the owner.
- **Dashboard:** one column in the phone order until 1280px, then two columns (1.55fr / 1fr). The left column holds the balance, quick actions, spending trend and recent transactions. The right column holds bills (when any are due within a week), accounts, spending by category, savings and paylater.
- **Insights:** a summary strip with a headline sentence, then cash flow, the category explorer, patterns (calendar, weekday, biggest, frequent) and health (balances, budgets, outlook). Cards stack on phones and form a 1.6fr / 1fr grid from 1280px.
- **Transactions on desktop:** a table with a right-hand detail panel. Phones keep the grouped list and the detail sheet.
- **Management pages** (accounts, savings, budgets, categories): card grids that grow to 2, 3 or 4 columns. Accounts go 2, then 3 at 1280px, then 4 at 1536px. Savings go 2, then 3 at 1536px. Budgets and categories go to 2 at 1536px. The categories list fills its first column top to bottom with the first half, then the second, and each column flows on its own, so opening a group moves only the rows under it, never the row beside it.
- **Recurring:** a bills ledger, not a card grid. The page title carries one money sentence (what is left to pay by the month end, and what is to come in). Below it sit three list cards, Due now, Coming up, and Paused and paid off, and the month panel. On phones they stack in that order, with the month panel before Paused and paid off. From 1280px the page uses the dashboard's 1.55fr / 1fr columns: the lists on the left, and the month panel on the right, sticky.
- **Breakpoints:** 640px, 1024px (sidebar), 1280px (two columns), 1536px (wider grids).

### Public pages
- **The marketing frame:** the header, every landing section and the footer sit in one frame, centred and capped at 1680px, with gutters of 1.25rem on phones, 2rem from 640px and 4rem from 1024px. The header is 4rem tall (5rem from 640px): the wordmark on the left, and Sign in (a bold ink link) and Create account (an outline button, hidden on phones) on the right. Section anchors carry a 5rem scroll margin.
- **Section rhythm:** sections stack 4rem apart on phones and 6rem from 640px (vertical padding on each). The hero is tighter (1rem to 2rem above, 2rem below). The closing opens with a Rule hairline across its 12 columns, and the footer sits under another.
- **Alternating layouts:** from 1024px each section is a 12-column grid with a 2rem gap, and no two neighbours use the same arrangement. The order is: the hero (sentence 1.7fr beside the actions, then the Cash flow and calendar cards at 1.45fr / 1fr); accounts (the working card in columns 1 to 7, the title and notes in 9 to 12); one purchase (the title across the top, then a line of four stations: a 300px add sheet, 320px from 1536px, and three equal columns, from 1280px); appearance (the controls in columns 1 to 5, the preview in 7 to 12); Made for Indonesia (the title in 1 to 4, the list in 6 to 12); the closing (the line in 1 to 8, the actions in 9 to 12, aligned to the bottom). Below 1024px every section is one column, title first.
- **Auth split shell (1024px and up):** the form column is 44% of the width on the Surface, with a Rule border on its right. The form itself is capped at 400px, centred vertically, with the wordmark above it and the demo row at its foot. The rest of the width is the Paper ground, holding the evidence centred at up to 680px.
- **Auth compact (under 1024px):** one Surface column. The form leads, then the evidence as a single Paper panel (3xl corners, 1rem padding, 1.25rem from 640px), then the demo row.

## Elevation & Depth

Surfaces lift off the ground with one soft, low shadow. There is no stack of elevations. In dark mode the shadows become hairlines.

**Shadow Vocabulary**
- **Card** (`--card-shadow`: `0 1px 2px rgb(15 23 42 / 0.04), 0 8px 24px -14px rgb(15 23 42 / 0.22)`; dark: `0 0 0 1px var(--rule)`): every card, list card and active segmented tab.
- **Float** (`--float-shadow`: `0 -1px 0 var(--rule), 0 -12px 32px -20px rgb(15 23 42 / 0.28)`; dark: the hairline only): the phone tab bar.
- **Sheet** (`0 -12px 40px -12px rgb(15 23 42 / 0.35)`): bottom sheets on phones.
- **Dialog** (`0 24px 60px -20px rgb(15 23 42 / 0.45)` plus a 1px ink/10 ring): centred dialogs from 640px.
- **Add glow** (`0 10px 24px -8px` of the accent at 65%): the raised tab-bar Add button only.

**The One Lift Rule.** Content has one level: the white card on the paper ground. Inside a card, separation comes from rules and tints, never from another shadowed card. The transactions detail panel is flat in the same way.

On the public pages the same rule holds. The paylater line inside the accounts card is a Rule-bordered row with no shadow. Below 1024px the auth evidence is a Paper panel on the Surface column, so that panel is the one surface and the calendar or category card inside it lies flat (no fill, no padding, no shadow). The appearance preview is a bordered Paper panel with no shadow, standing in for the app's ground, so the cards in it are still one lift.

## Shapes

The corner scale comes from one variable, `--radius`: 0.75rem for soft (the default), 0.3rem for sharp and 0.95rem for round. Every step is a multiple of it (sm 0.6×, md 0.8×, lg 1×, xl 1.4×, 2xl 1.8×, 3xl 2.2×), so the user's corner choice reshapes everything together. The frontmatter values are for the soft setting. The step follows hierarchy: hero cards and sheets use 3xl, cards and icon tiles use 2xl, buttons, inputs and nav items use xl, small controls use lg, and pills, avatars and meters are round.

**Icon tiles.** Rounded-square tiles (2.5 to 3rem, xl or 2xl corners) tinted with the category or account colour mark accounts and categories in every list.

## Components

### Buttons
Friendly, solid and thumb-sized: 44px tall on phones and 40px from 640px, xl corners, 600 weight.
- **Primary:** the accent fill with contrast text. Hover darkens it by 10% (lightens by 10% in dark mode), and press darkens it by 16% and nudges it down 1px.
- **Outline:** a surface fill with a Rule Strong border. Hover fills it with Muted.
- **Secondary:** a Secondary fill. **Ghost:** transparent, with a Muted hover.
- **Destructive:** a danger tint at 10% (20% in dark mode) with danger text. It is never a solid red block.
- **Focus:** a 3px ring in the accent at 35%. Disabled buttons drop to 50% opacity.

### Inputs
Filled, not boxed: a Secondary fill with a transparent border, 48px tall on phones and 44px from 640px, xl corners. On hover the border turns Rule Strong. On focus the field turns to the surface colour, takes an accent border, and shows a 3px accent ring at 25%. The caret is the accent. Invalid fields get a danger border and a ring.

### Choice chips and the category picker
A form's one-tap choices (the account, the category) are choice chips: pills at least 44px tall on phones and 40px from 640px, a Rule border on the surface, and a colour dot when the thing has a colour; the chosen one takes the accent tint and an accent border, with `aria-pressed`. Categories are picked in two steps. The first row holds only top-level categories, and a chevron marks those with subcategories. Choosing one opens a Secondary-tinted row beneath, labelled "In {Parent} (optional)", with its subcategories; the parent stays a valid choice on its own. The chosen chip then reads "Parent › Subcategory" (a chevron icon, not a glyph). A second tap on the chosen subcategory steps back to the parent, and a second tap on the chosen parent clears it. A subcategory chip shows a dot only for its own colour.

### Category dropdowns
Where a category is picked from a select (budgets, recurring, the transaction filters), each top-level category is a semibold option with its dot, and its subcategories follow it, indented one step and in regular weight, with ", in {Parent}" for screen readers. The trigger shows a chosen subcategory as "Parent › Subcategory"; where the trigger is narrow (the transactions toolbar below 1280px) it names the subcategory alone. A long select value ends in an ellipsis and never pushes the chevron out.

### Cards
White surface, 2xl corners, the card shadow, and 1rem padding. List cards hold rows separated by Rule hairlines. The title usually sits above the card in a section header (Title type, plus an optional link on the right).

### Wordmark and app icon
- **Wordmark** (`BrandMark`, `src/components/brand-mark.tsx`): "spendio" in lowercase Manrope ExtraBold, tracking −0.035em, Ink, ended by one square in the accent (`bg-primary`) as its full stop, the second approved exception to The Accent Has Three Jobs Rule. The square is sized in em (0.2em, 0.055em corners, 0.06em gap), so it scales with the name and follows each person's accent and mode. Sizes: sm 1.25rem (phone top bar, footer, appearance preview), md 1.375rem (sidebar), lg 1.625rem (landing header, auth). There is no separate glyph beside it. Sentences and titles still write the name as "Spendio".
- **App icon** (`src/app/icon.svg`): a geometric "s." on an Ink tile (#0f172a, 5.5/24 corners): a white s drawn as one 2.9-unit round-capped line, and the square in default green (#15803d), since a browser icon cannot follow a person's accent. It is a solid mark, never a line icon, so it does not read as one of the UI's lucide icons.
- **Rasters, rendered from icon.svg:** `src/app/apple-icon.png` (180px, full bleed, square corners, since iOS rounds them) and `src/app/favicon.ico` (16, 32 and 48px). Regenerate both whenever icon.svg changes.
- **UI icons stay lucide** at their default stroke. Accounts uses `WalletCards`; a wallet is not the brand.

### Navigation
- **Sidebar item:** 0.875rem text, Ink Soft at 600 weight. The active item gets the accent tint and Ink at 700 weight. Hover fills it with Muted.
- **Tab bar:** five equal cells with a 24px icon over an 11px label. The active cell is the accent. Add is a 56px accent square with 2xl corners, raised 12px with the Add glow.
- **Segmented tabs:** a Secondary track. The active segment is the surface colour with the card shadow and ink text.

### Drill-through links
Bold ink text with a muted chevron on the right ("Open in Insights ›", "Compare with last month and explore ›"). Hover underlines the text. Every figure links into /transactions with the same filters.

### Dialogs and sheets
Below 640px every dialog is a bottom sheet: full width, 3xl top corners, a grab handle, a header and footer that stay put, and a body that scrolls. The footer actions share the width above the home indicator. From 640px it becomes a centred dialog with 2xl corners.

### Bill row and detail sheet (Recurring)
A ledger row: the category tile, the name with the amount on its line, and the status (warning when due or overdue) leading a comma-joined second line with the frequency, account and category. Installments add a thin ink meter ("2 of 6 paid, Rp 3.400.000 left"). The row shows one outline Pay (Receive for income); paused and paid-off rows show none and go muted. Tapping the row opens its detail sheet: the amount in 800, the status, an installment meter, a Secondary list of facts (due on, account, last payment), and the More sheet's action list (Skip, Pause or Resume, Edit, Delete with an inline confirm), with Close and the accent Pay in the footer. The row's layout follows its list's width (container queries): from 36rem the row adds a "⋯" menu with the same actions, and from 48rem status and amount become columns of their own, so a wide list reads like a table.

### Bills month panel (Recurring)
A white card for one month. It opens on the current month; outline ‹ › buttons step from 24 months back to 12 ahead, and a ghost Today button returns. Unpaid bills from before the month sit in a warning box (for a past month, the bills it left open). A Monday-first calendar marks each unpaid due day with an `ink(8)` fill and the short unsigned total ("186rb"; income green with "+"), and a settled due day with a ✓ on a hairline ring, placed by the due date it settled, not the day it was paid. Overdue days take the warning tint, and today gets an inset ink ring. A small legend reads Due, Overdue, Paid. Cells are square in a narrow card and flatten to 1.4:1 once the card is 32rem wide. Under a hairline, the current month's By account sets what each account still has to pay against its balance today, and reads Covered or Short by (warning); a later month only totals by account, since its balance is not known; a past month lists Paid in {Month} instead. Expected income is listed in green, but it is not counted toward the balance.

### Signature: Balance card
3xl corners and 1.25 to 1.5rem padding. It holds a Label caption, the Display balance with an eye toggle that masks figures as ••••••, and below a hairline, income (green, +) and spending (ink, −) side by side. A footnote compares the days so far with the same days of the previous window.

### Signature: Transactions table and panel (desktop)
Rows are ARIA grid rows. Arrow keys, Page Up and Page Down move through them, and the selected row's detail shows in the right-hand panel. The panel is a single flat card with no nested cards. Description and Amount sort with a visible arrow (↑↓ until a column is active, then ↑ or ↓) and set `aria-sort`. The status line counts the rows and says how many are transfer rows.

### Charts
Charts are drawn in recharts with animation turned off. Bars use the ink steps: the selected or current period is at 100% and the rest at 24%. Gridlines use Rule. Axis labels are compact ("12M"), and the y-axis fits the data through `niceAxis` in `components/insights/health-math.ts`. Income series use the income green, with the same full-and-faded split.

### Public pages: primary action and the demo flag
The landing hero and the closing each pair a filled primary action with an outline one, then the line "Free to use. No credit card required." `TryDemoButton` (`components/try-demo-button.tsx`) is the primary action. Where `NEXT_PUBLIC_DEMO_ENABLED` is `true` it reads "Try the demo" and signs into the shared sample account, showing "Opening the demo…" with a spinner while it waits and an inline danger alert with a Create an account link if the demo fails. Where the flag is off it renders a "Create account" link to /register instead. The outline partner swaps with it: Create account when the demo is on, Sign in when it is off, so no label appears twice in one action pair. The closing's sub changes to match. On the auth pages the demo row ("Or look around first", with Try the demo in the outline look so the submit stays the page's one accent button) renders only when the flag is on. Without it, the switch link is the only way across.

### Signature: The month sentence (landing hero)
One live sentence, set as the page's h1 in the Sentence style: "You spent Rp 15.209.690 in December, 76% more than November." It is computed from the sample year for the selected month against the one before ("about the same as" at 0%, and only the spend for January). It re-derives whenever the month changes, announces through `aria-live="polite"`, and fades and rises 4px over 300ms (motion-safe only). Above it, the context line and the month chips. Under it, a "moved most" line (a category tile, the category in bold ink, the difference in bold tabular ink) running into a Rule hairline, then the two evidence cards.

### Chips: month chips
Four pills for the last four sample months, in a labelled group: buttons with `aria-pressed`, at least 36px tall, 0.8125rem at 600, with full corners and 12px padding. Unselected chips are Ink Soft with no fill, and hover gives them the Surface fill and Ink text. The selected chip is the accent tint (selection, the accent's third job). Focus shows a 2px ring. They are shortcuts; the Cash flow bars pick any month.

### Cash flow month picker
The hero's Cash flow card draws twelve months of paired income and spending bars, with a dashed net line in `ink(55)`. The twelve months are one `radiogroup` with roving tabindex: only the selected month is a tab stop, the arrow keys move and wrap, Home and End jump to the ends, and the focused bar follows the selection. Each bar is a `radio` button whose label reads out the month's income and spending. The selected month's bars are at full strength (income green, `ink(100)`) with a bold month label. A footer list gives the average spending and what was saved in the selected month (with U+2212 when negative).

### Signature: Heat grid (MonthCalendar)
`components/marketing/month-calendar.tsx` is the one daily calendar for the public pages, shared by the landing hero and the sign-in evidence. It is a white card titled Daily spending: a seven-column grid starting on Monday, with cells of lg corners at least 44px tall (56px in the large size beside the auth form). Each cell holds the day in 0.75rem bold and a short amount ("312rb", "2,1jt" from `shortRupiah`) in 0.6875rem, hidden on phones. The fills are the heat grid shades, with the text colour flipping on the dark two. Every cell is a list item labelled with its date and full amount, and the card's own label says "sample figures". A footer list gives the spend per spending day and the biggest day.

### Signature: Account sum
"Every account, one number." The sample accounts are set as an addition, like a receipt adding up, on a 3xl white card. Each row is an `aria-pressed` toggle: an account tile, the name in bold, the kind, and the balance in 800 tabular. Pressing a row leaves the account out. Its tile goes grey at 40%, the kind reads "Bank, left out", and the amount is struck through in Ink Soft. A heavy "+" and a 2px ink rule close the column. Under it, Total balance shows the count when some are left out ("3 of 4 accounts"), and the total eases to its new value over 420ms (immediately under reduced motion), with a polite live announcement. A negative total turns red. Paylater sits beside the balance, never in it. It is a Rule-bordered line under the total showing the plan, installments paid, a small ink meter and what is still to pay, and it is never subtracted. The card ends with the month's in and out and a "Sample figures" pill.

### Signature: One purchase
"Log it once. See it everywhere." Four stations on one line (vertical on phones, horizontal from 1280px): the add sheet as a plain card with a working Save, then Spending by category, the Makan di Luar budget, and the month's calendar. Until Save, each station shows the month without the purchase and says so in its caption: "Before Nasi padang" (the budget reads "Monthly budget, before Nasi padang"). Save lights the joining line and each station in turn, 200ms apart (all at once under reduced motion). The changed figures take the purchase in, each flashing once with the `fresh-row` tint, and the calendar's day gets a 2px accent ring as the selected day. Past its limit the budget meter turns red with a card-coloured limit mark inside it. Save becomes an outline "Saved, undo".

### Signature: Appearance preview
"Make it look like yours." The mode (light or dark), the six accent presets and the three corner settings are native radio groups, laid out as segmented controls and swatches. They re-theme a small piece of the app (a balance card, transaction rows and an Add button) through custom properties set on the preview's own wrapper. The preview never writes to `<html>`, localStorage or the API. It only reads the page's `dark` class, so that until a mode is picked it follows the page and a dark page never flashes a light preview. The wrapper's corners follow the chosen `--radius` (2.6× it).

### Made for Indonesia list
A quiet typographic section after the denser demos: a definition list in two columns from 640px. Each term is 1.125rem at 800 above a 0.9375rem Ink Soft detail, every pair under a Rule hairline. The list ends on a 2px ink rule and one statement in 1.25 to 1.5rem 800 ("Nothing connects to your bank."), finished in Ink Soft. Small tinted account tiles (28px, lg corners) are the only graphics.

### Closing and footer
The closing repeats the hero's voice: one line at Sentence scale ("Your December could read like this."), then the action pair and "Free to use. No credit card required." The footer is one quiet row under a Rule hairline: the wordmark and "Manual entry, your own numbers.", then Sign in and Create account as bold ink links and the copyright in Ink Soft.

### Auth form parts
The heading and sub, then error, fields, the full-width primary submit (its label becomes a spinner and "Signing in…"), an "or" hairline, and an outline Continue with Google. Under them is the switch link, a bold ink link after an Ink Soft prompt. Errors are one `role="alert"` row: a danger tint at 10% (15% in dark mode), a 25% danger border, xl corners, and a circle-alert icon. The password field has a show or hide toggle inside it. Sign in pairs with the daily calendar, and sign up with Spending by category (the top three in the compact panel).

## Do's and Don'ts

### Do:
- **Do** reference the accent only through `--primary` and `--accent` (the tint), and only for the primary action, the active tab or nav item, and selection.
- **Do** write spending as ink with U+2212 ("−Rp 26.000"), and income as green (`--income`) with "+".
- **Do** set every money figure in Manrope with `tabular-nums`, at 700 in rows and 800 for headline figures.
- **Do** make drill-through links bold ink with a muted chevron, linking to /transactions with the same filters.
- **Do** leave transfers (uncategorised pairs with " → " or " ← " in the description) out of every total, keep them in the rows, and say how many rows are transfers.
- **Do** compare a running period using only its days so far against the same days of the previous window.
- **Do** draw charts with `ink()` steps, with animation off and the y-axis from `niceAxis`.
- **Do** keep one level of lift: white cards with the card shadow on the paper ground, and hairlines inside.
- **Do** use bottom sheets and the tab bar on phones, and the 15rem sidebar with a full-width canvas capped at 1920px on desktop.
- **Do** label every sample figure on the public pages as sample, in visible text ("sample figures", "Sample figures, December 2026", the "Sample figures" pill) and in the accessible name of every card or group that shows one.
- **Do** open the landing page on the live month sentence, re-derived from the sample year whenever the month changes.
- **Do** keep public sections inside the 1680px frame, and alternate their layouts so no two neighbours share an arrangement.
- **Do** show paylater beside the balance as what is still to pay, never subtracted from it.
- **Do** treat recurring rules as bills: nothing is recorded until the person taps Pay (Receive for income) and confirms the amount, account and date. Each payment offers Undo.
- **Do** show a subcategory with its parent wherever one is picked or shown as chosen ("Makanan › Kopi & Jajan"), never as a flat list of equal chips or options.
- **Do** show Recurring as a bills ledger (Due now, Coming up, Paused and paid off) with one Pay per row and every other action in the row's detail sheet, not as a card grid.
- **Do** let the form lead on the auth pages. The evidence sentence (1.625rem) stays smaller than the form heading (2rem).
- **Do** route the public primary action through `TryDemoButton`, and swap its outline partner so no label appears twice when the demo is off.

### Don't:
- **Don't** use the accent for links into data, headings, statuses, badges or decoration. The only exception is the phone dashboard's existing "See all" and "Manage".
- **Don't** colour spending red. Keep red (`--destructive`) for overspend, negative balances and errors.
- **Don't** join metadata with middle dots. Use commas.
- **Don't** nest shadowed cards inside cards or panels.
- **Don't** hard-code colours, radii or spacing that the Appearance settings control.
- **Don't** cap the desktop content at a narrow width such as max-w-6xl, or put the desktop dashboard in one centred column.
- **Don't** change the approved phone layout.
- **Don't** build stat-card grids under a sidebar, or anything gamey, busy or stiff like a bank app.
- **Don't** put a slogan beside a phone mockup, or a feature-icon grid, on the public pages. Don't invent user counts, ratings, partners or certifications, and don't imply a bank connection.
- **Don't** let the appearance preview write to `<html>`, localStorage or the API.
- **Don't** give the auth compact panel's inner card its own fill or shadow.
