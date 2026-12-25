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

## Các nơi đang dựa vào mặc định `Q1/2027`

| Nơi sử dụng | Đề xuất |
| --- | --- |
| [Default cột `cost_records.period_code`](../supabase/migrations/202612110005_schema_completion_and_constraints.sql#L745) và [RPC duyệt chi hỗ trợ](../supabase/migrations/202612110006_rbac_rls_and_rpcs.sql#L3688) | Ghi rõ mã kỳ trong RPC theo ngày nghiệp vụ đã được phê duyệt, rồi bỏ default cột để lượt ghi thiếu kỳ trả lỗi rõ ràng. |
| [`rpc_record_cost`](../supabase/migrations/202612240015_t3_transaction_integrity.sql) | Bỏ default tham số và fallback khi truyền `NULL` sau khi các caller gửi mã kỳ tường minh. |
| [`rpc_allocate_costs`](../supabase/migrations/202612110007_gate2_fixes.sql#L789) | Yêu cầu caller chọn kỳ phân bổ tường minh. |
| [`useFinanceActions.ts`](../web/src/store/actions/useFinanceActions.ts#L65), [kiểu store](../web/src/store/nevantaStoreTypes.ts#L597) và [`CostsPage.tsx`](../web/src/pages/commercial/CostsPage.tsx#L90) | Bỏ giá trị mặc định và các fallback khi nhập trống, kể cả ô kỳ của dòng được chọn. Giữ ví dụ định dạng trong placeholder nếu cần. |

Seed và test dùng `Q1/2027` tường minh làm fixture. Với chi phí hỗ trợ,
RPC hiện gán `incurred_date` bằng ngày duyệt tại DB. Nếu kỳ phải theo ngày
thực tế phát sinh, cần nguồn ngày thực tế được kiểm chứng từ hồ sơ hoặc
chứng từ. Phương án xác định kỳ cần được chốt trước khi bỏ mặc định ở luồng này.

## Phục hồi sau khi migration đã commit

Lỗi trong quá trình áp dụng làm transaction migration rollback. Với migration
đã commit, thử quy trình phục hồi trên một bản sao local trước. Dừng ghi
nghiệp vụ, sao lưu nhất quán và xác nhận đây là thay đổi schema mới nhất
trước khi chạy SQL rollback bằng tài khoản migration.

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
