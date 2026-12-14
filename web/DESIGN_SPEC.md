# NEVANTA L3 — UI/UX Design Specification

**Baseline:** NEVANTA L3 `v1.0` (`docs/` — 31/31 decisions locked)  
**Visual Reference:** 21 enterprise B2B operations & client portal screenshots (`WhatsApp Unknown 2026-12-11 at 09.39.52/`)  
**Target:** Webapp L3 (Internal Operations Workbench + Public VI–EN Recruitment Portal)

---

## 1. Visual Design System & Tokens

The reference visual language is a **high-clarity, data-dense enterprise B2B operations UI**: deep navy navigation shell, cool ice-gray page canvas, crisp white bordered cards, cobalt-blue primary actions, tabular numerals, dot-prefixed semantic status pills, and inline 7:5 master-detail layouts.

### 1.1 Color Palette (CSS Custom Properties)

```css
:root {
  /* Brand & Primary Interactive */
  --color-primary-700: #1646B8;       /* Hover / deep gradient start */
  --color-primary-600: #1D5CE5;       /* Primary CTA, active nav pill, links, hero KPI value */
  --color-primary-500: #2563EB;       /* Gradient end, chart primary series */
  --color-primary-300: #7DA8F8;       /* Chart secondary series */
  --color-primary-100: #D6E4FF;       /* Hero KPI border, info callout border */
  --color-primary-50:  #EEF4FF;       /* Hero KPI bg, selected table row, highlight metric row */

  /* Navigation Sidebar (Dark Navy) */
  --color-sidebar-bg:         #0F1D3D; /* Main sidebar surface */
  --color-sidebar-surface:    #17284E; /* Portal switcher track, hover state */
  --color-sidebar-active-tab: #233763; /* Inactive/active switcher segment */
  --color-sidebar-border:     #1E3159; /* Divider above bottom utility links */
  --color-sidebar-text:       #CBD5E1; /* Default nav item text */
  --color-sidebar-muted:      #7C8FB0; /* Section group headers (uppercase) */

  /* Light Surfaces & Borders */
  --color-canvas:        #F4F7FB;     /* Main app viewport background */
  --color-surface:       #FFFFFF;     /* Card, topbar, input, dropdown surface */
  --color-surface-muted: #F8FAFC;     /* Secondary inner panels, subtle boxes */
  --color-surface-ro:    #F1F5F9;     /* Read-only inputs, disabled buttons, table thead */
  --color-thead-bg:      #F1F5FA;     /* Table header row background */
  --color-border:        #E4EAF2;     /* Default 1px card & table divider */
  --color-border-strong: #CBD5E1;     /* Input borders, dashed dropzones, outline buttons */

  /* Text Hierarchy */
  --color-text-primary:   #0F172A;    /* Page H1, card titles, primary values */
  --color-text-secondary: #475569;    /* Body copy, table cells, form labels */
  --color-text-muted:     #64748B;    /* Subtitles, timestamps, source footers, placeholders */
  --color-text-disabled:  #94A3B8;    /* Locked/disabled button labels */

  /* Semantic Status (Dot + Pill + Callout + Icon Box) */
  --color-success-text:   #15803D;    /* Confirmed / Active / Achieved / Matched */
  --color-success-bg:     #E8F7EE;
  --color-success-border: #BBF7D0;

  --color-info-text:      #1D4ED8;    /* In Progress / Running / Published / Read-only */
  --color-info-bg:        #EBF3FF;
  --color-info-border:    #BFDBFE;

  --color-warning-text:   #A16207;    /* Pending Check / Stale / Discrepancy / On Hold */
  --color-warning-bg:     #FEF6E4;
  --color-warning-border: #F4D58D;

  --color-danger-text:    #C92A3E;    /* Rejected / Overdue / Stop Required / Breach */
  --color-danger-bg:      #FEECEE;
  --color-danger-border:  #FECDD3;

  --color-neutral-text:   #475569;    /* Draft / Closed / Superseded / Inactive */
  --color-neutral-bg:     #F1F5F9;
  --color-neutral-border: #E2E8F0;
}
```

### 1.2 Typography Scale

