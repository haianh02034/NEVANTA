# Bằng chứng `PLAN-SEC-09` — Security Headers trong `web/vercel.json`

- **Ngày thực hiện:** `2026-12-23`
- **Branch:** `task/PLAN-SEC-04-09`
- **File đã sửa:** `web/vercel.json`

## Các header đã bổ sung trên route `/(.*)`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `Content-Security-Policy`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://vitals.vercel-insights.com; frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'`

## Trạng thái
- **Cấu hình đã hoàn tất**, chờ kiểm tra trên preview/Staging sau khi gỡ biến UAT để build production sạch (`PLAN-SEC-04`).
