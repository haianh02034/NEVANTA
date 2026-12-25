# GAP-07 — Triển Khai NEVANTIS Edge Adapters & Contract Tests (`PLAN-INT-02..08`)

- **Mã Task:** `GAP-07`
- **Phase liên quan:** Phase 07 (`v1.6.0`)
- **Ưu tiên:** P2
- **Phụ thuộc:** `GAP-06` (và mức độ sẵn sàng endpoint thật từ hệ thống NEVANTIS)
- **Trạng thái:** `TODO`

---

## 1. Mục tiêu

Hiện thực hóa các tài liệu hợp đồng kiến trúc `docs/sad/nevantis-*.md` thành **Edge Functions / Adapters có kiểm thử contract** để NEVANTA sẵn sàng kết nối hệ sinh thái NEVANTIS CGDW Model 2027:

1. **OIDC / SAML SSO Adapter (`PLAN-INT-02`):** Dựa trên `docs/sad/nevantis-sso-contract.md` và `docs/sad/nevantis-identity-contract.md`.
2. **Lifecycle Sync Webhook ký số HMAC (`PLAN-INT-03`, `PLAN-INT-06`):** Dựa trên `docs/sad/nevantis-lifecycle-sync-contract.md` và `docs/sad/nevantis-event-contract.md` — xác minh chữ ký HMAC-SHA256, chống replay (timestamp + nonce/idempotency key), cập nhật trạng thái/vai trò qua API contract (không ghi thẳng vào bảng lõi bỏ qua kiểm soát).
3. **Ops Telemetry & SIEM Exporter không PII (`PLAN-INT-04`, `PLAN-INT-07`):** Dựa trên `docs/sad/nevantis-ops-telemetry-contract.md` và `docs/sad/nevantis-siem-audit-contract.md` — lọc/ẩn danh tuyệt đối mọi trường PII (CCCD, SĐT, địa chỉ, email cá nhân) trước khi xuất.
4. **Mock & Contract Tests:** Nếu endpoint NEVANTIS thật chưa sẵn sàng, chạy đầy đủ qua mock server + contract tests để nghiệm thu độc lập phía NEVANTA (đúng chỉ dẫn Phase 07 trong `NEVANTA_L3_Ke_hoach_nang_cap.md`).

---

## 2. File được phép sửa

- `supabase/functions/nevantis-sso-callback/index.ts` *(mới)*
- `supabase/functions/nevantis-lifecycle-webhook/index.ts` *(mới)*
- `supabase/functions/nevantis-telemetry-exporter/index.ts` *(mới)*
- `web/src/core/api/nevantisContracts.ts` *(mới — typed API contracts bám sát `docs/sad/nevantis-*.md`)*
- `web/tests/integration/nevantis-contracts.test.ts` *(mới — mock/contract tests positive & negative)*

---

## 3. File cấm sửa

- Toàn bộ migration cũ (`supabase/migrations/*.sql`).
- Không dùng chung tài khoản Database đặc quyền giữa NEVANTIS và NEVANTA (`RULE-API-10`).
- Không cho phép hệ thống ngoài ghi trực tiếp vào bảng nghiệp vụ NEVANTA (`RULE-API-12`).
- Không gửi PII thật hoặc secret trong telemetry/log/test.
- Các tệp bảo vệ: `AGENTS.md`, `GEMINI.md`, `docs/AGY_TASK.md`, `docs/plan/**`, `docs/tasks/**`, `docs/evidence/**`, `.cline/**`, `.env*`, `supabase/.temp/**`.

---

## 4. RULE-* liên quan

- `RULE-API-01..12`: Typed contract, xác thực & phân quyền, versioning, timeout, retry/backoff, correlation ID, error handling chuẩn hóa, service identity riêng, xác minh webhook HMAC, đồng bộ qua API/event contract.
- `RULE-DAT-07`, `RULE-DAT-11`, `RULE-DAT-12`: Data minimization, không xuất PII vào telemetry/log, fail-closed khi chữ ký sai.
- `RULE-SEC-06`, `RULE-SEC-08`, `RULE-SEC-10`: Secret manager, input validation, rate limiting.
- `RULE-BUS-09`: Phân biệt rõ chế độ mock adapter và kết nối thật.
- `RULE-TST-01`, `RULE-TST-03`, `RULE-TST-07`: Positive/negative cases, kiểm thử idempotency và chống replay webhook.

---

## 5. Tiêu chí nghiệm thu (Acceptance Criteria)

- [ ] 3 Edge Functions/adapters bám sát schema và header trong `docs/sad/nevantis-*.md` (có Correlation ID và timeout rõ ràng).
- [ ] Webhook từ chối mọi request thiếu/sai chữ ký HMAC, hết hạn timestamp, hoặc trùng idempotency key (replay).
- [ ] Telemetry exporter đảm bảo **0 trường PII** lọt ra payload xuất (có test tự động xác nhận).
- [ ] Typed API contracts và mock/contract tests chạy **PASS** mà không phụ thuộc endpoint NEVANTIS thật.
- [ ] Ghi rõ trạng thái cấu hình thực tế: `MOCK/CONTRACT_VERIFIED` hay `LIVE_CONNECTED` (cùng danh sách env vars cần cấp khi mở endpoint thật).
- [ ] `npx tsc -b --noEmit`, `npm run test:unit`, `npm run test:integration` và `npm run build` đều **PASS**.

---

## 6. Lệnh kiểm thử

Tại thư mục `web/`:
```powershell
npx tsc -b --noEmit
npm run test:unit
npm run test:integration
npm run build
```