- **Font Family:** `'Inter', 'Be Vietnam Pro', system-ui, -apple-system, sans-serif` (full Vietnamese diacritic fidelity).
- **Numeric Style:** `font-variant-numeric: tabular-nums` mandatory on all KPI figures, currency, dates, IDs, and table numeric columns.
- **Scale:**
  - **Page Title (H1):** `24px / 32px`, `font-weight: 700`, `tracking: -0.02em`, `#0F172A`
  - **KPI Primary Metric:** `26px–28px / 32px`, `font-weight: 700`, `tabular-nums` (unit suffix `13px`, `font-weight: 500`, `#64748B`)
  - **Card / Section Title (H2):** `15px–16px / 22px`, `font-weight: 600`, `#0F172A`
  - **Body / Table Cell / Input:** `13px–14px / 20px`, `font-weight: 400–500`, `#0F172A` / `#475569`
  - **Table Header / Form Label:** `12px / 16px`, `font-weight: 600`, `#475569`
  - **Sidebar Group Label:** `11px / 14px`, `font-weight: 700`, `uppercase`, `tracking: 0.06em`, `#7C8FB0`
  - **Meta / Timestamp / Footer:** `12px / 16px`, `font-weight: 400`, `#64748B`
  - **Status Pill:** `12px / 16px`, `font-weight: 600`

### 1.3 Spacing, Border Radius & Elevation

- **Border Radius:**
  - Cards & Login Split Container: `12px` (`rounded-xl`)
  - Inputs, Selects, Buttons, Callout Boxes, Icon Badges, Dropzones: `8px` (`rounded-lg`)
  - Active Sidebar Nav Pill, Segmented Control Container: `8px` (`rounded-lg`)
  - Status Pills & Environment Badges: `9999px` (`rounded-full`)
- **Shadows (Flat-First Enterprise Aesthetic):**
  - Default Card: `0 1px 2px rgba(15, 23, 42, 0.04)` + `1px solid #E4EAF2`
  - Login Split Card / Modal: `0 12px 32px rgba(15, 23, 42, 0.08)`
  - Dropdown / Popover: `0 6px 18px rgba(15, 23, 42, 0.08)`
- **Layout Spacing:**
  - Main content padding: `24px 28px`, vertical section gap `16px–20px`, grid gutter `16px`.
  - Card internal padding: `20px` (`16px` for KPI cards).

---

## 2. Core Layout & Component Patterns

### 2.1 Application Shell (Internal Workbench)
- **Sidebar (`240px` fixed width, `#0F1D3D`):**
  1. **Brand Header (`56px`):** 4-petal/geometric brand mark (`#60A5FA` / `#3B82F6`) + bold white `NEVANTA L3` title.
  2. **Portal / Workspace Switcher:** 2-segment dark toggle (`#17284E` track, `#233763` active) switching between **Public Portal Preview** (or **Vận hành**) and **Quản trị / Admin**, or **Role/Workspace switcher** for demoing actors (`ACT-01..17`).
  3. **Grouped Navigation:** Uppercase muted headers (`#7C8FB0`) separating functional modules; items `36px` height, `16px` outline icon + `13.5px` label. Active item uses full-width cobalt pill (`linear-gradient(90deg, #1D5CE5, #2563EB)`) with white text.
  4. **Footer Utilities:** Separated by `1px solid #1E3159` — quick links for `Cổng công khai VI–EN` and `Đổi vai trò / Đăng nhập`.
- **Topbar (`56px` height, `#FFFFFF`, `1px solid #E4EAF2` bottom border):**
  - Left: Breadcrumb trail (`Cổng Vận hành > Phân hệ > Trang hiện tại` with `#64748B` parents, `#0F172A` bold leaf).
  - Right: Soft-blue environment/mode pill (`Dữ liệu chuẩn L3` or `Hub: Đông HP`), circular monogram avatar (`#EEF4FF` bg, `#1D5CE5` bold initials) + actor name & role subtitle (`Nguyễn Công Hữu · ACT-03`).

### 2.2 Page Header & Filter Bar
- **Page Header:** Left-aligned H1 + optional inline status pill (e.g., `• Cần xử lý`, `• Kết nối chỉ đọc`) + 1-line subtitle (`#64748B`). Right-aligned action cluster: optional date/period button (`#FFFFFF`, `1px solid #CBD5E1`), secondary outline button, and primary `#1D5CE5` CTA button (`+ Tạo mới`).
- **Filter Bar:** Inline row of compact `36px` rounded (`8px`) white controls: search input (`240px–280px`) + 1–3 dropdown selects (`Tất cả Hub`, `Tất cả trạng thái`, `Kỳ báo cáo`).

