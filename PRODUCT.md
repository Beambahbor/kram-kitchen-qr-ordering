# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary (Dine-in Guests):** Diners seated at a table at คราม โภชนา (KRAM Kitchen), scanning a table QR code on their smartphone to browse dishes, customize spice/sweetness/add-ons, order in multiple rounds with companions, summon staff, track kitchen progress, and settle one combined table bill.
- **Secondary (Restaurant & Kitchen Staff):** Floor and kitchen staff operating `/admin` on tablet or desktop to manage incoming kitchen tickets (KDS), respond to table call-staff alerts, monitor table occupancy and print table QR codes, toggle menu availability, and configure service charge / VAT.

## Product Purpose

Deliver a fast, appetizing, and effortless in-restaurant QR ordering and kitchen operations system for a contemporary casual-elevated Thai restaurant. Success means guests feel like they are using a thoughtfully crafted restaurant menu—never a generic software template—and can go from scanning the table QR to placing a customized order or settling the bill without friction.

## Positioning

A unified table-session dining system built specifically for multi-round Thai shared dining: one table shares a live order timeline, round-by-round kitchen status, instant staff calls, and a combined bill with PromptPay QR / card / cash settlement, backed by a real-time kitchen display and table manager.

## Operating Context

- **Guest environment:** Mobile-first (390px–430px portrait phones) in warm, lively dine-in lighting, often one-handed while talking with companions at the table; also accessible on desktop/tablet.
- **Staff environment:** Tablet or desktop at the pass/counter (`/admin`) needing instant scanability of ticket statuses, staff calls, and table states.
- **Routes:** `/` (Table QR Landing & quick table selector), `/menu` (Category-filtered menu, search, customization, cart drawer, call staff), `/bill` (Live kitchen order tracking & bill checkout), `/admin` (Kitchen Display System, staff calls, table floor/QR printer, menu & settings management).

## Capabilities and Constraints

- **Must preserve:** Restaurant name "คราม โภชนา (KRAM Kitchen)", all existing menu items, categories, prices, customization options, table codes, and all backend API contracts (`/api/*`).
- **Creative scope:** Full freedom to replace the visual system, color palette, typography, and layout architecture across all customer and admin surfaces so the product feels genuinely human-crafted, appetizing, and cohesive.
- **Language:** Thai primary UI copy (`lang="th"`), with English brand subtitle (`KRAM Kitchen`) and tabular numerals for prices and table/order numbers.
- **Tech stack:** React + Vite + Tailwind CSS v4 + React Router + Lucide Icons (`frontend/`), Express API (`api/` & `backend/`), deployed on Vercel.

## Brand Commitments

- **Name:** คราม โภชนา (KRAM Kitchen)
- **Character:** Contemporary casual-elevated Thai dining (ร้านอาหารไทยร่วมสมัยนั่งทานในร้าน) — warm hospitality, appetizing food presentation, clear and natural ordering flow.
- **Visual bar (standing preference):** Category standard executed at the craft level of leading Thai table-QR ordering apps (Wongnai / FoodStory QR Ordering) — crisp white and warm-neutral surfaces, high-contrast food photography, smooth horizontal category tabs, inline +/- quantity controls on dish cards, and a clear floating bottom cart bar.

## Evidence on Hand

- Real menu dataset with Thai dish names, descriptions, prices, categories, spice/bestseller flags, and dish photography served by the existing backend (`backend/src/` and `api/`).
- Existing live deployment on Vercel (`https://kram-kitchen-qr-ordering.vercel.app`) and full working React + Express codebase.

## Product Principles

1. **Food leads, chrome recedes:** Photography, dish names, and clear prices carry the browsing experience; UI controls stay calm, tactile, and unintrusive.
2. **One-handed speed at the table:** Category navigation, customization, cart review, and staff calls require minimal taps and never hide the table context or running total.
3. **Honest dining hospitality:** Copy, status cues, and receipts read like a real Thai restaurant, not a generic SaaS dashboard.
4. **One coherent house:** Customer mobile ordering and staff `/admin` KDS share the same typographic discipline and material clarity while adapting density to each role.

## Accessibility & Inclusion

- Readable Thai typography at comfortable mobile sizes, strong contrast for prices and actions in dim restaurant lighting, and generous touch targets (≥44px) for one-handed mobile use.
