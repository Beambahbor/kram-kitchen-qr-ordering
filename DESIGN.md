---
name: คราม โภชนา (KRAM Kitchen)
description: Bold food-ordering web storefront modeled after the LITE BITE layout, drenched in an animated flowing sky-blue to deep-navy gradient with warm cream-ivory menu cards and table-session ordering.
colors:
  kram-sky: "#38bdf8"
  kram-cyan: "#0ea5e9"
  kram-azure: "#0284c7"
  kram-royal: "#1d4ed8"
  kram-deep: "#172554"
  kram-midnight: "#0a1a44"
  kram-footer: "#040e1f"
  card-cream: "#fdfceb"
  card-cream-hover: "#fffef5"
  ink-dark: "#0f172a"
  ink-muted: "#475569"
  border-cream: "#e7e4d0"
typography:
  display:
    fontFamily: "Kanit, Anuphan, sans-serif"
    fontSize: "5.375rem"
    fontWeight: 900
    lineHeight: 0.98
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Kanit, Anuphan, sans-serif"
    fontSize: "2.625rem"
    fontWeight: 900
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Kanit, Anuphan, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 800
    lineHeight: 1.3
  body:
    fontFamily: "Anuphan, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Kanit, Anuphan, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.3
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.kram-royal}"
    textColor: "#ffffff"
    rounded: "{rounded.full}"
    padding: "10px 20px"
  button-pill-light:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink-dark}"
    rounded: "{rounded.full}"
    padding: "6px 16px"
  card-menu:
    backgroundColor: "{colors.card-cream}"
    textColor: "{colors.ink-dark}"
    rounded: "{rounded.lg}"
    padding: "20px"
---

# Design System: คราม โภชนา (KRAM Kitchen)

## Overview

**Creative North Star: "Flowing Indigo Diner (LITE BITE Edition)"**

The interface follows the exact structural architecture of the LITE BITE food-ordering layout—drenched top-to-bottom in a continuous, smoothly animated sky-blue to deep-navy gradient—contrasted with warm cream-ivory (`#fdfceb`) rounded menu cards, heavy stacked Kanit display typography, editorial feature photo tiles, a bright flowing callout banner with a 5-photo dish strip, and a deep midnight-navy footer.

Table ordering is built directly into the navigation pill and hero strip (`TablePickerModal`) with no in-browser camera QR scanner, keeping browsing, customization, multi-round table tracking, and kitchen operations unified.

**Key Characteristics:**
- Continuous animated flowing sky-blue → azure → royal cobalt → deep navy canvas (`background-size: 280% 280%`)
- Heavy stacked 3-line display typography in `Kanit` (`900`) paired with `Anuphan` body copy
- Warm cream-ivory (`#fdfceb`) centered dish cards with crisp food photography and inline `+` / `- 1 +` cart controls
- Large 2-column editorial feature photo cards with bottom-left dark overlays under `Look Menu`
- Bright flowing cyan-to-cobalt callout banner featuring a 5-photo dish strip above a midnight-navy 4-column footer

## Colors

### Primary
- **Animated Flowing Kram Canvas** (`#38bdf8` → `#0284c7` → `#1d4ed8` → `#172554` → `#1e40af` → `#0ea5e9` → `#1e3a8a`): Seamless full-height animated diagonal gradient across customer storefront, billing, and admin views.
- **Bright Electric Sky Flow** (`#7dd3fc` → `#0ea5e9` → `#2563eb` → `#1e40af`): High-energy animated gradient for the callout banner, primary order CTAs, and active kitchen progress tracks.

### Neutral
- **Warm Cream Ivory** (`#fdfceb` / hover `#fffef5`): Signature LITE BITE dish cards, order round cards, modal sheets, and admin KPI/KDS tickets.
- **Deep Slate Ink** (`#0f172a`) & **Muted Slate** (`#475569`): High-contrast dark typography inside cream-ivory surfaces.
- **Midnight Navy** (`#040e1f`): Deep grounding footer and editorial photo overlay surfaces.

### Named Rules
**The Flowing-Water Rule.** Animated blue gradients run smoothly at `6s–8s` ease-in-out and always honor `prefers-reduced-motion: reduce`.

**The Cream-on-Cobalt Contrast Rule.** Every interactive dish card, receipt, and modal sheet sits on warm cream-ivory (`#fdfceb`) with dark slate ink (`#0f172a`) so text contrast stays crisp against the drenched blue canvas.

## Typography

**Display Font:** Kanit (`600, 700, 800, 900`)
**Body Font:** Anuphan (`400, 500, 600, 700`)

**Character:** Heavy condensed-feel Kanit display headlines replicate the punchy stacked lettering of LITE BITE in Thai, while Anuphan keeps dish descriptions, customization labels, and bills effortlessly legible.

### Named Rules
**The Tabular Price Rule.** Prices, table codes, order rounds, and live counts always use `tabular-nums`.

## Layout

- **Top Bar:** Sticky translucent midnight-blue bar with brand wordmark, compact navigation links, right-aligned table zone metadata, and the signature crisp white pill table switcher (`โต๊ะ A01 ▾`).
- **Hero Split:** 12-column split with massive 3-line stacked headline + quick table controls on the left and a large floating circular signature dish showcase on the right.
- **Menu Grid:** Centered 2-line statement heading, single-line category filter pills, subtle dark-glass search bar, and 3-column cream-ivory dish cards (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`).
- **Editorial & Banner Band:** `Look Menu` header with live dish count, 2-column tall photo cards with dark overlays, full-width bright flowing banner with 5-photo dish strip, and 4-column midnight-navy footer.

## Elevation & Depth

Cream cards lift subtly off the drenched blue canvas via deep navy ambient shadows (`0 14px 30px -16px rgba(4, 14, 31, 0.55)`) and gentle `-3px` hover lift. Hero dish photography floats with a sculpted shadow and slow vertical float keyframes.

## Shapes

- **Cards & Banners:** `16px` (`rounded-2xl`)
- **Modals & Bottom Sheets:** `24px` (`rounded-3xl`)
- **Navigation Pills, Table Switcher & Order CTAs:** Full pill (`9999px`)

## Components

### Table Switcher Pill & Modal
Replaces the in-web camera QR scanner with a clean top-right white pill (`โต๊ะ A01 ▾`) that opens a live floor-grid picker (`TablePickerModal`) with real-time table statuses and quick manual table-code input.

### Cream Dish Card
Centered photo (`4:3`), bold centered title, bold tabular price, short 2-line centered description, and a bottom flowing-blue `+ เพิ่มลงตะกร้า` pill that turns into an inline `- qty +` stepper once added.

## Do's and Don'ts

### Do:
- **Do** keep the seamless animated sky-to-navy gradient flowing across customer and admin views.
- **Do** keep all dish cards centered on warm cream-ivory (`#fdfceb`) with clean food photography.
- **Do** use `TablePickerModal` and URL `?table=` parameters for table selection.

### Don't:
- **Don't** re-introduce an in-browser camera QR scanner modal (`html5-qrcode`).
- **Don't** sacrifice text contrast on top of bright sky-blue stops—use crisp white text with subtle depth shadow or dark slate text on cream surfaces.