### 2.3 Dashboard KPI Cards
- **Grid:** 4-column (`grid-cols-4 gap-4`, responsive to 2-col / 1-col) or 3-column summary strip.
- **Variants:**
  - **Hero Primary Card (1st card):** `#EEF4FF` background, `#D6E4FF` border, `#1D5CE5` large value, `#DBEAFE` icon box.
  - **Neutral Standard Card:** `#FFFFFF` background, `#E4EAF2` border, `#0F172A` value, `#EEF4FF` icon box (`32×32px`, `rounded-lg`).
  - **Warning / Attention Card:** `#FFFFFF` background, `#FEF6E4` icon box with `#A16207` icon.
  - **Danger / Breach Card:** `#FFFFFF` background, `#C92A3E` large value, `#FEECEE` icon box with `#C92A3E` icon.
- **Footer:** Every KPI card carries a `12px` source + freshness line (`ⓘ Nguồn dữ liệu · DD/MM/YYYY HH:mm`) for L3 auditability.

### 2.4 Tables & Inline Master-Detail (Signature Pattern)
- **Table Anatomy:** Full-width inside white card (`12px` radius). Header row `#F1F5FA`, `12px` semibold `#475569`. Body rows `52px–56px` height with `1px solid #E4EAF2` horizontal dividers; primary column supports 2 lines (bold ID/name + muted code/sub-label).
- **Selected Row Highlight:** Clicking a row highlights it with `#EEF4FF` background and a **`3px` solid `#1D5CE5` left border**, updating the adjacent right-hand inspector card (no disruptive page jump).
- **Table Footer:** Left source/sync timestamp (`ⓘ ...`) + right record count (`6 bản ghi trong kỳ`).
- **Status Pills:** `inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold` with a `6px` solid leading dot (`•`).

### 2.5 Forms, Steppers, Tabs & Callouts
- **Forms:** 2-column grid (`gap-4`) inside white cards. Editable inputs `#FFFFFF` with `1px solid #CBD5E1` (`focus:ring-2 focus:ring-[#1D5CE5]/20 focus:border-[#1D5CE5]`). Read-only/system-derived fields use `#F1F5F9` fill so operators immediately distinguish locked vs editable fields.
- **Evidence Dropzone:** Full-width dashed box (`1px dashed #CBD5E1`, `#F8FAFC` bg, `rounded-lg`) with upload icon + helper note (e.g., PII redaction reminder or Google Workspace link selector).
- **Highlighted Metric Row:** Inside detail/calculation cards, key totals sit in an `#EEF4FF` rounded (`8px`) bar with bold `#1D5CE5` label & value.
- **Locked / Maker-Checker Buttons:** Actions blocked by unmet prerequisites or Maker-Checker self-approval rules render as disabled `#F1F5F9` buttons with a padlock icon (`🔒`) and a `12px` explanatory hint directly beneath.
- **Underline Tabs:** White card header with `2px` `#1D5CE5` bottom indicator on active tab (used for multi-stage lifecycles like `Cấp / Xác nhận` vs `Chốt / Thu hồi`).
- **Vertical Stepper / Timeline:** Left circular icon nodes (`24px`: green check, amber clock, blue bell, gray lock) connected by a `1.5px` `#E4EAF2` vertical rail, paired with bold timestamp/step title + muted actor/detail subline.
- **Callout Banners:**
  - Info (`#EEF4FF` bg / `#D6E4FF` border / `#1E40AF` text)
  - Success (`#E8F7EE` bg / `#BBF7D0` border / `#15803D` text)
  - Warning (`#FEF6E4` bg / `#F4D58D` border / `#92400E` text)
- **Modals & Drawers:** Keep primary workflows inline via 7:5 master-detail; use centered modals (`max-w-lg`, `12px` radius) strictly for `+ Create` forms, Maker-Checker confirmation with mandatory reason, and evidence/document preview (`Xem`).

---

## 3. Screen-by-Screen UI Blueprint — NEVANTA L3 Modules

