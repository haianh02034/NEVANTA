# GAP-02 — Bot Protection (Turnstile) & AbortController Thu Hồi Phiên (`PLAN-SEC-06`, `PLAN-SEC-08`)

- **Mã Task:** `GAP-02`
- **Phase liên quan:** Phase 02 (`v1.1.0`)
- **Ưu tiên:** P1
- **Phụ thuộc:** `GAP-01` (nên chốt `useNevantaStore.tsx` để tránh xung đột merge)
- **Trạng thái:** `TODO`

---

## 1. Mục tiêu

Hoàn thiện hai hạng mục bảo mật còn thiếu của Phase 02 trong `docs/plan/NEVANTA_L3_Ke_hoach_nang_cap.md`:

1. **Bot Protection / Turnstile (`PLAN-SEC-08`):**
   - Tích hợp Cloudflare Turnstile (hoặc adapter bot token theo cấu hình môi trường `VITE_TURNSTILE_SITE_KEY`) vào `web/src/pages/public/CareersPortalPage.tsx`.
   - Xác minh bot token phía server (Edge Function hoặc RPC wrapper có secret key đọc từ environment/Vault, **fail-closed** khi bật chế độ production mà thiếu/sai token).
   - Kết hợp chặt với rate limiting hiện có tại `private_secrets.public_rate_limits` (migration `0012`).
2. **Xử lý xung đột phiên & hủy request đang bay (`PLAN-SEC-06`):**
   - Nối `AbortController` và `sessionEpoch` (tăng mỗi khi login, logout, đổi role hoặc thu hồi phiên) vào `web/src/store/useNevantaStore.tsx`.
   - Hủy toàn bộ request đang bay và xóa sạch state/cache nhạy cảm ngay khi logout, hết hạn phiên hoặc đổi vai trò để tránh dữ liệu phiên cũ ghi đè phiên mới.
   - Xác minh lại luồng thu hồi phiên tức thì tại DB.

---

## 2. File được phép sửa

- `web/src/pages/public/CareersPortalPage.tsx`
- `web/src/core/security/*` *(tạo/cập nhật helper bot token & session epoch)*
- `web/src/core/api/queryHelpers.ts` *(chỉ nếu cần bổ sung truyền `AbortSignal` mặc định)*
- `web/src/store/useNevantaStore.tsx`
- `supabase/functions/verify-turnstile/index.ts` *(mới — Edge Function xác minh token phía server)*
- `web/tests/unit/session-abort-and-bot.test.ts` *(mới — unit test positive & negative)*

---

## 3. File cấm sửa

- Toàn bộ migration cũ (`supabase/migrations/202612110001..202612240015*.sql`).
- `web/vite.config.ts`, `web/vercel.json`, `web/package.json`, `web/package-lock.json` *(không cài thêm npm package khi chưa được phê duyệt)*.
- Các tệp bảo vệ: `AGENTS.md`, `GEMINI.md`, `docs/AGY_TASK.md`, `docs/plan/**`, `docs/tasks/**`, `docs/evidence/**`, `.cline/**`, `.env*`, `supabase/.temp/**`.
- Không hardcode Turnstile secret key, site key thật hoặc API token trong mã nguồn/test.

---

## 4. RULE-* liên quan

- `RULE-SEC-03`, `RULE-SEC-06`, `RULE-SEC-08`, `RULE-SEC-10`, `RULE-SEC-11`, `RULE-SEC-12`: Xác minh phía server, secret manager, input validation, rate limiting, quản lý vòng đời phiên, xóa cache nhạy cảm khi logout/đổi quyền.
- `RULE-DAT-12`: Fail-closed khi xác minh bot token thất bại.
- `RULE-PER-07`: Hủy request không còn cần thiết, không để request phiên cũ cập nhật phiên mới.
- `RULE-API-06`, `RULE-API-09`: Thiết lập timeout và xử lý lỗi chuẩn hóa (không lộ stack trace).
- `RULE-TST-01`, `RULE-TST-03`: Kiểm thử cả luồng hợp lệ và bị từ chối (token rỗng/giả, logout khi request chưa xong).

---

## 5. Tiêu chí nghiệm thu (Acceptance Criteria)

- [ ] `CareersPortalPage.tsx` yêu cầu bot token trước khi gửi hồ sơ ứng tuyển công khai (có chế độ mock/dev an toàn chỉ khi `!import.meta.env.PROD` và không ảnh hưởng production).
- [ ] Phía server xác minh bot token qua biến môi trường secret; trả lỗi HTTP 400/403 rõ ràng khi token thiếu/sai (fail-closed).
- [ ] Không lưu hoặc log Turnstile secret key / token thô trong frontend hoặc log.
- [ ] Khi logout hoặc đổi role/phiên, `useNevantaStore.tsx` kích hoạt `abortController.abort()`, tăng `sessionEpoch`, xóa cache/state nhạy cảm và bỏ qua mọi response trễ từ epoch cũ.
- [ ] Unit test bao phủ: (a) token hợp lệ / không hợp lệ / lỗi mạng, (b) hủy request khi logout, (c) response của phiên cũ bị loại bỏ sau khi đổi phiên.
- [ ] `npx tsc -b --noEmit`, `npm run test:unit`, `npm run build` và `npm run perf:budget` đều **PASS**.
- [ ] Ghi chú rõ phụ thuộc hạ tầng: cần cấu hình `VITE_TURNSTILE_SITE_KEY` và `TURNSTILE_SECRET_KEY` trên Staging/Production trước khi nghiệm thu live.

---

## 6. Lệnh kiểm thử

Tại thư mục `web/`:
```powershell
npx tsc -b --noEmit
npm run test:unit
npm run build
npm run perf:budget
```
