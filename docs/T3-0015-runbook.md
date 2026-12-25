# T3 · Kiểm tra trước migration 0015 và phục hồi

## Kiểm tra dữ liệu trước khi áp dụng

Chạy [t3_0015_preflight.sql](../supabase/scripts/t3_0015_preflight.sql) bằng
`psql -X -v ON_ERROR_STOP=1` trên DB local dùng một lần. Báo cáo chỉ đọc
và trả số nhóm trùng, số dòng liên quan theo bảng:

- `placements` gom các placement gốc theo `application_id`. Placement
  chuyển việc vẫn giữ liên kết `old_placement_id`.
- `charges` gom các khoản chưa hủy theo khóa mới
  `direction:object_ref_id:fee_type:milestone`.
- `checkpoint_conclusions` gom các kết luận chưa bị thay thế theo
  `checkpoint_id, metric_code, conclusion_version`.

Nếu có nhóm trùng, đối soát với chủ dữ liệu và chạy lại preflight. Mã lỗi
`T3_0015_DUPLICATES` ghi số nhóm theo bảng. Migration thực hiện lại phép
kiểm tra trong cùng transaction với thay đổi schema và backfill.

## Mã kỳ chi phí

| Nơi từng dùng mặc định `Q1/2027` | Hành vi sau migration |
| --- | --- |
| [`cost_records.period_code` và RPC duyệt chi hỗ trợ](../supabase/migrations/202612240015_t3_transaction_integrity.sql) | Bỏ default của cột. RPC hỗ trợ tự tính mã kỳ từ ngày phát sinh và ghi cả ngày, kỳ, mã chứng từ. |
| [`rpc_record_cost` và `rpc_allocate_costs`](../supabase/migrations/202612240015_t3_transaction_integrity.sql) | Caller truyền mã kỳ tường minh. Giá trị thiếu hoặc trống trả `PERIOD_REQUIRED`. |
| [`useFinanceActions.ts`](../web/src/store/actions/useFinanceActions.ts) và [`CostsPage.tsx`](../web/src/pages/commercial/CostsPage.tsx) | Người dùng nhập mã kỳ khi ghi hoặc phân bổ chi phí. Bản ghi cũ thiếu kỳ hiển thị “chưa xác định”. |

Seed và test dùng `Q1/2027` tường minh làm fixture. Khi duyệt chi hỗ trợ,
người duyệt nhập ngày thực tế phát sinh và chọn chứng từ hợp lệ của vụ việc.
`rpc_approve_support_service_cost(p_case_id, p_incurred_date, p_evidence_id, p_amount)`
kiểm tra ngày theo múi giờ Việt Nam và tự tính mã quý `Qn/YYYY`.
`PERIOD_LOCKED` giữ nguyên đề nghị và hướng người duyệt sang luồng điều chỉnh
bản chốt kỳ. Chữ ký RPC chỉ nhận mã vụ việc và số tiền đã được gỡ.

## Phục hồi sau khi migration đã commit

Lỗi trong quá trình áp dụng làm transaction migration rollback. Với migration
đã commit, thử quy trình phục hồi trên một bản sao local trước. Dừng ghi
nghiệp vụ, sao lưu nhất quán và xác nhận đây là thay đổi schema mới nhất
trước khi chạy [SQL rollback](../supabase/scripts/t3_0015_rollback.sql) bằng
tài khoản migration. Triển khai đồng bộ phiên bản UI và RPC đích khi rollback
vì chữ ký RPC duyệt chi hỗ trợ thay đổi.

Bản phục hồi giữ `entitlement_key` theo `charge_id` trong schema riêng.
Rollback khôi phục khóa của các dòng còn tồn tại theo bản lưu. Khoản phát
sinh sau migration được giữ nguyên bản ghi và chuyển sang khóa theo định
dạng của schema đích. Việc khôi phục mã RPC không đảo ngược các giao dịch
nghiệp vụ đã commit.

Nếu các khoản active xung đột theo khóa đích, rollback dừng với
`T3_0015_ROLLBACK_CONFLICT` và transaction giữ nguyên dữ liệu, trigger và RPC.
Ví dụ tái hiện là một khoản phải thu và một khoản phải trả active cùng
`object_type, object_ref_id, fee_type, milestone`. Chuyển cả hai về khóa
cũ thiếu `direction` sẽ va chạm. Chủ dữ liệu tài chính cần đối soát và
phê duyệt phương án xử lý trước khi thử lại. Nếu cần giữ đồng thời cả
hai khoản active, tiếp tục với schema mới và sửa tiến về phía trước.

Sau rollback trên bản sao, đối chiếu khóa cũ, kiểm tra khoản mới vẫn còn
và xác minh lại phiên bản RPC. Với môi trường có lịch sử migration do công
cụ quản lý, đồng bộ lịch sử bằng quy trình phát hành đã được phê duyệt.