### Module A: Login, Role Switcher & Operations Overview
- **Auth / Demo Role Entry** *(Ref: Login split card)*
  - Split card: left `#1646B8 → #2563EB` brand panel (`NEVANTA L3 · RPO, Onsite, VMS & Employment Governance`); right login form with segmented toggle (`Cổng nội bộ | Cổng công khai VI–EN`), credentials/MFA badge, and quick demo actor selector (`ACT-01..ACT-17`) showing active scope (`Hub`, `Department`, `Classification`).
- **Operations Overview (`/ops`)** *(Ref: Admin Overview)*
  - 4-col KPI strip: `Đơn tuyển đang mở` (Hero blue), `Đề nghị D1 chờ duyệt` (Neutral), `Tranh chấp / Ngoại lệ quá hạn` (Warning amber), `Mốc Dx đến hạn hôm nay` (Neutral).
  - 2-col row: Left (8-col) **Hàng chờ cần xử lý** priority table (`D1 Maker-Checker`, `JD chờ ACT-03 duyệt`, `Tranh chấp nguồn SLA 5–7 ngày`, `Lỗi đồng bộ Workspace`, `K03A/K03B sai lệch`) with direct action links; Right (4-col) **Phân bổ theo Hub** (`Đông Hải Phòng`, `Tây Hải Phòng`, `Quảng Yên`) horizontal progress bars.
  - Bottom 3-col KPI summary strip: `Tổng D1 trong kỳ`, `Tỷ lệ đạt K03A`, `Doanh thu / Phí dự kiến`.

### Module B: Public Website VI–EN & Publication Workbench (`UC-04`, `UC-05`)
- **Public Recruitment Portal (`/careers` — No Candidate Login per `A07-2`)**
  - Clean light topbar (`#FFFFFF`, `1px solid #E4EAF2`) with NEVANTA logo, `VI | EN` language pill toggle, and `Trở về nội bộ` link (demo).
  - Compact hero search strip (subtle `#EEF4FF` banner — no heavy marketing bloat) with keyword, Hub (`Đông HP / Tây HP / Quảng Yên`), and job category filters.
  - 2-col layout: Left (7-col) **Published Jobs List** (only `web_publications.publication_status = PUBLISHED` & `now <= valid_to`); Right (5-col) **Job Detail & Public Application Form** (`UC-05`): sanitized public JD fields, candidate inputs (Họ tên, SĐT, CCCD/ID, Khu vực), dashed CV dropzone, mandatory **Consent Checkbox (`I18` `notice_version`)**, and `#1D5CE5` Submit CTA returning an idempotent `receipt_id` & `correlation_id` confirmation card.
- **GMD Publication Workbench (`/web-publications` — `UC-04`)** *(Ref: Lifecycle Provisioning)*
  - Underline tabs: `Nháp & Duyệt xuất bản` | `Đang công khai & Thu hồi`.
  - 7:5 split: Left bilingual VI/EN editor + Legal review toggle (`ACT-11`) + `ACT-12` approval gate; Right 4-step publication stepper (`DRAFT → IN_REVIEW → APPROVED → PUBLISHED`), `valid_to` timer, and fallback status badge (`PUBLISH_FAILED` retains last valid `PUBLISHED`).

### Module C: CRM, JD Lifecycle & Catalogs (`UC-01..03`, `UC-27`, `UC-36`)
- **Customers, Sites & Campaigns (`/crm/customers` — `UC-01`)** *(Ref: Customer Master-Detail)*
  - 7:5 master-detail: Left searchable customer table (Hub filter, status pills); Right customer inspector showing `sites`, authorized `customer_contacts` (required for valid D1/Dx confirmation), and active `campaigns`. Bottom table: active requisitions for selected customer.
- **JD Versioning & Requisition Control (`/crm/jds` — `UC-02`, `UC-03`)** *(Ref: Lifecycle Tabs + Stepper)*
  - Underline tabs: `Phiên bản JD & Duyệt` (`UC-02`) | `Tách bản công bố Web` (`UC-03`).
  - Left 7-col form/diff panel: JD version metadata, `CONFIRMED` vs `DRAFT` diff, `ACT-03` (Anh Hữu) direct approval button (with automatic escalation badge to `ACT-12` when `ACT-03` absent per `A01-4`), and `Tạm dừng / Đóng đơn` action showing cascade warning (auto-revokes Web publication + closes VMS allocations).
  - Right 5-col: Version lifecycle stepper (`DRAFT → PENDING_CONFIRMATION → CONFIRMED → SUPERSEDED`) + `jd_change_history` timeline.
