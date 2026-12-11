# NEVANTA L3 — Vietnamese Enterprise Design System (`MASTER.md`)

> Generated via `ui-ux-pro-max` (`Trust & Authority · Enterprise Gateway`) and tailored for **Vietnamese Enterprise B2B Governance** across **4 viewports: Mobile (375px), Tablet (768px), Laptop (1024–1280px), Desktop (1440px+)**.

## 1. Brand & Color Tokens (Zero Purple / Violet)
- **Primary Navy Shell:** `#0F1D3D` (Sidebar), `#17284E` (Surface), `#233763` (Active tab), `#1E3159` (Border)
- **Primary Corporate Blue CTA:** `#1D5CE5` (Primary), `#1646B8` (Hover), `#2563EB` (Active gradient), `#EEF4FF` (Tint), `#D6E4FF` (Border)
- **Semantic Status:**
  - Success / Verified Emerald: `#15803D` / `#E8F7EE` / `#BBF7D0`
  - Info / Published Blue: `#1D4ED8` / `#EBF3FF` / `#BFDBFE`
  - Warning / Pending Amber: `#A16207` / `#FEF6E4` / `#F4D58D`
  - Danger / Breach Crimson: `#C92A3E` / `#FEECEE` / `#FECDD3`
- **Text & Neutral Surfaces:**
  - Primary Text: `#0F172A` (Contrast > 15:1 on white)
  - Secondary Text: `#475569` (Contrast > 7:1 on white)
  - Muted Text: `#64748B` (Contrast > 4.6:1 on white)
  - Canvas: `#F4F7FB` | Card: `#FFFFFF` | Border: `#E2E8F0` | Read-Only Surface: `#F1F5F9`

## 2. Vietnamese Typography
- **Primary Font:** `'Be Vietnam Pro', 'Inter', system-ui, -apple-system, sans-serif` (crisp Vietnamese diacritics at 12–28px)
- **Numeric Precision:** `tabular-nums` mandatory on all VNĐ currency, KPI counts, `dd/MM/yyyy` dates, and IDs.
- **Formatting Standard:** Vietnamese dates `dd/MM/yyyy`, VNĐ currency `7.000.000 đ` / `7.000.000 VNĐ`.

## 3. 4-Viewport Responsive Architecture
| Viewport | Breakpoint | Sidebar / Navigation | Content Padding & Grid | Modals & Tables |
| --- | --- | --- | --- | --- |
| **Desktop** | `xl` (`1440px+`) | Full fixed sidebar `256px` (`xl:w-[256px]`) + spacious `56px` topbar | `xl:px-8 xl:py-6`, `max-w-7xl mx-auto`, 4-col KPIs, 7:5 / 8:4 splits | Centered modals, full tables |
| **Laptop** | `lg` (`1024–1280px`) | Compact/collapsible sidebar `224px` (`lg:w-[224px]`, collapsible to `72px` icon rail) | `lg:px-6 lg:py-5`, 4-col KPIs, responsive splits | Centered modals, horizontal-safe tables |
| **Tablet** | `md` (`768px`) | Slide-over drawer sidebar via topbar menu button | `md:px-5 md:py-5`, 2-col KPIs, wrapping filter/action bars | Centered modals, scrollable tables |
| **Mobile** | `< 768px` (`375px`) | Sticky mobile topbar (hamburger drawer + role badge) + **sticky bottom quick-nav bar** (44px touch targets) | `px-4 py-4 pb-20`, 1-col stacked cards/forms, full-width FilterBar | **Bottom-sheet modals**, compact `DataTable` with horizontal scroll cue |

## 4. Interaction & Accessibility Guardrails
- **NO emojis as UI icons** — strictly Lucide SVG icons (`w-4 h-4` / `w-5 h-5`).
- **`cursor-pointer`** + smooth `transition-colors duration-200` on all interactive buttons, cards, and table rows.
- **`min-h-[44px]`** touch targets on mobile navigation and primary controls.
- **`prefers-reduced-motion`** respected globally.
- **Zero horizontal page overflow** (`document.documentElement.scrollWidth <= window.innerWidth`) on all 4 viewports.
