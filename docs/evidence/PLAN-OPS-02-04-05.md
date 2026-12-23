# Bằng chứng Phase 06 (`PLAN-OPS-02`, `PLAN-OPS-04`, `PLAN-OPS-05`) & Phase 05 (`PLAN-ARC-01`)

- **Ngày thực hiện:** `2026-12-23`
- **Branch:** `task/PLAN-SEC-04-09`

## Tệp đã tạo
- [ci-release-gates.yml](file:///e:/NEVANTA/.github/workflows/ci-release-gates.yml) — Pipeline tự động 3 job: (1) Quality/Unit Tests/Build/Perf Budget + UAT leak scan, (2) SCA `npm audit --audit-level=high`, (3) Secret Scanning `gitleaks/gitleaks-action@v2`.
- [.gitleaks.toml](file:///e:/NEVANTA/.gitleaks.toml) — Luật quét tùy chỉnh cho Google/Gemini API key & Supabase `service_role` key.
- [dependabot.yml](file:///e:/NEVANTA/.github/dependabot.yml) — Cập nhật bảo mật hàng tuần cho `npm` (`/web`) và `github-actions`.
- [ADR-001-modular-monolith.md](file:///e:/NEVANTA/docs/sad/ADR-001-modular-monolith.md) — Kiến trúc Modular Monolith và luật chiều phụ thuộc (`RULE-ARC-05`).