- **Master Catalogs & SPD KPI Targets (`/crm/catalogs` — `UC-27`, `UC-36`)** *(Ref: Inventory Pool)*
  - Tabbed tables for `job_catalog`, `skills_catalog`, and `kpi_targets` (`ACT-17` SPD draft → `ACT-12` approval).

### Module D: ATS & Onsite D1 (`UC-06..09`)
- **Candidate Intake, Dedup & Merge/Split (`/ats/intake` — `UC-06`)** *(Ref: Risk Alert + Master-Detail)*
  - 4-col KPI strip: `Chờ xác minh`, `Nghi trùng hồ sơ`, `Đã xác minh`, `Đề nghị gộp/tách chờ duyệt`.
  - Amber alert bar when `duplicate_candidates` detected.
  - 7:5 master-detail: Left intake/duplicate table; Right side-by-side comparison inspector with `Xác minh người` / `Đề nghị gộp` / `Tách hồ sơ` (locked if Maker-Checker violated; warns if merge triggers VMS source dispute `UC-11`).
- **Screening, Interview, Offer & JD Migration (`/ats/pipeline` — `UC-07`, `UC-08`)** *(Ref: Inventory + Tabs)*
  - Filterable pipeline table with strict status badges (`RECEIVED → SCREENING → INTERVIEWING → NO_SHOW / OFFERED → OFFER_ACCEPTED → D1_CONFIRMED`; terminal states `REJECTED / WITHDRAWN / OFFER_EXPIRED / MERGED` visually locked from D1).
  - Right inspector card: quick actions for Screening result, Interview schedule, Offer issuance (`expires_at`), and **Chuyển đổi JD (`UC-08`)** triggering Job Fit re-evaluation.
- **Onsite D1 Proposal & Maker-Checker (`/ats/d1` — `UC-09`)** *(Ref: Deposit Verification Form)*
  - 7:5 split: Left **Đề nghị xác nhận D1** form (Onsite `ACT-05` single or batch) with mandatory **4-field `on_behalf_of` block** (`recorded_by`, `on_behalf_of` from `customer_contacts`, `intake_channel`, Google Workspace `evidence_id`) and idempotency key preview.
  - Right **Kiểm tra chéo Maker-Checker** panel (Hub Coordinator `ACT-02`): enforces `approver_id ≠ recorded_by` (shows locked padlock button if same user; routes D1 edits/exceptions to `ACT-12`). Bottom table: D1 proposals queue.

### Module E: VMS Sources & Disputes (`UC-10..12`)
- **Partners, Terms & Allocations (`/vms/partners` — `UC-10`)** *(Ref: Card/Asset Inventory)*
  - 3-col KPI strip (`Đối tác hoạt động`, `Đơn đang phân bổ`, `Lượt giới thiệu trong kỳ`).
  - 7:5 master-detail: Left partner directory with capability/hub filters; Right partner inspector showing active `partner_terms` (`rule_versions`), fee terms, and active `allocations`.
- **N-Party Source Disputes & Fee Handoff (`/vms/disputes` — `UC-11`, `UC-12`)** *(Ref: Support Queue + Credit Alert)*
  - 4-col KPI strip: `Đang mở`, `Chờ bằng chứng`, `Sắp quá SLA (5–7 ngày)` (Danger rose), `Đã quyết định`.
  - Amber banner when dispute places linked `charges` into `ON_HOLD`.
  - 7:5 master-detail: Left disputes queue with SLA countdown pills; Right N-party `dispute_claims` comparison, evidence links, `ACT-03` appraisal note, `ACT-12` final `attribution_decisions` CTA, and **Chuyển quyền phí nguồn (`UC-12`)** handoff trigger to Commercial.

### Module F: Worker Passport, Rubric & Job Fit (`UC-13..15`, `UC-28`, `UC-35`)
- **Worker Passport & Evidence Isolation (`/passport` — `UC-13`)** *(Ref: Accounts & Packages)*
  - Top worker selector/table; bottom 7:5 split: Left `worker_passports` & `passport_skills` matrix; Right `evidences` panel displaying explicit **`allowed_use` badge** (`JOB_FIT_ONLY`, `AUDIT_ONLY`, `RESTRICTED`) enforcing View Whitelist isolation.
- **Rubric 100-pt, Job Fit & Quality (`/job-fit` — `UC-14`, `UC-15`, `UC-28`, `UC-35`)** *(Ref: Report + Tabs)*
  - Underline tabs: `Chấm & Xét lại Job Fit (UC-15)` | `Rubric 4 yếu tố 100đ (UC-14)` | `Quy tắc Job Fit & Sandbox (UC-35)` | `Chất lượng tuyển dụng (UC-28)`.
  - Job Fit inspector: `#EEF4FF` highlighted composite score bar + itemized 4-factor breakdown (`job_fit_result_items`) explaining why candidate fits/doesn't fit, plus `Yêu cầu xét lại` review flow. Sandbox tab shows `DRAFT → SANDBOX_TESTED → PENDING_APPROVAL → ACTIVE` rule version stepper.

### Module G: Employment Dx, K03A/K03B & Support (`UC-16..18`, `UC-30`)
- **Cohorts, Dx Schedule & Site Transfers (`/employment/dx` — `UC-16`)** *(Ref: Lifecycle Close + Table)*
  - 4-col KPI strip: `Nhóm D1 hoạt động`, `Mốc D7/D30/D60/D90 đến hạn`, `Chưa đủ tuổi (NOT_MATURE)`, `Chuyển nhà máy nội bộ`.
  - Filterable cohort & checkpoint table (`Dx = D1 + (x - 1)` calculated in VN calendar date).
  - Right inspector: `placement_transitions` panel with green callout confirming **`K03A = Đạt` preserved** when transferring `site_id` within the same `customer_id` (`A05-3`).
- **K03A/K03B Two-Sided Observation & Conclusion (`/employment/k03` — `UC-17`)** *(Ref: Reconciliation)*
  - 7:5 master-detail: Left checkpoints queue with standard L3 vocabulary pills (`Chưa đủ tuổi`, `Chờ xác minh`, `Hai phía bất đồng`, `Xác nhận đạt`, `Xác nhận không đạt`, `Không áp dụng`).
  - Right side-by-side **Đối soát hai phía** card (Customer `ACT-07` observation vs Worker `ACT-08` observation, both with 4-field `on_behalf_of` traceability): green auto-confirm banner when both sides match + sample post-audit flag (`A05-4`); amber/red escalation to `ACT-03`/`ACT-12` on discrepancy or K03B self-found.
- **Support Cases & Service Purchase (`/employment/support` — `UC-18`, `UC-30`)** *(Ref: Admin Support Queue)*
  - 4-col KPI strip (`Mới`, `Đang xử lý`, `Chờ phản hồi`, `Đã đóng`).
  - 7:5 master-detail: Left support queue; Right case detail, `case_events` timeline, and embedded **Đề nghị mua dịch vụ hỗ trợ (`UC-30`)** action (`ACT-03` self-approve with report / `ACT-12` if over threshold per `A08-1`).

### Module H: Commercial, Costs, Period Lock & Independent Audit (`UC-19..22`, `UC-29`)
- **Contract Appendices & Fee Rules (`/commercial/contracts` — `UC-19`)** *(Ref: Visa Card/Terms)*
  - Master-detail of `contract_policies`, `contract_appendices`, and `fee_rules` with non-overlapping `[effective_from, effective_to)` validity badges and `ACT-12` approval status.
- **Charges, Invoices & Refunds (`/commercial/charges` — `UC-20`)** *(Ref: Ledger & Refund)*
  - 4-col KPI strip (`Phải thu khách`, `Phải trả đối tác`, `Tạm giữ ON_HOLD`, `Hoàn phí bảo hành`).
  - 7:5 master-detail: Left `charges` ledger clearly distinguishing `RECEIVABLE_CUSTOMER` (`INVOICED`) vs `PAYABLE_PARTNER` (`PAYMENT_ORDERED`) and displaying the 4-column `entitlement_key` dedup badge (`A02-5`); Right charge/refund preview with `ON_HOLD` lock warning when VMS dispute open.
- **Cost Recording & Allocation (`/commercial/costs` — `UC-21`)** *(Ref: Financial Report)*
  - Grouped bar chart (Costs vs Revenue by Hub/Campaign) + cost ledger with `ACT-03` self-approval report attachment (`A04-4`) and allocation rule preview.
- **Dual-Track Period Lock & Independent Audit (`/commercial/period-lock` — `UC-22`, `UC-29`)** *(Ref: Financial Report Snapshot Card + Audit Log)*
  - Underline tabs separating the two locked tracks (`A04-5`): **`QUARTERLY_KPI` (Chốt Quý D05)** vs **`COMMERCIAL / CUSTOMER_BILLING` (Chốt Thương mại)**.
  - Right snapshot card: `DRAFT → LOCKED` immutable status pill, `checksum`, `rule_version_id`, `as_of` date, and `Tạo bản điều chỉnh (parent_snapshot_id)` button (never edits locked record).
  - **Independent Audit Mode (`UC-29`, `ACT-13` Read-Only):** Banner `• Chế độ Kiểm tra độc lập (Chỉ đọc)` with one-click reverse traceability chain (`Bản chốt kỳ → Quyết định duyệt → Quy tắc → Bằng chứng Workspace → Nhật ký kiểm toán`).

### Module I: RBAC, PII (`I18`), Integration & Audit Log (`UC-23..26`, `UC-31`, `UC-37..38`)
- **5-Dimensional RBAC & Role Lifecycle (`/admin/rbac` — `UC-23`, `UC-38`, `UC-37`)** *(Ref: Roles & Scope)*
  - 4-col KPI strip (`Vai trò hoạt động`, `Phạm vi Hub`, `MFA đặc quyền: Bắt buộc`, `Yêu cầu xuất dữ liệu chờ duyệt`).
  - Full-width **Ma trận quyền 5 chiều (`SEC-01`)** (`Đối tượng × Cấp tài liệu × Phòng ban/Chức vụ × Hành động × Phạm vi`), plus bottom 2-col cards: `Scope Grants & Ngoại lệ có hạn (SEC-07)` and `Hàng chờ duyệt Xuất dữ liệu (UC-37)` (`ACT-12` approval).
- **PII Vault & `I18` Data Requests (`/admin/pii` — `UC-24`)** *(Ref: Support Queue)*
  - Masked PII display (`••• 4821`), `consents` log, `retention_policies`, and `data_requests` SLA tracker (`ACT-11` Legal + `ACT-14` IT execution).
- **Workspace Sync, Batch/Events & Exception Queue (`/admin/integrations` — `UC-25`, `UC-26`, `UC-31`)** *(Ref: Meta Sync Monitor)*
  - 4-col KPI strip (`Đồng bộ Workspace gần nhất`, `Tệp mất quyền`, `Lô nhập INT-03 lỗi dòng`, `Hàng chờ ngoại lệ quá hạn`).
  - 7:5 split: Left sync/batch/event inbox-outbox status table (`INT-01..05` idempotency & `payload_hash` conflict indicators); Right run timeline & retry schedule.
- **Immutable Audit Log (`/admin/audit` — `UC-23`, `UC-29`)** *(Ref: Audit Log)*
  - 7:5 master-detail: Left searchable/filterable `audit_logs` table (module, actor, action, target); Right event inspector displaying `correlation_id`, **`masked_diff`** (PII-redacted JSON diff), and **`prev_hash` / `record_hash`** integrity check badge (`• Chuỗi băm hợp lệ`), plus bottom cross-reference links.

---

## 4. Implementation Guardrails for Frontend Builders

1. **No Purple/Violet:** Strictly adhere to the Cobalt Blue (`#1D5CE5`) + Deep Navy (`#0F1D3D`) + Cool Ice Canvas (`#F4F7FB`) palette.
2. **Vietnamese-First with Bilingual Public Portal:** Internal Workbench UI labels strictly match the NEVANTA L3 Vietnamese vocabulary (`docs/use-cases/00-tong-quan-actors-raci-lifecycle.md` §3.1); Public Portal supports live `VI | EN` switching.
3. **Maker-Checker & Read-Only Visual Honesty:** Always disable & padlock (`🔒`) self-approval actions when `currentUser === requestedBy/recordedBy`, and hide/disable write controls when viewing as `ACT-13` (Read-Only Auditor).
4. **Traceability Micro-Copy:** Every KPI card, table footer, and detail inspector includes its data source, `rule_version` or `snapshot` reference, and timestamp (`DD/MM/YYYY HH:mm`) just like the reference screenshots.
