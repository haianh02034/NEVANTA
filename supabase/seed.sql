-- ============================================================================
-- NEVANTA Idempotent Baseline Seed (U16a / U16b + RBAC + Catalogs + Config)
-- ============================================================================
-- Safe to re-run multiple times (ON CONFLICT DO NOTHING / DO UPDATE).
-- Preserves canonical IDs ('CMP-01', 'CMP-02', 'CC-01', 'CC-02', 'KH-01', 'KH-02',
-- 'REQ-01', 'REQ-02', 'PER-01'..'PER-05', 'DT-A', 'DT-B').
-- ============================================================================

SET search_path TO public, extensions;

-- ----------------------------------------------------------------------------
-- 1. App Settings & Org Catalogs
-- ----------------------------------------------------------------------------
INSERT INTO app_settings (setting_key, setting_value, updated_by) VALUES
  ('act03_absent', '{"enabled": false}'::jsonb, 'usr-pm-01'),
  ('i18_legal_approved', '{"approved": false}'::jsonb, 'usr-leg-01')
ON CONFLICT (setting_key) DO NOTHING;

INSERT INTO departments (department_id, dept_code, dept_name) VALUES
  ('DEPT-BD',   'BD',   'Phòng Kinh doanh'),
  ('DEPT-OPS',  'OPS',  'Khối Vận hành & Hub'),
  ('DEPT-REC',  'REC',  'Phòng Tuyển dụng'),
  ('DEPT-VMS',  'VMS',  'Phòng Quản trị Nguồn'),
  ('DEPT-GMD',  'GMD',  'Phòng Truyền thông GMD'),
  ('DEPT-FIN',  'FIN',  'Phòng Tài chính Kế toán'),
  ('DEPT-LEG',  'LEG',  'Phòng Pháp chế'),
  ('DEPT-PMO',  'PMO',  'Ban Quản lý Dự án NEVANTA'),
  ('DEPT-AUD',  'AUD',  'Ban Kiểm tra Tập đoàn'),
  ('DEPT-IT',   'IT',   'Phòng Công nghệ Thông tin'),
  ('DEPT-SPD',  'SPD',  'Bộ phận Dữ liệu & Chỉ tiêu (SPD)')
ON CONFLICT (department_id) DO NOTHING;

INSERT INTO positions (position_id, position_code, position_name) VALUES
  ('POS-STAFF', 'STAFF', 'Chuyên viên'),
  ('POS-LEAD',  'LEAD',  'Đầu mối / Trưởng nhóm'),
  ('POS-PM',    'PM',    'Trưởng dự án'),
  ('POS-AUD',   'AUD',   'Kiểm toán độc lập')
ON CONFLICT (position_id) DO NOTHING;

INSERT INTO classification_levels (level_id, level_code, level_name, rank_order) VALUES
  ('LVL-PUB',  'PUBLIC',       'Công khai',           1),
  ('LVL-INT',  'INTERNAL',     'Nội bộ',              2),
  ('LVL-CONF', 'CONFIDENTIAL', 'Bảo mật nghiệp vụ',   3),
  ('LVL-REST', 'RESTRICTED',   'Hạn chế cao (PII/KN)', 4)
ON CONFLICT (level_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. Roles, Permissions, Role-Permissions, Users, Assignments & Scope Grants
-- ----------------------------------------------------------------------------
INSERT INTO roles (role_id, role_code, role_name, role_name_en, department, is_read_only, description) VALUES
  ('ACT-01', 'ACT-01', 'Kinh doanh',                    'Business Development',          'Phòng Kinh doanh',           FALSE, 'Quản lý khách hàng, JD đầu vào, phụ lục phí và đề nghị tính phí.'),
  ('ACT-02', 'ACT-02', 'Điều phối khu vực',             'Hub Coordinator',               'Khối Điều phối Hub',         FALSE, 'Kiểm tra chéo D1, phân bổ đối tác nguồn và đối soát Dx theo Hub.'),
  ('ACT-03', 'ACT-03', 'Anh Hữu — Đầu mối vận hành',    'Ops Lead — Mr. Huu',            'Khối Vận hành NEVANTA',      FALSE, 'Duyệt JD trực tiếp (A01-3), thẩm định tranh chấp (A04-4) & duyệt chi <= 5M (A08-1).'),
  ('ACT-04', 'ACT-04', 'Chuyên viên tuyển dụng',        'Recruiter',                     'Phòng Tuyển dụng',           FALSE, 'Xác minh danh tính, sàng lọc, phỏng vấn, offer, Hộ chiếu & Job Fit.'),
  ('ACT-05', 'ACT-05', 'Nhân sự tại nhà máy',           'Onsite Coordinator',            'Đội Onsite',                 FALSE, 'Nhập hộ D1 kèm chứng cứ khách hàng, mở vụ việc hỗ trợ.'),
  ('ACT-06', 'ACT-06', 'Quản lý đối tác nguồn',         'VMS Manager',                   'Phòng Quản trị Nguồn',       FALSE, 'Quản lý đối tác nguồn, phân bổ chỉ tiêu và mở tranh chấp nguồn.'),
  ('ACT-09', 'ACT-09', 'Biên tập & Đăng tin',           'GMD & Web Editor',              'Phòng Truyền thông GMD',     FALSE, 'Biên tập & trình duyệt tin tuyển dụng Việt–Anh.'),
  ('ACT-10', 'ACT-10', 'Tài chính — Kế toán',           'Finance',                       'Phòng Tài chính Kế toán',    FALSE, 'Kiểm soát khoản phí, hóa đơn/lệnh chi, chi phí và lập chốt kỳ.'),
  ('ACT-11', 'ACT-11', 'Pháp chế',                      'Legal & Compliance',            'Phòng Pháp chế',             FALSE, 'Rà soát pháp lý Web, xử lý yêu cầu dữ liệu I18 & duyệt cổng dữ liệu thật.'),
  ('ACT-12', 'ACT-12', 'Trưởng dự án',                  'Project Director',              'Ban Quản lý Dự án NEVANTA',  FALSE, 'Phê duyệt tối cao, duyệt thay ACT-03 khi vắng mặt, khóa kỳ & duyệt PII/RBAC.'),
  ('ACT-13', 'ACT-13', 'Kiểm tra độc lập (Chỉ xem)',    'Independent Auditor (Read-only)','Ban Kiểm tra Tập đoàn',     TRUE,  'Chỉ xem 100% — truy vết ngược từ bản chốt kỳ LOCKED về chứng từ gốc.'),
  ('ACT-14', 'ACT-14', 'Quản trị IT',                   'IT Admin',                      'Phòng Công nghệ Thông tin',  FALSE, 'Thực thi phân quyền sau duyệt, đồng bộ Workspace, xử lý lô/sự kiện & phát hành.'),
  ('ACT-15', 'ACT-15', 'Scheduler (Hệ thống)',          'Scheduler',                     'Hệ thống Tự động',           FALSE, 'Tác nhân kích hoạt theo lịch: sinh Dx, quét hết hạn & nhắc việc.'),
  ('ACT-16', 'ACT-16', 'Hệ thống ngoài (INT)',          'External System Service',       'Tích hợp Hệ thống',          FALSE, 'Tài khoản dịch vụ đại diện Website công khai, Workspace & Batch API.'),
  ('ACT-17', 'ACT-17', 'SPD — Dữ liệu & Chỉ tiêu',      'SPD Planning',                  'Bộ phận Dữ liệu & Chỉ tiêu', FALSE, 'Cung cấp dữ liệu nền và chỉ tiêu KPI theo kỳ.')
ON CONFLICT (role_id) DO UPDATE SET
  role_name = EXCLUDED.role_name,
  role_name_en = EXCLUDED.role_name_en,
  is_read_only = EXCLUDED.is_read_only;

INSERT INTO permissions (permission_id, permission_code, resource, action) VALUES
  ('PRM-CRM-VIEW',    'CRM:VIEW',    'crm',        'VIEW'),
  ('PRM-CRM-CREATE',  'CRM:CREATE',  'crm',        'CREATE'),
  ('PRM-JD-CONFIRM',  'JD:CONFIRM',  'jd_versions','CONFIRM'),
  ('PRM-D1-APPROVE',  'D1:APPROVE',  'd1_proposals','APPROVE'),
  ('PRM-LOCK',        'SNAP:LOCK',   'snapshots',  'LOCK'),
  ('PRM-EXPORT',      'DATA:EXPORT', 'exports',    'EXPORT'),
  ('PRM-RBAC-UPDATE', 'RBAC:UPDATE', 'rbac',       'UPDATE')
ON CONFLICT (permission_id) DO NOTHING;

INSERT INTO role_permissions (role_permission_id, role_id, permission_id) VALUES
  ('RP-01', 'ACT-01', 'PRM-CRM-CREATE'),
  ('RP-02', 'ACT-03', 'PRM-JD-CONFIRM'),
  ('RP-03', 'ACT-02', 'PRM-D1-APPROVE'),
  ('RP-04', 'ACT-12', 'PRM-LOCK'),
  ('RP-05', 'ACT-12', 'PRM-EXPORT'),
  ('RP-06', 'ACT-13', 'PRM-CRM-VIEW'),
  ('RP-07', 'ACT-14', 'PRM-RBAC-UPDATE')
ON CONFLICT (role_permission_id) DO NOTHING;

INSERT INTO nevanta_users (user_id, department_id, position_id, username, email, full_name, account_type, mfa_enabled, account_status) VALUES
  ('usr-bd-01',     'DEPT-BD',  'POS-STAFF', 'bd-01',         'bd@nevanta.vn',              'Trần Minh Quang',        'HUMAN',   TRUE,  'ACTIVE'),
  ('usr-hub-dhp',   'DEPT-OPS', 'POS-LEAD',  'hub-dhp',       'hub-dhp@nevanta.vn',         'Lê Thị Hương',           'HUMAN',   TRUE,  'ACTIVE'),
  ('usr-hub-qy',    'DEPT-OPS', 'POS-LEAD',  'hub-qy',        'hub-qy@nevanta.vn',          'Nguyễn Văn Hải',         'HUMAN',   TRUE,  'ACTIVE'),
  ('usr-hub-thp',   'DEPT-OPS', 'POS-LEAD',  'hub-thp',       'hub-thp@nevanta.vn',         'Phạm Thị Lan',           'HUMAN',   TRUE,  'ACTIVE'),
  ('usr-ops-huu',   'DEPT-OPS', 'POS-LEAD',  'ops-huu',       'ops-huu@nevanta.vn',         'Nguyễn Công Hữu',        'HUMAN',   TRUE,  'ACTIVE'),
  ('usr-rec-01',    'DEPT-REC', 'POS-STAFF', 'rec-01',        'recruiter@nevanta.vn',       'Phạm Thu Trang',         'HUMAN',   TRUE,  'ACTIVE'),
  ('usr-ons-01',    'DEPT-OPS', 'POS-STAFF', 'ons-01',        'onsite@nevanta.vn',          'Đỗ Văn Nam',             'HUMAN',   TRUE,  'ACTIVE'),
  ('usr-vms-01',    'DEPT-VMS', 'POS-LEAD',  'vms-01',        'vms@nevanta.vn',             'Vũ Hoàng Long',          'HUMAN',   TRUE,  'ACTIVE'),
  ('usr-gmd-01',    'DEPT-GMD', 'POS-STAFF', 'gmd-01',        'gmd@nevanta.vn',             'Nguyễn Lan Anh',         'HUMAN',   TRUE,  'ACTIVE'),
  ('usr-fin-01',    'DEPT-FIN', 'POS-LEAD',  'fin-01',        'finance@nevanta.vn',         'Hoàng Thanh Mai',        'HUMAN',   TRUE,  'ACTIVE'),
  ('usr-leg-01',    'DEPT-LEG', 'POS-LEAD',  'leg-01',        'legal@nevanta.vn',           'Lê Bảo Ngọc',            'HUMAN',   TRUE,  'ACTIVE'),
  ('usr-pm-01',     'DEPT-PMO', 'POS-PM',    'pm-01',         'pm@nevanta.vn',              'Trần Quốc Bảo',          'HUMAN',   TRUE,  'ACTIVE'),
  ('usr-aud-01',    'DEPT-AUD', 'POS-AUD',   'aud-01',        'auditor@nevanta.vn',         'Ngô Minh Đức (Kiểm toán)','HUMAN',  TRUE,  'ACTIVE'),
  ('usr-it-01',     'DEPT-IT',  'POS-LEAD',  'it-01',         'it-admin@nevanta.vn',        'Bùi Tuấn Anh',           'HUMAN',   TRUE,  'ACTIVE'),
  ('usr-spd-01',    'DEPT-SPD', 'POS-STAFF', 'spd-01',        'spd@nevanta.vn',             'Đinh Thu Hà',            'HUMAN',   TRUE,  'ACTIVE'),
  ('sys-scheduler', 'DEPT-IT',  'POS-STAFF', 'sys-scheduler', 'scheduler@nevanta.internal', 'NEVANTA Scheduler',      'SYSTEM',  FALSE, 'ACTIVE'),
  ('svc-external',  'DEPT-IT',  'POS-STAFF', 'svc-external',  'external@nevanta.internal',  'External Gateway Service','SERVICE',FALSE, 'ACTIVE')
ON CONFLICT (user_id) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  email = EXCLUDED.email;

INSERT INTO api_clients (client_id, user_id, client_code, client_name, allowed_scopes, status) VALUES
  ('CLI-WEB-01', 'svc-external', 'WEB_PORTAL_INT01', 'Public Careers Portal INT-01', '["INT-01:SUBMIT"]'::jsonb, 'ACTIVE'),
  ('CLI-API-02', 'svc-external', 'PARTNER_BATCH_INT03', 'Partner & Workspace Sync INT-02/03/05', '["INT-02:SYNC","INT-03:BATCH","INT-05:EVENT"]'::jsonb, 'ACTIVE')
ON CONFLICT (client_id) DO NOTHING;

INSERT INTO role_assignments (role_assignment_id, user_id, role_id, effective_from, assignment_status) VALUES
  ('RA-BD-01',   'usr-bd-01',     'ACT-01', DATE '2026-01-01', 'ACTIVE'),
  ('RA-HUB-DHP', 'usr-hub-dhp',   'ACT-02', DATE '2026-01-01', 'ACTIVE'),
  ('RA-HUB-QY',  'usr-hub-qy',    'ACT-02', DATE '2026-01-01', 'ACTIVE'),
  ('RA-HUB-THP', 'usr-hub-thp',   'ACT-02', DATE '2026-01-01', 'ACTIVE'),
  ('RA-OPS-HUU', 'usr-ops-huu',   'ACT-03', DATE '2026-01-01', 'ACTIVE'),
  ('RA-REC-01',  'usr-rec-01',    'ACT-04', DATE '2026-01-01', 'ACTIVE'),
  ('RA-ONS-01',  'usr-ons-01',    'ACT-05', DATE '2026-01-01', 'ACTIVE'),
  ('RA-VMS-01',  'usr-vms-01',    'ACT-06', DATE '2026-01-01', 'ACTIVE'),
  ('RA-GMD-01',  'usr-gmd-01',    'ACT-09', DATE '2026-01-01', 'ACTIVE'),
  ('RA-FIN-01',  'usr-fin-01',    'ACT-10', DATE '2026-01-01', 'ACTIVE'),
  ('RA-LEG-01',  'usr-leg-01',    'ACT-11', DATE '2026-01-01', 'ACTIVE'),
  ('RA-PM-01',   'usr-pm-01',     'ACT-12', DATE '2026-01-01', 'ACTIVE'),
  ('RA-AUD-01',  'usr-aud-01',    'ACT-13', DATE '2026-01-01', 'ACTIVE'),
  ('RA-IT-01',   'usr-it-01',     'ACT-14', DATE '2026-01-01', 'ACTIVE'),
  ('RA-SPD-01',  'usr-spd-01',    'ACT-17', DATE '2026-01-01', 'ACTIVE'),
  ('RA-SCH-01',  'sys-scheduler', 'ACT-15', DATE '2026-01-01', 'ACTIVE'),
  ('RA-SVC-01',  'svc-external',  'ACT-16', DATE '2026-01-01', 'ACTIVE')
ON CONFLICT (role_assignment_id) DO NOTHING;

INSERT INTO scope_grants (scope_grant_id, user_id, scope_type, scope_id, effective_from, grant_status) VALUES
  ('SG-BD-01',   'usr-bd-01',     'HUB', 'ALL',     DATE '2026-01-01', 'ACTIVE'),
  ('SG-HUB-DHP', 'usr-hub-dhp',   'HUB', 'HUB-DHP', DATE '2026-01-01', 'ACTIVE'),
  ('SG-HUB-QY',  'usr-hub-qy',    'HUB', 'HUB-QY',  DATE '2026-01-01', 'ACTIVE'),
  ('SG-HUB-THP', 'usr-hub-thp',   'HUB', 'HUB-THP', DATE '2026-01-01', 'ACTIVE'),
  ('SG-OPS-HUU', 'usr-ops-huu',   'HUB', 'ALL',     DATE '2026-01-01', 'ACTIVE'),
  ('SG-REC-01',  'usr-rec-01',    'HUB', 'ALL',     DATE '2026-01-01', 'ACTIVE'),
  ('SG-ONS-DHP', 'usr-ons-01',    'HUB', 'HUB-DHP', DATE '2026-01-01', 'ACTIVE'),
  ('SG-ONS-QY',  'usr-ons-01',    'HUB', 'HUB-QY',  DATE '2026-01-01', 'ACTIVE'),
  ('SG-VMS-01',  'usr-vms-01',    'HUB', 'ALL',     DATE '2026-01-01', 'ACTIVE'),
  ('SG-GMD-01',  'usr-gmd-01',    'HUB', 'ALL',     DATE '2026-01-01', 'ACTIVE'),
  ('SG-FIN-01',  'usr-fin-01',    'HUB', 'ALL',     DATE '2026-01-01', 'ACTIVE'),
  ('SG-LEG-01',  'usr-leg-01',    'HUB', 'ALL',     DATE '2026-01-01', 'ACTIVE'),
  ('SG-PM-01',   'usr-pm-01',     'HUB', 'ALL',     DATE '2026-01-01', 'ACTIVE'),
  ('SG-AUD-01',  'usr-aud-01',    'HUB', 'ALL',     DATE '2026-01-01', 'ACTIVE'),
  ('SG-IT-01',   'usr-it-01',     'HUB', 'ALL',     DATE '2026-01-01', 'ACTIVE'),
  ('SG-SPD-01',  'usr-spd-01',    'HUB', 'ALL',     DATE '2026-01-01', 'ACTIVE'),
  ('SG-SCH-01',  'sys-scheduler', 'HUB', 'ALL',     DATE '2026-01-01', 'ACTIVE'),
  ('SG-SVC-01',  'svc-external',  'HUB', 'ALL',     DATE '2026-01-01', 'ACTIVE')
ON CONFLICT (scope_grant_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. Rule Versions, Retention Policies & Catalogs
-- ----------------------------------------------------------------------------
INSERT INTO rule_versions (rule_version_id, rule_code, rule_type, version_no, rule_content, rule_status) VALUES
  ('RV-VMS-ATTR-V1', 'VMS-ATTR',  'SOURCE_PRIORITY', 1, '{"priority":"FIRST_VALID_SUBMISSION_WITH_EVIDENCE"}'::jsonb, 'ACTIVE'),
  ('RV-RUBRIC-V1',   'RUBRIC',    'RUBRIC',          1, '{"weights":[25,25,25,25]}'::jsonb, 'ACTIVE'),
  ('RV-JF-V1',       'JOB_FIT',   'JOB_FIT',         1, '{"whitelistOnly":true}'::jsonb, 'ACTIVE'),
  ('RV-QUAL-V1',     'QUALITY',   'QUALITY',         1, '{"minScore":80}'::jsonb, 'ACTIVE'),
  ('RV-K03-V1',      'K03_DX',    'CHECKPOINT',      1, '{"autoConfirmOnDualMatch":true}'::jsonb, 'ACTIVE'),
  ('RV-FEE-V1',      'FEE_STD',   'FEE',             1, '{"eligibleMetrics":["START","K03A"]}'::jsonb, 'ACTIVE'),
  ('RV-COST-V1',     'COST_STD',  'COST_ALLOC',      1, '{"denominators":["START","RETENTION"]}'::jsonb, 'ACTIVE'),
  ('RV-RET-V1',      'RET_I18',   'RETENTION',       1, '{"policy":"I18-v1.0"}'::jsonb, 'ACTIVE')
ON CONFLICT (rule_version_id) DO NOTHING;

INSERT INTO retention_policies (retention_policy_id, rule_version_id, data_category, target_table, retention_days, disposal_method) VALUES
  ('RET-01', 'RV-RET-V1', 'Hồ sơ chưa trúng tuyển', 'application_submissions', 365,  'DELETE'),
  ('RET-02', 'RV-RET-V1', 'Hồ sơ gắn bản chốt LOCKED', 'person_pii',             1825, 'ANONYMIZE'),
  ('RET-03', 'RV-RET-V1', 'Chứng từ tài chính',       'charges',                 3650, 'ARCHIVE')
ON CONFLICT (retention_policy_id) DO NOTHING;

INSERT INTO job_catalog (job_id, job_code, job_name, occupation_group, service_line, status) VALUES
  ('JOB-SMT-01', 'JOB-SMT-OP',   'Công nhân Vận hành Dây chuyền SMT',         'ELECTRONICS_SMT', 'RPO_PRODUCTION', 'ACTIVE'),
  ('JOB-CNC-02', 'JOB-CNC-TECH', 'Kỹ thuật viên Vận hành Máy CNC & QC',       'MECHANICAL_CNC',  'RPO_TECHNICAL',  'ACTIVE'),
  ('JOB-QC-03',  'JOB-QC-INS',   'Nhân viên Kiểm tra Chất lượng (IQC/OQC)',   'QUALITY_CONTROL', 'RPO_TECHNICAL',  'ACTIVE')
ON CONFLICT (job_id) DO NOTHING;

INSERT INTO skills_catalog (skill_id, skill_code, skill_name, skill_category, status) VALUES
  ('SKL-01', 'ESD-SAFE',  'An toàn Phòng sạch ESD',                     'An toàn & Tuân thủ', 'ACTIVE'),
  ('SKL-02', 'SOLDER-01', 'Hàn linh kiện vi mạch',                      'Kỹ năng chuyên môn', 'ACTIVE'),
  ('SKL-03', 'CNC-2D',    'Đọc bản vẽ kỹ thuật 2D & Đo panme',          'Kỹ năng kỹ thuật',   'ACTIVE'),
  ('SKL-04', 'SKL-SMT-01','Vận hành & kiểm tra linh kiện SMT',          'Kỹ năng chuyên môn', 'ACTIVE')
ON CONFLICT (skill_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. CRM: Hubs, Customers, Contacts, Sites, Campaigns, Requisitions (Keep CMP-01/CMP-02!)
-- ----------------------------------------------------------------------------
INSERT INTO hubs (hub_id, code, name, region, status, coordinator_user_id) VALUES
  ('HUB-DHP', 'DHP', 'Hub Đông Hải Phòng', 'KCN VSIP & Đình Vũ',               'ACTIVE', 'usr-hub-dhp'),
  ('HUB-QY',  'QY',  'Hub Quảng Yên',      'KCN Bắc Tiền Phong & Sông Khoai',  'ACTIVE', 'usr-hub-qy'),
  ('HUB-THP', 'THP', 'Hub Tây Hải Phòng',  'KCN Tràng Duệ & An Dương',         'ACTIVE', 'usr-hub-thp')
ON CONFLICT (hub_id) DO UPDATE SET coordinator_user_id = EXCLUDED.coordinator_user_id;

INSERT INTO customers (customer_id, code, name, industry, hub_id, status, tax_code, account_owner_id, primary_contact, verification_source) VALUES
  ('KH-01', 'KH-01', 'Công ty TNHH Điện tử VinaTech Đông HP',      'Sản xuất Linh kiện Điện tử (SMT)', 'HUB-DHP', 'ACTIVE', '0201987654', 'usr-bd-01', 'Bà Nguyễn Thị Hạnh', 'GPKD + Hợp đồng RPO'),
  ('KH-02', 'KH-02', 'Công ty TNHH Cơ khí Chính xác Amata Quảng Yên','Gia công Cơ khí CNC',             'HUB-QY',  'ACTIVE', '5702123456', 'usr-bd-01', 'Ông Phạm Đức Thắng', 'GPKD + Hợp đồng RPO')
ON CONFLICT (customer_id) DO UPDATE SET
  tax_code = EXCLUDED.tax_code,
  account_owner_id = EXCLUDED.account_owner_id,
  primary_contact = EXCLUDED.primary_contact;

INSERT INTO sites (site_id, customer_id, hub_id, code, name, address, status) VALUES
  ('SITE-01', 'KH-01', 'HUB-DHP', 'VT-DHP-01', 'Nhà máy VinaTech VSIP (Xưởng SMT)',    'Lô CN-04, KCN VSIP Hải Phòng, Thủy Nguyên',   'ACTIVE'),
  ('SITE-02', 'KH-02', 'HUB-QY',  'AM-QY-01',  'Nhà máy Amata Sông Khoai (Xưởng CNC)', 'Lô A2, KCN Sông Khoai, Quảng Yên, Quảng Ninh', 'ACTIVE'),
  ('SITE-01B','KH-01', 'HUB-DHP', 'VT-DHP-02', 'Nhà máy VinaTech Đình Vũ (Xưởng Đóng gói)','Lô DV-08, KCN Đình Vũ, Hải An, Hải Phòng','ACTIVE')
ON CONFLICT (site_id) DO UPDATE SET code = EXCLUDED.code;

INSERT INTO customer_contacts (contact_id, customer_id, site_id, full_name, role_title, phone_masked, email, is_primary, can_confirm_d1, can_confirm_dx, active) VALUES
  ('CC-01', 'KH-01', 'SITE-01', 'Bà Nguyễn Thị Hạnh', 'Trưởng phòng Nhân sự Nhà máy', '0912***456', 'hanh.nt@vinatech-hp.vn', TRUE, TRUE, TRUE, TRUE),
  ('CC-02', 'KH-02', 'SITE-02', 'Ông Phạm Đức Thắng', 'Giám đốc Sản xuất',            '0988***321', 'thang.pd@amata-qy.vn',   TRUE, TRUE, TRUE, TRUE)
ON CONFLICT (contact_id) DO UPDATE SET
  site_id = EXCLUDED.site_id,
  can_confirm_d1 = TRUE,
  can_confirm_dx = TRUE,
  active = TRUE;

INSERT INTO campaigns (campaign_id, customer_id, hub_id, code, name, target_headcount, start_date, end_date, status) VALUES
  ('CMP-01', 'KH-01', 'HUB-DHP', 'CMP-01', 'Chiến dịch Tuyển dụng Quý 1/2027 — VinaTech SMT',      120, DATE '2027-02-01', DATE '2027-06-30', 'ACTIVE'),
  ('CMP-02', 'KH-02', 'HUB-QY',  'CMP-02', 'Chiến dịch Tuyển dụng Kỹ thuật viên CNC — Quảng Yên',  60, DATE '2027-02-15', DATE '2027-06-30', 'ACTIVE')
ON CONFLICT (campaign_id) DO UPDATE SET
  code = EXCLUDED.code,
  target_headcount = EXCLUDED.target_headcount;

INSERT INTO requisitions (requisition_id, code, customer_id, site_id, campaign_id, hub_id, job_catalog_id, title, target_headcount, filled_count, status, active_jd_version_id, created_by) VALUES
  ('REQ-01', 'REQ-DHP-2027-001', 'KH-01', 'SITE-01', 'CMP-01', 'HUB-DHP', 'JOB-SMT-01', 'Công nhân Vận hành Dây chuyền SMT',      50, 3, 'OPEN', 'JDV-01-V1', 'usr-bd-01'),
  ('REQ-02', 'REQ-QY-2027-001',  'KH-02', 'SITE-02', 'CMP-02', 'HUB-QY',  'JOB-CNC-02', 'Kỹ thuật viên Vận hành Máy CNC & QC',    30, 1, 'OPEN', 'JDV-02-V2', 'usr-bd-01')
ON CONFLICT (requisition_id) DO UPDATE SET
  job_catalog_id = EXCLUDED.job_catalog_id,
  active_jd_version_id = EXCLUDED.active_jd_version_id,
  created_by = EXCLUDED.created_by;

-- ----------------------------------------------------------------------------
-- 5. JD Versions & Web VI-EN Publications
-- ----------------------------------------------------------------------------
INSERT INTO jd_versions (
  jd_version_id, requisition_id, version_number, title_vi, title_en, salary_range, shift_pattern,
  requirements_vi, requirements, benefits, internal_notes, lifecycle_status, change_summary, created_by, confirmed_by, confirmed_at
) VALUES
  ('JDV-01-V1', 'REQ-01', 1,
   'Công nhân Vận hành Dây chuyền SMT (Không yêu cầu kinh nghiệm)',
   'SMT Production Line Operator (Full-time)',
   '9.500.000 – 12.500.000 VNĐ/tháng', '2 ca luân phiên (08:00–17:00 / 20:00–05:00)',
   'Đủ 18 tuổi, sẵn sàng làm phòng sạch ESD',
   ARRAY['Đủ 18 tuổi, sức khỏe tốt, mắt không cận nặng', 'Sẵn sàng làm việc trong môi trường phòng sạch ESD', 'Ưu tiên có chứng chỉ An toàn lao động hoặc từng làm điện tử'],
   ARRAY['Phụ cấp chuyên cần 600.000 đ + Nhà ở/Đi lại 800.000 đ', 'Đóng BHXH đầy đủ từ tháng đầu, thưởng tháng 13', 'Xe đưa đón nội thành Hải Phòng & Thủy Nguyên'],
   'NỘI BỘ: Phí nhận việc 2 triệu, thưởng duy trì 30 ngày tại khách hàng 1 triệu, bảo hành 15 ngày.',
   'CONFIRMED', 'Khởi tạo mô tả công việc phiên bản 1 — Anh Nguyễn Công Hữu xác nhận trực tiếp.',
   'usr-bd-01', 'usr-ops-huu', TIMESTAMPTZ '2027-02-11T09:30:00Z'),

  ('JDV-02-V1', 'REQ-02', 1,
   'Kỹ thuật viên Vận hành Máy CNC (Bản v1)',
   'CNC Machine Operator (v1)',
   '11.000.000 – 14.000.000 VNĐ/tháng', 'Ca hành chính + Tăng ca theo đơn hàng',
   'Tốt nghiệp Trung cấp Cơ khí trở lên',
   ARRAY['Tốt nghiệp Trung cấp Cơ khí trở lên', 'Biết đọc bản vẽ kỹ thuật 2D'],
   ARRAY['Phụ cấp ăn ca 35.000 đ/bữa', 'Ký túc xá miễn phí tại Quảng Yên'],
   'NỘI BỘ: Đã thay thế bởi v2 sau khi khách tăng yêu cầu đo kiểm QC.',
   'SUPERSEDED', 'Phiên bản gốc v1 (lưu lịch sử phỏng vấn Trần Thị Bình).',
   'usr-bd-01', 'usr-ops-huu', TIMESTAMPTZ '2027-02-19T10:00:00Z'),

  ('JDV-02-V2', 'REQ-02', 2,
   'Kỹ thuật viên Vận hành Máy CNC & Đo kiểm QC',
   'CNC Machine Operator & QC Inspector',
   '12.500.000 – 16.000.000 VNĐ/tháng', '2 ca luân phiên, hỗ trợ phụ cấp ca đêm 35%',
   'Trung cấp/Cao đẳng Cơ khí, đọc bản vẽ & đo kiểm QC',
   ARRAY['Tốt nghiệp Trung cấp/Cao đẳng Cơ khí hoặc Cơ điện tử', 'Sử dụng thành thạo thước cặp, panme và đọc bản vẽ kỹ thuật', 'Chứng chỉ An toàn vận hành máy công nghiệp còn hạn'],
   ARRAY['Thu nhập thực nhận 12.5M – 16M + Thưởng năng suất', 'Ký túc xá tiêu chuẩn hoặc hỗ trợ thuê trọ 1.000.000 đ', 'Đào tạo vận hành CNC 5 trục chuẩn Nhật Bản'],
   'NỘI BỘ: Tăng lương trần lên 16 triệu; chuyển đổi hồ sơ Trần Thị Bình sang phiên bản mới.',
   'CONFIRMED', 'Nâng cấp v1 -> v2 bổ sung yêu cầu đo kiểm QC & tăng khung lương.',
   'usr-bd-01', 'usr-ops-huu', TIMESTAMPTZ '2027-03-05T14:15:00Z'),

  ('JDV-01-V2-DRAFT', 'REQ-01', 2,
   'Công nhân Vận hành Dây chuyền SMT — Đợt Tuyển Tháng 4/2027',
   'SMT Production Line Operator — April 2027 Batch',
   '10.000.000 – 13.200.000 VNĐ/tháng', '2 ca luân phiên (08:00–17:00 / 20:00–05:00)',
   'Đủ 18-40 tuổi, ưu tiên kinh nghiệm phòng sạch 6 tháng',
   ARRAY['Đủ 18–40 tuổi, sức khỏe đạt chuẩn khám đầu vào', 'Ưu tiên có kinh nghiệm phòng sạch SMT từ 6 tháng'],
   ARRAY['Tăng phụ cấp chuyên cần lên 800.000 đ/tháng', 'Hỗ trợ nhà ở 1.000.000 đ/tháng cho lao động ngoại tỉnh'],
   'NỘI BỘ: Chờ Anh Nguyễn Công Hữu xác nhận trực tiếp trước khi tách bản đăng tuyển.',
   'PENDING_CONFIRMATION', 'Đề xuất tăng phụ cấp chuyên cần đợt tháng 4 — chờ Đầu mối vận hành duyệt.',
   'usr-bd-01', NULL, NULL)
ON CONFLICT (jd_version_id) DO NOTHING;

UPDATE jd_versions SET superseded_by = 'JDV-02-V2' WHERE jd_version_id = 'JDV-02-V1' AND superseded_by IS NULL;

INSERT INTO publication_drafts (draft_id, jd_version_id, created_by, draft_status, allowed_fields) VALUES
  ('DFT-01', 'JDV-01-V1', 'usr-bd-01', 'APPROVED', ARRAY['title', 'salaryRange', 'shiftPattern', 'requirements', 'benefits', 'location']),
  ('DFT-02', 'JDV-02-V2', 'usr-bd-01', 'APPROVED', ARRAY['title', 'salaryRange', 'shiftPattern', 'requirements', 'benefits', 'location'])
ON CONFLICT (draft_id) DO NOTHING;

INSERT INTO web_contents (content_id, draft_id, content_group_id, locale, title, body, status) VALUES
  ('WC-01-VI', 'DFT-01', 'CG-PUB-01', 'vi', 'Tuyển 50 Công nhân Vận hành Dây chuyền SMT', 'Môi trường phòng sạch hiện đại, xe đưa đón, đóng BHXH từ tháng đầu.', 'PUBLISHED'),
  ('WC-01-EN', 'DFT-01', 'CG-PUB-01', 'en', 'Hiring 50 SMT Production Line Operators', 'Modern ESD cleanroom, shuttle bus, full social insurance from month 1.', 'PUBLISHED'),
  ('WC-02-VI', 'DFT-02', 'CG-PUB-02', 'vi', 'Tuyển 30 Kỹ thuật viên Vận hành Máy CNC & QC', 'Đào tạo CNC 5 trục chuẩn Nhật Bản, ký túc xá miễn phí.', 'PUBLISHED'),
  ('WC-02-EN', 'DFT-02', 'CG-PUB-02', 'en', 'Hiring 30 CNC Machine Operators & QC Inspectors', '5-axis CNC training, free dormitory.', 'PUBLISHED'),
  ('WC-STATIC-I18-VI', NULL, 'CG-I18', 'vi', 'Chính sách Bảo vệ Dữ liệu Cá nhân (I18)', 'NEVANTA cam kết bảo vệ dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP.', 'PUBLISHED'),
  ('WC-STATIC-I18-EN', NULL, 'CG-I18', 'en', 'Personal Data Protection Policy (I18)', 'NEVANTA protects candidate personal data under Decree 13/2023/ND-CP.', 'PUBLISHED')
ON CONFLICT (content_id) DO NOTHING;

INSERT INTO web_assets (asset_id, content_id, asset_url, asset_type, usage_rights, rights_expire_at, status) VALUES
  ('AST-01', 'WC-01-VI', 'https://cdn.nevanta.vn/assets/smt-banner.jpg', 'BANNER', 'NEVANTA_OWNED', DATE '2028-12-31', 'ACTIVE'),
  ('AST-02', 'WC-02-VI', 'https://cdn.nevanta.vn/assets/cnc-banner.jpg', 'BANNER', 'NEVANTA_OWNED', DATE '2028-12-31', 'ACTIVE')
ON CONFLICT (asset_id) DO NOTHING;

INSERT INTO web_publications (
  publication_id, jd_version_id, requisition_id, hub_id, content_id, content_group_id, slug, locale,
  hub_name, location_vi, location_en, title_vi, title_en, summary_vi, summary_en,
  requirements_vi, requirements_en, benefits_vi, benefits_en,
  salary_display_vi, salary_display_en, shift_vi, shift_en,
  allowed_fields, status, valid_from, valid_to, approved_by, published_by, published_at
) VALUES
  ('PUB-01', 'JDV-01-V1', 'REQ-01', 'HUB-DHP', 'WC-01-VI', 'CG-PUB-01',
   'cong-nhan-van-hanh-smt-dong-hai-phong', 'vi',
   'Hub Đông Hải Phòng', 'KCN VSIP Hải Phòng, Thủy Nguyên', 'VSIP Hai Phong Industrial Park, Thuy Nguyen',
   'Tuyển 50 Công nhân Vận hành Dây chuyền SMT (Thu nhập 9.5 – 12.5 Triệu)',
   'Hiring 50 SMT Production Line Operators (9.5M – 12.5M VND)',
   'Làm việc trong môi trường phòng sạch hiện đại, có xe đưa đón, đóng BHXH từ tháng đầu và hỗ trợ nhà ở.',
   'Work in a modern ESD cleanroom with shuttle bus, full social insurance from month 1, and housing allowance.',
   ARRAY['Đủ 18 tuổi, sức khỏe tốt, sẵn sàng làm việc theo ca', 'Không yêu cầu kinh nghiệm, được đào tạo bài bản từ đầu', 'Ưu tiên ứng viên có chứng chỉ an toàn hoặc kinh nghiệm lắp ráp điện tử'],
   ARRAY['Age 18+, good health, willing to work rotating shifts', 'No prior experience required; structured on-the-job training provided', 'Safety certification or electronics assembly background is a plus'],
   ARRAY['Thu nhập ổn định 9.500.000 – 12.500.000 VNĐ/tháng', 'Phụ cấp chuyên cần 600.000 đ + Nhà ở/Đi lại 800.000 đ', 'Xe đưa đón nội thành Hải Phòng, BHXH đầy đủ'],
   ARRAY['Competitive monthly income: 9.5M – 12.5M VND', 'Attendance bonus 600K VND + Housing & Transport 800K VND', 'Company shuttle bus and full statutory insurance'],
   '9.5 – 12.5 Triệu VNĐ', '9.5M – 12.5M VND / mo', '2 ca luân phiên (8h/ca)', '2 rotating shifts (8h/shift)',
   ARRAY['title', 'salaryRange', 'shiftPattern', 'requirements', 'benefits', 'location'],
   'PUBLISHED', DATE '2027-02-12', DATE '2027-12-31', 'usr-pm-01', 'usr-gmd-01', TIMESTAMPTZ '2027-02-12T08:00:00Z'),

  ('PUB-02', 'JDV-02-V2', 'REQ-02', 'HUB-QY', 'WC-02-VI', 'CG-PUB-02',
   'ky-thuat-vien-cnc-qc-quang-yen', 'vi',
   'Hub Quảng Yên', 'KCN Sông Khoai, Quảng Yên, Quảng Ninh', 'Song Khoai Industrial Park, Quang Yen, Quang Ninh',
   'Tuyển 30 Kỹ thuật viên Vận hành Máy CNC & Đo kiểm QC (12.5 – 16 Triệu)',
   'Hiring 30 CNC Machine Operators & QC Inspectors (12.5M – 16M VND)',
   'Cơ hội nâng tay nghề vận hành CNC chuẩn Nhật Bản, ký túc xá miễn phí và phụ cấp ca đêm 35%.',
   'Advance your career on Japanese-standard CNC lines with free dormitory and 35% night-shift allowance.',
   ARRAY['Tốt nghiệp Trung cấp/Cao đẳng Cơ khí hoặc Cơ điện tử', 'Sử dụng thành thạo thước cặp, panme và đọc bản vẽ kỹ thuật', 'Có chứng chỉ An toàn vận hành máy công nghiệp còn hiệu lực'],
   ARRAY['Vocational/College degree in Mechanical or Mechatronics Engineering', 'Proficient with calipers, micrometers, and 2D technical drawings', 'Valid industrial machinery safety certificate'],
   ARRAY['Thu nhập 12.500.000 – 16.000.000 VNĐ/tháng + Thưởng năng suất', 'Ký túc xá tiêu chuẩn miễn phí hoặc hỗ trợ nhà trọ 1.000.000 đ', 'Đào tạo CNC 5 trục và lộ trình lên Tổ trưởng kỹ thuật'],
   ARRAY['Monthly income: 12.5M – 16M VND + productivity bonus', 'Free standard dormitory or 1.0M VND housing stipend', '5-axis CNC training and clear path to Line Leader'],
   '12.5 – 16 Triệu VNĐ', '12.5M – 16M VND / mo', '2 ca luân phiên (phụ cấp đêm 35%)', '2 rotating shifts (35% night bonus)',
   ARRAY['title', 'salaryRange', 'shiftPattern', 'requirements', 'benefits', 'location'],
   'PUBLISHED', DATE '2027-03-06', DATE '2027-12-31', 'usr-pm-01', 'usr-gmd-01', TIMESTAMPTZ '2027-03-06T09:00:00Z')
ON CONFLICT (publication_id) DO UPDATE SET
  content_id = EXCLUDED.content_id,
  content_group_id = EXCLUDED.content_group_id,
  slug = EXCLUDED.slug,
  hub_name = EXCLUDED.hub_name,
  location_vi = EXCLUDED.location_vi,
  location_en = EXCLUDED.location_en,
  requirements_vi = EXCLUDED.requirements_vi,
  requirements_en = EXCLUDED.requirements_en,
  benefits_vi = EXCLUDED.benefits_vi,
  benefits_en = EXCLUDED.benefits_en,
  salary_display_vi = EXCLUDED.salary_display_vi,
  salary_display_en = EXCLUDED.salary_display_en,
  shift_vi = EXCLUDED.shift_vi,
  shift_en = EXCLUDED.shift_en,
  published_by = EXCLUDED.published_by,
  valid_to = EXCLUDED.valid_to;

-- ----------------------------------------------------------------------------
-- 6. Persons, Encrypted PII Vault, Consents, Submissions, Applications, D1
-- ----------------------------------------------------------------------------
INSERT INTO persons (person_id, code, full_name, phone_masked, phone_hash, national_id_masked, national_id_hash, date_of_birth, gender, hub_id, verification_status, source_channel) VALUES
  ('PER-01',     'UV-01',     'Nguyễn Văn An',            '0904***101', 'sha256:9f1a...101', '031098***101', 'sha256:cccd...101', DATE '1998-04-12', 'Nam', 'HUB-DHP', 'VERIFIED', 'WEB_DIRECT'),
  ('PER-02',     'UV-02',     'Trần Thị Bình',            '0915***202', 'sha256:8b2c...202', '022096***202', 'sha256:cccd...202', DATE '1996-08-22', 'Nữ',  'HUB-QY',  'VERIFIED', 'INTERNAL_RECRUITER'),
  ('PER-03',     'UV-03',     'Lê Hoàng Cường',           '0987***303', 'sha256:7c3d...303', '022095***303', 'sha256:cccd...303', DATE '1995-11-05', 'Nam', 'HUB-QY',  'VERIFIED', 'PARTNER_VMS'),
  ('PER-03-DUP', 'UV-03-DUP', 'Lê Hoàng Cường (Trùng)',   '0987***303', 'sha256:7c3d...303', '022095***303', 'sha256:cccd...303', DATE '1995-11-05', 'Nam', 'HUB-QY',  'PENDING_VERIFICATION', 'PARTNER_VMS'),
  ('PER-04',     'UV-04',     'Phạm Minh Dũng',           '0936***404', 'sha256:6d4e...404', '031097***404', 'sha256:cccd...404', DATE '1997-02-18', 'Nam', 'HUB-DHP', 'VERIFIED', 'INTERNAL_RECRUITER'),
  ('PER-05',     'UV-05',     'Vũ Thị Hoa',               '0978***505', 'sha256:5e5f...505', '031099***505', 'sha256:cccd...505', DATE '1999-07-30', 'Nữ',  'HUB-DHP', 'VERIFIED', 'INTERNAL_RECRUITER')
ON CONFLICT (person_id) DO UPDATE SET
  hub_id = EXCLUDED.hub_id,
  source_channel = EXCLUDED.source_channel;

-- Server-side pgcrypto encryption for baseline persons
DO $$
DECLARE
  v_key TEXT;
BEGIN
  SELECT key_value INTO v_key FROM private_secrets.app_keys WHERE key_name = 'person_pii_sym_key' LIMIT 1;
  IF v_key IS NOT NULL THEN
    INSERT INTO person_pii (person_id, phone_encrypted, national_id_enc, address_enc, full_name_enc, dob_enc)
    VALUES
      ('PER-01', encode(extensions.pgp_sym_encrypt('0904111101', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('031098000101', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('Thủy Nguyên, Hải Phòng', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('Nguyễn Văn An', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('1998-04-12', v_key), 'base64')),
      ('PER-02', encode(extensions.pgp_sym_encrypt('0915222202', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('022096000202', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('Quảng Yên, Quảng Ninh', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('Trần Thị Bình', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('1996-08-22', v_key), 'base64')),
      ('PER-03', encode(extensions.pgp_sym_encrypt('0987333303', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('022095000303', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('Uông Bí, Quảng Ninh', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('Lê Hoàng Cường', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('1995-11-05', v_key), 'base64')),
      ('PER-04', encode(extensions.pgp_sym_encrypt('0936444404', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('031097000404', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('Hải An, Hải Phòng', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('Phạm Minh Dũng', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('1997-02-18', v_key), 'base64')),
      ('PER-05', encode(extensions.pgp_sym_encrypt('0978555505', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('031099000505', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('Ngô Quyền, Hải Phòng', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('Vũ Thị Hoa', v_key), 'base64'), encode(extensions.pgp_sym_encrypt('1999-07-30', v_key), 'base64'))
    ON CONFLICT (person_id) DO NOTHING;
  END IF;
END $$;

INSERT INTO consents (consent_id, person_id, consent_type, notice_version, purpose, consent_status, granted_at) VALUES
  ('CNS-001', 'PER-01', 'RECRUITMENT_PROCESSING', 'I18-v1.0', 'RECRUITMENT', 'GRANTED', TIMESTAMPTZ '2027-02-15T08:12:00Z')
ON CONFLICT (consent_id) DO NOTHING;

INSERT INTO application_submissions (
  submission_id, person_id, requisition_id, jd_version_id, source_channel, consent_accepted, consent_version,
  receipt_id, idempotency_key, publication_id, full_name, phone_masked, status, linked_application_id, consent_id, correlation_id, submitted_at
) VALUES (
  'SUB-001', 'PER-01', 'REQ-01', 'JDV-01-V1', 'WEB_DIRECT', TRUE, 'I18-v1.0',
  'NVT-20270215-8841', 'idem-uv01-req01', 'PUB-01', 'Nguyễn Văn An', '0904***101', 'LINKED', 'APP-01', 'CNS-001', 'CORR-001', TIMESTAMPTZ '2027-02-15T08:12:00Z'
) ON CONFLICT (submission_id) DO NOTHING;

INSERT INTO applications (
  application_id, person_id, requisition_id, jd_version_id, customer_id, hub_id, site_id,
  source_channel, partner_id, status, application_status, job_fit_score, interview_date, offer_salary, history, created_at
) VALUES
  ('APP-01', 'PER-01', 'REQ-01', 'JDV-01-V1', 'KH-01', 'HUB-DHP', 'SITE-01', 'WEB_DIRECT', NULL, 'D1_CONFIRMED', 'D1_CONFIRMED', 92, DATE '2027-02-20', 11200000,
   '[{"historyId":"H-01-1","fromStatus":"NEW","toStatus":"RECEIVED","jdVersionId":"JDV-01-V1","changedBy":"usr-rec-01","changedAt":"2027-02-15"},{"historyId":"H-01-2","fromStatus":"RECEIVED","toStatus":"OFFER_ACCEPTED","jdVersionId":"JDV-01-V1","changedBy":"usr-rec-01","changedAt":"2027-02-22"},{"historyId":"H-01-3","fromStatus":"OFFER_ACCEPTED","toStatus":"D1_CONFIRMED","jdVersionId":"JDV-01-V1","changedBy":"usr-hub-dhp","changedAt":"2027-03-01","note":"Xác nhận D1 hợp lệ"}]'::jsonb,
   TIMESTAMPTZ '2027-02-15T08:12:00Z'),

  ('APP-02', 'PER-02', 'REQ-02', 'JDV-02-V2', 'KH-02', 'HUB-QY',  'SITE-02', 'INTERNAL_RECRUITER', NULL, 'INTERVIEWING', 'INTERVIEWING', 84, DATE '2027-03-28', NULL,
   '[{"historyId":"H-02-1","fromStatus":"NEW","toStatus":"SCREENING","jdVersionId":"JDV-02-V1","changedBy":"usr-rec-01","changedAt":"2027-02-24","note":"Sàng lọc theo JD v1 gốc"},{"historyId":"H-02-2","fromStatus":"SCREENING","toStatus":"INTERVIEWING","jdVersionId":"JDV-02-V2","changedBy":"usr-pm-01","changedAt":"2027-03-06","note":"Chuyển đổi JD v1 -> v2, giữ nguyên lịch sử v1"}]'::jsonb,
   TIMESTAMPTZ '2027-02-24T09:00:00Z'),

  ('APP-03', 'PER-03', 'REQ-02', 'JDV-02-V2', 'KH-02', 'HUB-QY',  'SITE-02', 'PARTNER_VMS', 'DT-A', 'D1_CONFIRMED', 'D1_CONFIRMED', 88, DATE '2027-03-10', 14000000,
   '[{"historyId":"H-03-1","fromStatus":"NEW","toStatus":"OFFER_ACCEPTED","jdVersionId":"JDV-02-V2","changedBy":"usr-rec-01","changedAt":"2027-03-14"},{"historyId":"H-03-2","fromStatus":"OFFER_ACCEPTED","toStatus":"D1_CONFIRMED","jdVersionId":"JDV-02-V2","changedBy":"usr-hub-qy","changedAt":"2027-03-20","note":"D1 thực tế 20/03/2027"}]'::jsonb,
   TIMESTAMPTZ '2027-03-07T09:00:00Z'),

  ('APP-04', 'PER-04', 'REQ-01', 'JDV-01-V1', 'KH-01', 'HUB-DHP', 'SITE-01', 'INTERNAL_RECRUITER', NULL, 'D1_CONFIRMED', 'D1_CONFIRMED', 86, DATE '2027-02-21', 10800000,
   '[{"historyId":"H-04-1","fromStatus":"OFFER_ACCEPTED","toStatus":"D1_CONFIRMED","jdVersionId":"JDV-01-V1","changedBy":"usr-hub-dhp","changedAt":"2027-03-01"}]'::jsonb,
   TIMESTAMPTZ '2027-02-16T09:00:00Z'),

  ('APP-05', 'PER-05', 'REQ-01', 'JDV-01-V1', 'KH-01', 'HUB-DHP', 'SITE-01', 'INTERNAL_RECRUITER', NULL, 'D1_CONFIRMED', 'D1_CONFIRMED', 79, DATE '2027-02-22', 10500000,
   '[{"historyId":"H-05-1","fromStatus":"OFFER_ACCEPTED","toStatus":"D1_CONFIRMED","jdVersionId":"JDV-01-V1","changedBy":"usr-hub-dhp","changedAt":"2027-03-01"}]'::jsonb,
   TIMESTAMPTZ '2027-02-17T09:00:00Z')
ON CONFLICT (application_id) DO NOTHING;

INSERT INTO application_jd_migrations (migration_id, application_id, from_jd_version_id, to_jd_version_id, decided_by, reason, migrated_at) VALUES
  ('MIG-01', 'APP-02', 'JDV-02-V1', 'JDV-02-V2', 'usr-pm-01', 'Nâng cấp JD CNC bổ sung đo kiểm QC', TIMESTAMPTZ '2027-03-06T08:00:00Z')
ON CONFLICT (migration_id) DO NOTHING;

INSERT INTO duplicate_candidates (duplicate_id, primary_person_id, suspected_person_id, match_reason, confidence_pct, status) VALUES
  ('DUP-01', 'PER-03', 'PER-03-DUP', 'Trùng số CCCD và số điện thoại giữa lượt giới thiệu của Bắc Bộ HR và Minh Phát', 99, 'OPEN')
ON CONFLICT (duplicate_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 7. Evidences, Workspace Docs, Passports, Rubrics, Job Fit & Quality
-- ----------------------------------------------------------------------------
INSERT INTO workspace_documents (doc_id, object_ref_id, object_type, title, drive_path, classification, sync_status, last_checked_at) VALUES
  ('WSD-01', 'D1P-01', 'D1_PROPOSAL',    'Bảng chấm công ngày đầu — VinaTech Đông Hải Phòng (01/03/2027).pdf', '/NEVANTA/KH-01/D1/2027-03/',    'INTERNAL',   'SYNCED',          TIMESTAMPTZ '2027-03-31T22:00:00Z'),
  ('WSD-02', 'DSP-01', 'SOURCE_DISPUTE', 'Chứng cứ tranh chấp nguồn — Lê Hoàng Cường (Minh Phát vs Bắc Bộ HR).zip', '/NEVANTA/VMS/Disputes/DSP-01/', 'CONFIDENTIAL', 'PERMISSION_LOST', TIMESTAMPTZ '2027-03-30T14:12:00Z')
ON CONFLICT (doc_id) DO NOTHING;

INSERT INTO evidences (evidence_id, person_id, object_ref_id, category, title, allowed_use, verification_status, drive_url, uploaded_by, verified_by, valid_from, valid_to) VALUES
  ('EV-SK-01',   'PER-01', 'PER-01', 'SKILL_CERT',        'Chứng chỉ An toàn Lao động & Phòng sạch ESD',                           'JOB_FIT_ELIGIBLE', 'VERIFIED', 'https://drive.google.com/nevanta/ev-sk-01',  'usr-rec-01',  'usr-rec-01',  DATE '2026-06-01', DATE '2028-06-01'),
  ('EV-SK-EXP',  'PER-01', 'PER-01', 'SKILL_CERT',        'Chứng chỉ Hàn linh kiện (Đã hết hạn 2026)',                            'JOB_FIT_ELIGIBLE', 'EXPIRED',  'https://drive.google.com/nevanta/ev-sk-exp', 'usr-rec-01',  'usr-rec-01',  DATE '2024-01-01', DATE '2026-12-31'),
  ('EV-SUP-01',  'PER-01', 'CASE-01','SUPPORT_COMPLAINT', 'Biên bản hỗ trợ hoàn cảnh gia đình & ứng lương khẩn cấp (SUPPORT_ONLY)',  'SUPPORT_ONLY',     'VERIFIED', 'https://drive.google.com/nevanta/ev-sup-01', 'usr-ons-01',  'usr-ons-01',  DATE '2027-03-10', NULL),
  ('EV-D1-01',   NULL,     'D1P-01', 'D1_TIMESHEET',      'Bảng chấm công ngày đầu đi làm 01/03/2027 có ký xác nhận VinaTech ĐHP',   'UNCLASSIFIED',     'VERIFIED', 'https://drive.google.com/nevanta/ev-d1-01',  'usr-hub-dhp', 'usr-hub-dhp', DATE '2027-03-01', NULL),
  ('EV-DX-01',   'PER-01', 'CP-01-D30','DX_CONFIRMATION', 'Email xác nhận đủ 30 ngày làm việc tại VinaTech ĐHP (Bà Nguyễn Thị Hạnh)','UNCLASSIFIED',     'VERIFIED', 'https://drive.google.com/nevanta/ev-dx-01',  'usr-hub-dhp', 'usr-hub-dhp', DATE '2027-03-30', NULL),
  ('EV-DX-04',   'PER-04', 'CP-04-D30','DX_CONFIRMATION', 'Hợp đồng/Bảng lương xác minh Phạm Minh Dũng làm tại DN ngoài từ 25/03/2027','UNCLASSIFIED',   'VERIFIED', 'https://drive.google.com/nevanta/ev-dx-04',  'usr-ops-huu', 'usr-ops-huu', DATE '2027-03-29', NULL),
  ('EV-DISP-A',  'PER-03', 'REF-01', 'DISPUTE_PROOF',     'Nhật ký Zalo & hồ sơ Lê Hoàng Cường do Minh Phát gửi 09:15 06/03/2027', 'UNCLASSIFIED',     'VERIFIED', 'https://drive.google.com/nevanta/ev-disp-a', 'usr-vms-01',  'usr-vms-01',  DATE '2027-03-06', NULL),
  ('EV-DISP-B',  'PER-03', 'REF-02', 'DISPUTE_PROOF',     'Email giới thiệu Lê Hoàng Cường do Bắc Bộ HR gửi 14:40 06/03/2027',      'UNCLASSIFIED',     'VERIFIED', 'https://drive.google.com/nevanta/ev-disp-b', 'usr-vms-01',  'usr-vms-01',  DATE '2027-03-06', NULL)
ON CONFLICT (evidence_id) DO NOTHING;

INSERT INTO worker_passports (passport_id, person_id, passport_version, years_experience, preferred_shift, skills) VALUES
  ('PP-01', 'PER-01', 2, 2, '2 ca luân phiên', '[{"passportSkillId":"PS-01","skillCode":"ESD-SAFE","skillName":"An toàn Phòng sạch ESD","level":"ADVANCED","evidenceId":"EV-SK-01","status":"VERIFIED","validTo":"2028-06-01"},{"passportSkillId":"PS-02","skillCode":"SOLDER-01","skillName":"Hàn linh kiện vi mạch","level":"INTERMEDIATE","evidenceId":"EV-SK-EXP","status":"EXPIRED","validTo":"2026-12-31"}]'::jsonb),
  ('PP-02', 'PER-02', 1, 3, 'Ca hành chính',   '[{"passportSkillId":"PS-03","skillCode":"CNC-2D","skillName":"Đọc bản vẽ kỹ thuật 2D & Đo panme","level":"INTERMEDIATE","status":"SELF_DECLARED"}]'::jsonb)
ON CONFLICT (passport_id) DO NOTHING;

INSERT INTO passport_skills (passport_skill_id, passport_id, skill_id, skill_code, skill_name, evidence_id, verified_by, proficiency_level, verification_status, expires_at) VALUES
  ('PS-01', 'PP-01', 'SKL-01', 'ESD-SAFE',  'An toàn Phòng sạch ESD',            'EV-SK-01',  'usr-rec-01', 'ADVANCED',     'VERIFIED',      DATE '2028-06-01'),
  ('PS-02', 'PP-01', 'SKL-02', 'SOLDER-01', 'Hàn linh kiện vi mạch',             'EV-SK-EXP', 'usr-rec-01', 'INTERMEDIATE', 'EXPIRED',       DATE '2026-12-31'),
  ('PS-03', 'PP-02', 'SKL-03', 'CNC-2D',    'Đọc bản vẽ kỹ thuật 2D & Đo panme', NULL,        NULL,         'INTERMEDIATE', 'SELF_DECLARED', NULL)
ON CONFLICT (passport_skill_id) DO NOTHING;

INSERT INTO job_rubrics (
  rubric_id, name, version, criteria, job_catalog_code, occupation_group, version_no,
  skill_weight, effort_weight, responsibility_weight, condition_weight,
  skill_score, effort_score, responsibility_score, condition_score, total_score,
  rule_version_id, status, approved_by, effective_from
) VALUES
  ('RUB-SMT-V1', 'Công nhân Vận hành Dây chuyền SMT', 'RUBRIC-v1.0 (A06-1)', '{"mode":"A06-1"}'::jsonb,
   'JOB-SMT-01', 'ELECTRONICS_SMT', 1, 25, 25, 25, 25, 20, 18, 19, 22, 79, 'RV-RUBRIC-V1', 'ACTIVE', 'usr-pm-01', DATE '2027-01-01'),
  ('RUB-CNC-V1', 'Kỹ thuật viên Vận hành Máy CNC & QC', 'RUBRIC-v1.0 (A06-1)', '{"mode":"A06-1"}'::jsonb,
   'JOB-CNC-02', 'MECHANICAL_CNC',  1, 35, 20, 25, 20, 31, 16, 22, 17, 86, 'RV-RUBRIC-V1', 'ACTIVE', 'usr-pm-01', DATE '2027-01-01')
ON CONFLICT (rubric_id) DO NOTHING;

INSERT INTO job_value_scores (job_value_id, job_id, rubric_id, rule_version_id, skill_score, effort_score, responsibility_score, condition_score, total_score) VALUES
  ('JVS-01', 'JOB-SMT-01', 'RUB-SMT-V1', 'RV-RUBRIC-V1', 20, 18, 19, 22, 79),
  ('JVS-02', 'JOB-CNC-02', 'RUB-CNC-V1', 'RV-RUBRIC-V1', 31, 16, 22, 17, 86)
ON CONFLICT (job_value_id) DO NOTHING;

INSERT INTO job_fit_rule_sets (rule_set_id, jd_version_id, rule_version_id, version_no, status, effective_from) VALUES
  ('JFRS-01', 'JDV-01-V1', 'RV-JF-V1', 1, 'ACTIVE', TIMESTAMPTZ '2027-01-01T00:00:00Z'),
  ('JFRS-02', 'JDV-02-V2', 'RV-JF-V1', 1, 'ACTIVE', TIMESTAMPTZ '2027-01-01T00:00:00Z')
ON CONFLICT (rule_set_id) DO NOTHING;

INSERT INTO job_fit_results (
  fit_id, application_id, person_id, jd_version_id, rule_set_id, rule_version_id, passport_id, rubric_id,
  total_score, fit_level, breakdown, explanation, whitelisted_evidence_ids, excluded_evidence_count, evaluated_at
) VALUES (
  'FIT-01', 'APP-01', 'PER-01', 'JDV-01-V1', 'JFRS-01', 'RV-JF-V1', 'PP-01', 'RUB-SMT-V1',
  92, 'FIT',
  '[{"fitItemId":"FI-01","group":"MANDATORY","criterion":"Đủ 18 tuổi & sẵn sàng làm 2 ca phòng sạch","passed":true,"weight":40,"explanation":"Đạt yêu cầu bắt buộc trên Hộ chiếu Lao động."},{"fitItemId":"FI-02","group":"PREFERRED","criterion":"Chứng chỉ An toàn ESD còn hiệu lực","passed":true,"weight":52,"explanation":"Khớp chứng chỉ EV-SK-01 còn hạn tới 01/06/2028."},{"fitItemId":"FI-03","group":"MISSING_EVIDENCE","criterion":"Chứng chỉ Hàn linh kiện còn hạn","passed":false,"weight":8,"explanation":"Chứng chỉ hết hạn 31/12/2026 tự động loại khỏi điểm phù hợp."}]'::jsonb,
  'Loại 2 bằng chứng không thuộc Whitelist HC-04 (EV-SK-EXP hết hạn + EV-SUP-01 SUPPORT_ONLY).',
  ARRAY['EV-SK-01'], 2, TIMESTAMPTZ '2027-02-18T10:00:00Z'
) ON CONFLICT (fit_id) DO NOTHING;

INSERT INTO job_fit_result_items (fit_item_id, fit_id, evidence_id, criterion_type, criterion_code, criterion_label, is_met, missing_evidence, score_delta, explanation) VALUES
  ('FI-01', 'FIT-01', NULL,       'MANDATORY',        'MAND_AGE_SHIFT', 'Đủ 18 tuổi & sẵn sàng làm 2 ca phòng sạch', TRUE,  FALSE, 40, 'Đạt yêu cầu bắt buộc trên Hộ chiếu Lao động.'),
  ('FI-02', 'FIT-01', 'EV-SK-01', 'PREFERRED',        'PREF_ESD',       'Chứng chỉ An toàn ESD còn hiệu lực',        TRUE,  FALSE, 52, 'Khớp chứng chỉ EV-SK-01 còn hạn tới 01/06/2028.'),
  ('FI-03', 'FIT-01', NULL,       'MISSING_EVIDENCE', 'MISS_SOLDER',    'Chứng chỉ Hàn linh kiện còn hạn',           FALSE, TRUE,   0, 'Chứng chỉ hết hạn 31/12/2026 bị loại khỏi Job Fit.')
ON CONFLICT (fit_item_id) DO NOTHING;

INSERT INTO quality_rule_sets (quality_rule_id, job_id, rule_version_id, status, effective_from) VALUES
  ('QRS-01', 'JOB-SMT-01', 'RV-QUAL-V1', 'ACTIVE', TIMESTAMPTZ '2027-01-01T00:00:00Z')
ON CONFLICT (quality_rule_id) DO NOTHING;

INSERT INTO quality_results (quality_result_id, application_id, person_id, quality_rule_id, rule_version_id, document_completeness, sla_compliance, overall_grade, assessed_at) VALUES
  ('QR-01', 'APP-01', 'PER-01', 'QRS-01', 'RV-QUAL-V1', 98, 95, 'A', TIMESTAMPTZ '2027-03-02T10:00:00Z')
ON CONFLICT (quality_result_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 8. D1 Proposals, VMS Partners/Terms/Allocations/Referrals/Disputes
-- ----------------------------------------------------------------------------
INSERT INTO d1_proposals (
  proposal_id, application_id, person_id, customer_id, site_id, hub_id, requisition_id,
  proposed_d1_date, mode, batch_code, evidence_id, on_behalf_of, customer_contact_id,
  intake_channel, recorded_by, recorded_at, proposal_status, checked_by, checked_at
) VALUES
  ('D1P-01', 'APP-01', 'PER-01', 'KH-01', 'SITE-01', 'HUB-DHP', 'REQ-01', DATE '2027-03-01', 'BATCH', 'BATCH-DHP-20270301', 'EV-D1-01', 'Bà Nguyễn Thị Hạnh — VinaTech Đông Hải Phòng', 'CC-01', 'paper_timesheet', 'usr-ons-01', TIMESTAMPTZ '2027-03-01T14:00:00Z', 'APPROVED',      'usr-hub-dhp', TIMESTAMPTZ '2027-03-01T15:00:00Z'),
  ('D1P-04', 'APP-04', 'PER-04', 'KH-01', 'SITE-01', 'HUB-DHP', 'REQ-01', DATE '2027-03-01', 'BATCH', 'BATCH-DHP-20270301', 'EV-D1-01', 'Bà Nguyễn Thị Hạnh — VinaTech Đông Hải Phòng', 'CC-01', 'paper_timesheet', 'usr-ons-01', TIMESTAMPTZ '2027-03-01T14:05:00Z', 'APPROVED',      'usr-hub-dhp', TIMESTAMPTZ '2027-03-01T15:05:00Z'),
  ('D1P-05', 'APP-05', 'PER-05', 'KH-01', 'SITE-01', 'HUB-DHP', 'REQ-01', DATE '2027-03-01', 'BATCH', 'BATCH-DHP-20270301', 'EV-D1-01', 'Bà Nguyễn Thị Hạnh — VinaTech Đông Hải Phòng', 'CC-01', 'email',           'usr-ons-01', TIMESTAMPTZ '2027-03-01T14:10:00Z', 'PENDING_CHECK', NULL,          NULL)
ON CONFLICT (proposal_id) DO NOTHING;

INSERT INTO partners (partner_id, code, name, tier, hub_ids, monthly_capacity, quality_rating, status, d1_fee_amount, term_version) VALUES
  ('DT-A', 'DT-A', 'Đối tác Cung ứng Nhân lực Minh Phát', 'STRATEGIC', ARRAY['HUB-DHP', 'HUB-QY'], 80, 4.8, 'ACTIVE', 500000, 'PT-DTA-2027-v1'),
  ('DT-B', 'DT-B', 'Đối tác Nguồn tuyển Bắc Bộ HR',     'STANDARD',  ARRAY['HUB-QY'],            45, 4.2, 'ACTIVE', 500000, 'PT-DTB-2027-v1')
ON CONFLICT (partner_id) DO NOTHING;

INSERT INTO partner_terms (partner_term_id, partner_id, version_no, fee_rate, payment_terms, effective_from, effective_to, status) VALUES
  ('PT-DTA-2027-v1', 'DT-A', 1, 500000, 'D1_CONFIRMED', TIMESTAMPTZ '2027-01-01T00:00:00Z', TIMESTAMPTZ '2027-12-31T23:59:59Z', 'ACTIVE'),
  ('PT-DTB-2027-v1', 'DT-B', 1, 500000, 'D1_CONFIRMED', TIMESTAMPTZ '2027-01-01T00:00:00Z', TIMESTAMPTZ '2027-12-31T23:59:59Z', 'ACTIVE')
ON CONFLICT (partner_term_id) DO NOTHING;

INSERT INTO partner_capabilities (capability_id, partner_id, evidence_id, industry, occupation_group, capacity, quality_score, status) VALUES
  ('CAP-01', 'DT-A', 'EV-DISP-A', 'Sản xuất & Cơ khí', 'ELECTRONICS_SMT', 80, 4.8, 'ACTIVE'),
  ('CAP-02', 'DT-B', 'EV-DISP-B', 'Cơ khí CNC',        'MECHANICAL_CNC',  45, 4.2, 'ACTIVE')
ON CONFLICT (capability_id) DO NOTHING;

INSERT INTO allocations (allocation_id, requisition_id, partner_id, hub_id, partner_term_id, allocated_by, target_quota, submitted_count, status) VALUES
  ('ALC-01', 'REQ-02', 'DT-A', 'HUB-QY', 'PT-DTA-2027-v1', 'usr-hub-qy', 15, 6, 'OPEN'),
  ('ALC-02', 'REQ-02', 'DT-B', 'HUB-QY', 'PT-DTB-2027-v1', 'usr-hub-qy', 10, 4, 'OPEN')
ON CONFLICT (allocation_id) DO UPDATE SET status = EXCLUDED.status;

INSERT INTO referrals (referral_id, partner_id, allocation_id, person_id, requisition_id, jd_version_id, hub_id, evidence_id, submitted_at, status) VALUES
  ('REF-01', 'DT-A', 'ALC-01', 'PER-03', 'REQ-02', 'JDV-02-V2', 'HUB-QY', 'EV-DISP-A', TIMESTAMPTZ '2027-03-06T09:15:00Z', 'WON'),
  ('REF-02', 'DT-B', 'ALC-02', 'PER-03', 'REQ-02', 'JDV-02-V2', 'HUB-QY', 'EV-DISP-B', TIMESTAMPTZ '2027-03-06T14:40:00Z', 'LOST')
ON CONFLICT (referral_id) DO NOTHING;

INSERT INTO source_attributions (attribution_id, referral_id, person_id, partner_id, attribution_status, effective_at) VALUES
  ('ATTR-01', 'REF-01', 'PER-03', 'DT-A', 'CONFIRMED', TIMESTAMPTZ '2027-03-12T11:20:00Z'),
  ('ATTR-02', 'REF-02', 'PER-03', 'DT-B', 'REJECTED',  TIMESTAMPTZ '2027-03-12T11:20:00Z')
ON CONFLICT (attribution_id) DO NOTHING;

INSERT INTO source_disputes (
  dispute_id, person_id, requisition_id, hub_id, claim_partner_ids, referral_ids, dispute_status,
  sla_due_at, winner_partner_id, assessed_by, opened_by, decision_reason, decided_at, rule_version
) VALUES (
  'DSP-01', 'PER-03', 'REQ-02', 'HUB-QY', ARRAY['DT-A', 'DT-B'], ARRAY['REF-01', 'REF-02'], 'DECIDED',
  TIMESTAMPTZ '2027-03-14T23:59:59Z', 'DT-A', 'usr-ops-huu', 'usr-vms-01',
  'Minh Phát gửi hồ sơ kèm xác nhận ứng viên sớm hơn 5 giờ 25 phút (09:15 so với 14:40 ngày 06/03/2027). Giữ nguyên cả 2 lượt giới thiệu, ghi nhận duy nhất 1 khoản phí 500.000đ cho Minh Phát.',
  TIMESTAMPTZ '2027-03-12T11:20:00Z', 'VMS-ATTR-v1.0'
) ON CONFLICT (dispute_id) DO NOTHING;

INSERT INTO dispute_claims (claim_id, dispute_id, attribution_id, referral_id, partner_id, evidence_id, claim_status) VALUES
  ('CLM-01', 'DSP-01', 'ATTR-01', 'REF-01', 'DT-A', 'EV-DISP-A', 'ACCEPTED'),
  ('CLM-02', 'DSP-01', 'ATTR-02', 'REF-02', 'DT-B', 'EV-DISP-B', 'REJECTED')
ON CONFLICT (claim_id) DO NOTHING;

INSERT INTO attribution_decisions (decision_id, dispute_id, winning_attribution_id, winner_partner_id, rule_version_id, decided_by, decision, reason, evidence_id, decided_at) VALUES
  ('DECD-01', 'DSP-01', 'ATTR-01', 'DT-A', 'RV-VMS-ATTR-V1', 'usr-ops-huu', 'ASSIGNED_PARTNER', 'Minh Phát gửi sớm hơn 5h25p kèm bằng chứng Zalo hợp lệ.', 'EV-DISP-A', TIMESTAMPTZ '2027-03-12T11:20:00Z')
ON CONFLICT (decision_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 9. Cohorts, Cohort Members, Placements, Checkpoints, Observations & Support
-- ----------------------------------------------------------------------------
INSERT INTO cohorts (cohort_id, hub_id, customer_id, requisition_id, rule_version_id, period_month, cohort_name, member_count, status) VALUES
  ('COH-DHP-202703', 'HUB-DHP', 'KH-01', 'REQ-01', 'RV-K03-V1', '2027-03', 'Nhóm D1 03/2027 — Hub Đông HP (VinaTech)', 3, 'ACTIVE'),
  ('COH-QY-202703',  'HUB-QY',  'KH-02', 'REQ-02', 'RV-K03-V1', '2027-03', 'Nhóm D1 03/2027 — Hub Quảng Yên (Amata)',  1, 'ACTIVE')
ON CONFLICT (cohort_id) DO NOTHING;

INSERT INTO cohort_members (cohort_member_id, cohort_id, person_id, origin_placement_id, origin_d1_date) VALUES
  ('CM-01', 'COH-DHP-202703', 'PER-01', 'PLC-01', DATE '2027-03-01'),
  ('CM-03', 'COH-QY-202703',  'PER-03', 'PLC-03', DATE '2027-03-20'),
  ('CM-04', 'COH-DHP-202703', 'PER-04', 'PLC-04', DATE '2027-03-01'),
  ('CM-05', 'COH-DHP-202703', 'PER-05', 'PLC-05', DATE '2027-03-01')
ON CONFLICT (cohort_member_id) DO NOTHING;

INSERT INTO placements (
  placement_id, cohort_id, cohort_member_id, d1_proposal_id, application_id, person_id, customer_id, site_id, hub_id, requisition_id,
  d1_date, status, left_date, external_employer_confirmed, external_start_date, idempotency_key
) VALUES
  ('PLC-01', 'COH-DHP-202703', 'CM-01', 'D1P-01', 'APP-01', 'PER-01', 'KH-01', 'SITE-01', 'HUB-DHP', 'REQ-01', DATE '2027-03-01', 'ACTIVE',              NULL,              FALSE, NULL,              'idem-plc-01'),
  ('PLC-03', 'COH-QY-202703',  'CM-03', NULL,     'APP-03', 'PER-03', 'KH-02', 'SITE-02', 'HUB-QY',  'REQ-02', DATE '2027-03-20', 'ACTIVE',              NULL,              FALSE, NULL,              'idem-plc-03'),
  ('PLC-04', 'COH-DHP-202703', 'CM-04', 'D1P-04', 'APP-04', 'PER-04', 'KH-01', 'SITE-01', 'HUB-DHP', 'REQ-01', DATE '2027-03-01', 'LEFT_AFTER_WARRANTY', DATE '2027-03-20', TRUE,  DATE '2027-03-25', 'idem-plc-04'),
  ('PLC-05', 'COH-DHP-202703', 'CM-05', 'D1P-05', 'APP-05', 'PER-05', 'KH-01', 'SITE-01', 'HUB-DHP', 'REQ-01', DATE '2027-03-01', 'LEFT_AFTER_WARRANTY', DATE '2027-03-22', FALSE, NULL,              'idem-plc-05')
ON CONFLICT (placement_id) DO NOTHING;

INSERT INTO checkpoints (
  checkpoint_id, placement_id, person_id, customer_id, hub_id, cohort_id, cohort_member_id,
  milestone, age_day, due_date, checkpoint_status, reconciliation_mode, k03a_status, k03b_status, conclusion_note, concluded_by
) VALUES
  ('CP-01-D30', 'PLC-01', 'PER-01', 'KH-01', 'HUB-DHP', 'COH-DHP-202703', 'CM-01', 'D30', 30, DATE '2027-03-30', 'CONCLUDED',  'AUTO_CONFIRMED',  'ACHIEVED',     'ACHIEVED',             'Hai phía xác nhận khớp hoàn toàn — Hệ thống tự động chốt kết quả.', 'SYSTEM_AUTO'),
  ('CP-04-D30', 'PLC-04', 'PER-04', 'KH-01', 'HUB-DHP', 'COH-DHP-202703', 'CM-04', 'D30', 30, DATE '2027-03-30', 'CONCLUDED',  'PM_APPROVED',     'NOT_ACHIEVED', 'ACHIEVED',             'Đạt duy trì việc làm ngoài (có chứng cứ), không còn làm tại khách hàng ban đầu.', 'usr-ops-huu'),
  ('CP-05-D30', 'PLC-05', 'PER-05', 'KH-01', 'HUB-DHP', 'COH-DHP-202703', 'CM-05', 'D30', 30, DATE '2027-03-30', 'OBSERVED',   'EXCEPTION_QUEUE', 'NOT_ACHIEVED', 'PENDING_VERIFICATION', 'Người lao động tự khai chưa có chứng cứ — Chờ Đầu mối VH/Trưởng dự án xem xét.', NULL),
  ('CP-03-D30', 'PLC-03', 'PER-03', 'KH-02', 'HUB-QY',  'COH-QY-202703',  'CM-03', 'D30', 30, DATE '2027-04-18', 'NOT_MATURE', 'PENDING',         'NOT_MATURE',   'NOT_MATURE',           'Chưa đủ 30 ngày làm việc tại thời điểm chốt 31/03/2027.', NULL)
ON CONFLICT (checkpoint_id) DO NOTHING;

INSERT INTO checkpoint_observations (
  observation_id, checkpoint_id, person_id, side, observed_status, intake_channel, recorded_by, on_behalf_of, note,
  working_at_original_customer, working_anywhere, has_verified_evidence, evidence_id, employment_effective_date, is_self_reported_unverified, recorded_at
) VALUES
  ('OBS-01-C', 'CP-01-D30', 'PER-01', 'EMPLOYER', 'WORKING',  'email', 'usr-hub-dhp', 'Bà Nguyễn Thị Hạnh', 'Nguyễn Văn An đi làm đều 26 công tại Xưởng SMT.',     TRUE,  TRUE,  TRUE,  'EV-DX-01', DATE '2027-03-01', FALSE, TIMESTAMPTZ '2027-03-30T10:00:00Z'),
  ('OBS-01-W', 'CP-01-D30', 'PER-01', 'WORKER',   'WORKING',  'zalo',  'usr-hub-dhp', 'Nguyễn Văn An',      'Xác nhận vẫn đang làm chính thức tại VinaTech.',        TRUE,  TRUE,  TRUE,  'EV-DX-01', DATE '2027-03-01', FALSE, TIMESTAMPTZ '2027-03-30T11:15:00Z'),
  ('OBS-04-C', 'CP-04-D30', 'PER-04', 'EMPLOYER', 'RESIGNED', 'email', 'usr-hub-dhp', 'Bà Nguyễn Thị Hạnh', 'Nghỉ việc ngày 20/03/2027 (sau bảo hành 15 ngày).',     FALSE, FALSE, TRUE,  NULL,       DATE '2027-03-20', FALSE, TIMESTAMPTZ '2027-03-30T10:10:00Z'),
  ('OBS-04-W', 'CP-04-D30', 'PER-04', 'WORKER',   'WORKING',  'zalo',  'usr-ops-huu', 'Phạm Minh Dũng',     'Nhận việc tại DN cơ khí khác 25/03/2027, có HĐ xác minh.', FALSE, TRUE, TRUE,  'EV-DX-04', DATE '2027-03-25', FALSE, TIMESTAMPTZ '2027-03-30T14:00:00Z'),
  ('OBS-05-C', 'CP-05-D30', 'PER-05', 'EMPLOYER', 'RESIGNED', 'email', 'usr-hub-dhp', 'Bà Nguyễn Thị Hạnh', 'Nghỉ việc tại VinaTech ĐHP ngày 22/03/2027.',           FALSE, FALSE, TRUE,  NULL,       DATE '2027-03-22', FALSE, TIMESTAMPTZ '2027-03-30T10:20:00Z'),
  ('OBS-05-W', 'CP-05-D30', 'PER-05', 'WORKER',   'WORKING',  'phone', 'usr-hub-dhp', 'Vũ Thị Hoa',         'Tự khai đã có việc mới nhưng chưa gửi chứng từ (I17).', FALSE, TRUE,  FALSE, NULL,       DATE '2027-03-26', TRUE,  TIMESTAMPTZ '2027-03-30T16:00:00Z')
ON CONFLICT (observation_id) DO NOTHING;

INSERT INTO checkpoint_conclusions (conclusion_id, checkpoint_id, rule_version_id, entered_by, conclusion_version, metric_code, conclusion_code, conclusion_status, conclusion_reason) VALUES
  ('CONC-01-A', 'CP-01-D30', 'RV-K03-V1', 'usr-hub-dhp', 1, 'K03A', 'ACHIEVED',             'AUTO_CONFIRMED',   'Hai phía xác nhận khớp hoàn toàn.'),
  ('CONC-01-B', 'CP-01-D30', 'RV-K03-V1', 'usr-hub-dhp', 1, 'K03B', 'ACHIEVED',             'AUTO_CONFIRMED',   'Hai phía xác nhận khớp hoàn toàn.'),
  ('CONC-04-A', 'CP-04-D30', 'RV-K03-V1', 'usr-hub-dhp', 1, 'K03A', 'NOT_ACHIEVED',         'APPROVED',         'Đã nghỉ tại KH-01 sau bảo hành.'),
  ('CONC-04-B', 'CP-04-D30', 'RV-K03-V1', 'usr-hub-dhp', 1, 'K03B', 'ACHIEVED',             'APPROVED',         'Có HĐLĐ xác minh tại DN ngoài trước D30.'),
  ('CONC-05-A', 'CP-05-D30', 'RV-K03-V1', 'usr-hub-dhp', 1, 'K03A', 'NOT_ACHIEVED',         'PENDING_APPROVAL', 'Đã nghỉ tại KH-01.'),
  ('CONC-05-B', 'CP-05-D30', 'RV-K03-V1', 'usr-hub-dhp', 1, 'K03B', 'PENDING_VERIFICATION', 'PENDING_APPROVAL', 'Tự khai chưa đủ bằng chứng (I17).')
ON CONFLICT (conclusion_id) DO NOTHING;

INSERT INTO support_cases (
  case_id, code, person_id, placement_id, hub_id, category, priority, severity, status, assigned_to,
  summary, evidence_id, service_cost_vnd, service_purchase_amount, service_purchase_status, recorded_by, on_behalf_of, intake_channel
) VALUES (
  'CASE-01', 'HT-DHP-2027-001', 'PER-01', 'PLC-01', 'HUB-DHP', 'WELFARE_SUPPORT', 'HIGH', 'HIGH', 'IN_PROGRESS', 'usr-ons-01',
  'Hỗ trợ tiền xe và nhà trọ khẩn cấp tuần đầu cho Nguyễn Văn An (Chứng từ SUPPORT_ONLY tách biệt khỏi Job Fit).',
  'EV-SUP-01', 1500000, 1500000, 'PENDING_ACT03', 'usr-ons-01', 'Nguyễn Văn An', 'onsite_direct'
) ON CONFLICT (case_id) DO NOTHING;

INSERT INTO case_events (case_event_id, case_id, actor_id, event_type, new_status, event_note) VALUES
  ('CEV-01', 'CASE-01', 'usr-ons-01', 'OPEN', 'IN_PROGRESS', 'Tiếp nhận vụ việc hỗ trợ phúc lợi tuần đầu cho Nguyễn Văn An.')
ON CONFLICT (case_event_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 10. Commercial: Policies, Appendices, Fee Rules, Charges, Costs & Snapshots
-- ----------------------------------------------------------------------------
INSERT INTO contract_policies (policy_id, customer_id, service_line, policy_type, start_fee_vnd, bonus_d30_vnd, warranty_days, effective_from, effective_to, approved_by, status) VALUES
  ('POL-01', 'KH-01', 'Tuyển dụng Sản xuất (Nhận việc + Thưởng 30 ngày)', 'STANDARD_RPO', 2000000, 1000000, 15, DATE '2027-01-01', DATE '2027-12-31', 'usr-pm-01', 'ACTIVE'),
  ('POL-02', 'KH-02', 'Tuyển dụng Kỹ thuật CNC (Phí nhận việc)',           'STANDARD_RPO', 2000000,       0, 15, DATE '2027-01-01', DATE '2027-12-31', 'usr-pm-01', 'ACTIVE')
ON CONFLICT (policy_id) DO NOTHING;

INSERT INTO contract_appendices (appendix_id, customer_id, policy_version_id, code, service_line, fee_model, start_fee, bonus_d30_fee, warranty_days, effective_from, effective_to, status, approved_by) VALUES
  ('APX-01', 'KH-01', 'POL-01', 'PLHD-KH01-2027-01', 'Tuyển dụng Sản xuất (Nhận việc + Thưởng 30 ngày)', 'ADDITIVE', 2000000, 1000000, 15, DATE '2027-01-01', DATE '2027-12-31', 'ACTIVE', 'usr-pm-01'),
  ('APX-02', 'KH-02', 'POL-02', 'PLHD-KH02-2027-01', 'Tuyển dụng Kỹ thuật CNC (Phí nhận việc)',           'REPLACE',  2000000,       0, 15, DATE '2027-01-01', DATE '2027-12-31', 'ACTIVE', 'usr-pm-01')
ON CONFLICT (appendix_id) DO NOTHING;

INSERT INTO fee_rules (fee_rule_id, appendix_id, rule_version_id, fee_type, trigger_milestone, eligible_metric, fee_value, stacking_mode, warranty_days, status, effective_from, effective_to) VALUES
  ('FR-KH01-START', 'APX-01', 'RV-FEE-V1', 'START_FEE',      'START', 'START', 2000000, 'ADDITIVE', 15, 'ACTIVE', TIMESTAMPTZ '2027-01-01T00:00:00Z', TIMESTAMPTZ '2027-12-31T23:59:59Z'),
  ('FR-KH01-D30',   'APX-01', 'RV-FEE-V1', 'BONUS_D30_K03A', 'D30',   'K03A',  1000000, 'ADDITIVE', 15, 'ACTIVE', TIMESTAMPTZ '2027-01-01T00:00:00Z', TIMESTAMPTZ '2027-12-31T23:59:59Z'),
  ('FR-KH02-START', 'APX-02', 'RV-FEE-V1', 'START_FEE',      'START', 'START', 2000000, 'REPLACE',  15, 'ACTIVE', TIMESTAMPTZ '2027-01-01T00:00:00Z', TIMESTAMPTZ '2027-12-31T23:59:59Z')
ON CONFLICT (fee_rule_id) DO NOTHING;

INSERT INTO charges (
  charge_id, direction, object_type, object_ref_id, fee_type, milestone, entitlement_key,
  counterparty_id, counterparty_name, hub_id, person_id, placement_id, customer_id, partner_id,
  fee_rule_id, partner_term_id, amount, charge_status, created_by, created_at
) VALUES
  ('CHG-01', 'RECEIVABLE_CUSTOMER', 'PLACEMENT', 'PLC-01',        'START_FEE',          'D1',  'PLACEMENT:PLC-01:START_FEE:D1',            'KH-01', 'VinaTech Đông Hải Phòng', 'HUB-DHP', 'PER-01', 'PLC-01', 'KH-01', NULL,   'FR-KH01-START', NULL,             2000000, 'INVOICED',        'usr-bd-01',  TIMESTAMPTZ '2027-03-02T09:00:00Z'),
  ('CHG-02', 'RECEIVABLE_CUSTOMER', 'PLACEMENT', 'PLC-01',        'BONUS_D30_K03A',     'D30', 'PLACEMENT:PLC-01:BONUS_D30_K03A:D30',      'KH-01', 'VinaTech Đông Hải Phòng', 'HUB-DHP', 'PER-01', 'PLC-01', 'KH-01', NULL,   'FR-KH01-D30',   NULL,             1000000, 'APPROVED',        'usr-bd-01',  TIMESTAMPTZ '2027-03-31T09:00:00Z'),
  ('CHG-03', 'RECEIVABLE_CUSTOMER', 'PLACEMENT', 'PLC-04',        'START_FEE',          'D1',  'PLACEMENT:PLC-04:START_FEE:D1',            'KH-01', 'VinaTech Đông Hải Phòng', 'HUB-DHP', 'PER-04', 'PLC-04', 'KH-01', NULL,   'FR-KH01-START', NULL,             2000000, 'INVOICED',        'usr-bd-01',  TIMESTAMPTZ '2027-03-02T09:05:00Z'),
  ('CHG-04', 'RECEIVABLE_CUSTOMER', 'PLACEMENT', 'PLC-05',        'START_FEE',          'D1',  'PLACEMENT:PLC-05:START_FEE:D1',            'KH-01', 'VinaTech Đông Hải Phòng', 'HUB-DHP', 'PER-05', 'PLC-05', 'KH-01', NULL,   'FR-KH01-START', NULL,             2000000, 'INVOICED',        'usr-bd-01',  TIMESTAMPTZ '2027-03-02T09:10:00Z'),
  ('CHG-05', 'PAYABLE_PARTNER',     'REFERRAL',  'PER-03-REQ-02', 'PARTNER_SOURCE_FEE', 'D1',  'REFERRAL:PER-03-REQ-02:PARTNER_SOURCE_FEE:D1','DT-A','Minh Phát',               'HUB-QY',  'PER-03', 'PLC-03', NULL,    'DT-A', NULL,            'PT-DTA-2027-v1',  500000, 'PAYMENT_ORDERED', 'usr-vms-01', TIMESTAMPTZ '2027-03-21T09:00:00Z')
ON CONFLICT (charge_id) DO NOTHING;

INSERT INTO cost_allocation_rules (cost_rule_id, rule_version_id, effective_from, status) VALUES
  ('CAR-DEFAULT-V1', 'RV-COST-V1', TIMESTAMPTZ '2027-01-01T00:00:00Z', 'ACTIVE')
ON CONFLICT (cost_rule_id) DO NOTHING;

-- Skip an existing fixture before the financial period trigger checks the write.
INSERT INTO cost_records (cost_id, hub_id, customer_id, category, amount, description, incurred_date, approved_by, voucher_code, borne_by, evidence_id, period_code)
SELECT 'COST-01', 'HUB-DHP', 'KH-01', 'ONSITE_OPS', 1200000, 'Chi phí xe đưa đón & tiếp đón đợt nhận việc ngày 01/03/2027', DATE '2027-03-02', 'usr-ops-huu', 'PBC-ACT03-2027-01', 'NEVANTA', 'EV-D1-01', 'Q1/2027'
WHERE NOT EXISTS (SELECT 1 FROM cost_records WHERE cost_id = 'COST-01')
ON CONFLICT (cost_id) DO NOTHING;

INSERT INTO kpi_targets (target_id, hub_id, customer_id, kpi_code, target_value, period_code, status, created_by, approved_by) VALUES
  ('KPI-2027-Q1-DHP', 'HUB-DHP', 'KH-01', 'K03A_D30', 82, 'Q1/2027', 'APPROVED', 'usr-spd-01', 'usr-pm-01'),
  ('KPI-2027-Q1-QY',  'HUB-QY',  'KH-02', 'K03A_D30', 80, 'Q1/2027', 'APPROVED', 'usr-spd-01', 'usr-pm-01'),
  ('KPI-2027-Q2-DHP', 'HUB-DHP', 'KH-01', 'K03A_D30', 85, 'Q2/2027', 'DRAFT',    'usr-spd-01', NULL)
ON CONFLICT (target_id) DO NOTHING;

-- Period Snapshots (insert DRAFT -> snapshot_lines -> LOCKED safely)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM period_snapshots WHERE snapshot_id = 'SNAP-KPI-2027Q1') THEN
    INSERT INTO period_snapshots (snapshot_id, snapshot_type, period_code, as_of_date, status, requested_by, rule_version_id, checksum)
    VALUES ('SNAP-KPI-2027Q1', 'QUARTERLY_KPI', 'Q1/2027', DATE '2027-03-31', 'DRAFT', 'usr-ops-huu', 'RV-K03-V1', 'sha256:4c8e2a91b7f0...q1kpi');

    INSERT INTO snapshot_lines (line_id, snapshot_id, dimension, metric_code, value_label, numeric_value, source_object_type, source_ids, numerator, denominator, achieved_count, not_achieved_count, unverified_count, not_mature_count) VALUES
      ('SL-01', 'SNAP-KPI-2027Q1', 'VinaTech Đông Hải Phòng / Hub Đông HP (Đủ 30 ngày)', 'K03A_D30', '1 / 3 (33.3%) — Nguyễn Văn An đạt', 33.3, 'CHECKPOINT', ARRAY['CP-01-D30', 'CP-04-D30', 'CP-05-D30'], 1, 3, 1, 2, 0, 0),
      ('SL-02', 'SNAP-KPI-2027Q1', 'VinaTech Đông Hải Phòng / Hub Đông HP (Đủ 30 ngày)', 'K03B_D30', '2 / 3 (66.7%) + 1 chờ xác minh (Vũ Thị Hoa)', 66.7, 'CHECKPOINT', ARRAY['CP-01-D30', 'CP-04-D30', 'CP-05-D30'], 2, 3, 2, 0, 1, 0),
      ('SL-03', 'SNAP-KPI-2027Q1', 'Amata Quảng Yên / Hub Quảng Yên', 'NOT_MATURE_D30', '1 trường hợp chưa đủ 30 ngày (Lê Hoàng Cường, đi làm từ 20/03)', 1, 'CHECKPOINT', ARRAY['CP-03-D30'], 1, 0, 0, 0, 0, 1);

    UPDATE period_snapshots SET status = 'LOCKED', locked_by = 'usr-pm-01', locked_at = TIMESTAMPTZ '2027-03-31T23:55:00Z' WHERE snapshot_id = 'SNAP-KPI-2027Q1';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM period_snapshots WHERE snapshot_id = 'SNAP-BIL-2027Q1') THEN
    INSERT INTO period_snapshots (snapshot_id, snapshot_type, period_code, as_of_date, status, requested_by, rule_version_id, checksum)
    VALUES ('SNAP-BIL-2027Q1', 'CUSTOMER_BILLING', 'Q1/2027', DATE '2027-03-31', 'DRAFT', 'usr-fin-01', 'RV-FEE-V1', 'sha256:7d1f9b04e2c1...q1bil');

    INSERT INTO snapshot_lines (line_id, snapshot_id, dimension, metric_code, value_label, numeric_value, source_object_type, source_ids) VALUES
      ('SL-04', 'SNAP-BIL-2027Q1', 'VinaTech Đông Hải Phòng — Phải thu Khách hàng', 'RECEIVABLE_KH01', '7.000.000 VNĐ (Nguyễn Văn An: 3 triệu, Phạm Minh Dũng: 2 triệu, Vũ Thị Hoa: 2 triệu)', 7000000, 'CHARGE', ARRAY['CHG-01', 'CHG-02', 'CHG-03', 'CHG-04']),
      ('SL-05', 'SNAP-BIL-2027Q1', 'Minh Phát — Phải trả Đối tác nguồn', 'PAYABLE_DTA', '500.000 VNĐ (Duy nhất 1 khoản cho Lê Hoàng Cường)', 500000, 'CHARGE', ARRAY['CHG-05']);

    UPDATE period_snapshots SET status = 'LOCKED', locked_by = 'usr-pm-01', locked_at = TIMESTAMPTZ '2027-03-31T23:58:00Z' WHERE snapshot_id = 'SNAP-BIL-2027Q1';
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 11. Audit Logs (Genesis Hash Chain), Data Requests, Exports & Exceptions
-- ----------------------------------------------------------------------------
INSERT INTO audit_logs (log_id, seq, actor_type, actor_user_id, actor_role, event_type, object_type, object_id, result, summary, prev_hash, record_hash, created_at) VALUES
  ('AUD-001', 1, 'HUMAN', 'usr-ops-huu', 'ACT-03', 'JD_CONFIRMED_DIRECT',       'JD_VERSION',      'JDV-01-V1',       'ALLOW', 'Nguyễn Công Hữu xác nhận trực tiếp mô tả công việc v1 cho vị trí Công nhân Vận hành Dây chuyền SMT.', 'GENESIS_00000000',   'h1:a91f4c82d0e1', TIMESTAMPTZ '2027-02-11T09:30:00Z'),
  ('AUD-002', 2, 'HUMAN', 'usr-hub-dhp', 'ACT-02', 'D1_MAKER_CHECKER_APPROVED', 'D1_PROPOSAL',     'D1P-01',          'ALLOW', 'Lê Thị Hương duyệt xác nhận ngày đi làm đầu tiên cho Nguyễn Văn An (Đỗ Văn Nam nhập hộ, Lê Thị Hương duyệt độc lập).', 'h1:a91f4c82d0e1', 'h2:b73e8d19f4c2', TIMESTAMPTZ '2027-03-01T15:00:00Z'),
  ('AUD-003', 3, 'HUMAN', 'usr-ops-huu', 'ACT-03', 'VMS_DISPUTE_DECIDED',       'SOURCE_DISPUTE',  'DSP-01',          'ALLOW', 'Chốt Minh Phát thắng tranh chấp nguồn của Lê Hoàng Cường; hệ thống tự động chặn tính phí trùng cho Bắc Bộ HR.', 'h2:b73e8d19f4c2', 'h3:c49a0e66a1d8', TIMESTAMPTZ '2027-03-12T11:20:00Z'),
  ('AUD-004', 4, 'HUMAN', 'usr-pm-01',   'ACT-12', 'PERIOD_SNAPSHOT_LOCKED',    'PERIOD_SNAPSHOT', 'SNAP-KPI-2027Q1', 'ALLOW', 'Chốt và khóa báo cáo hiệu quả Q1/2027 (K03A: 1/3, K03B: 2/3 và 1 trường hợp chờ xác minh).', 'h3:c49a0e66a1d8', 'h4:d82c5b10e9f0', TIMESTAMPTZ '2027-03-31T23:55:00Z')
ON CONFLICT (log_id) DO NOTHING;

INSERT INTO data_requests (request_id, person_id, request_type, status, intake_channel, recorded_by, on_behalf_of, due_at) VALUES
  ('DR-01', 'PER-05', 'ACCESS', 'IN_PROGRESS', 'zalo', 'usr-rec-01', 'Vũ Thị Hoa', TIMESTAMPTZ '2027-04-05T17:00:00Z')
ON CONFLICT (request_id) DO NOTHING;

INSERT INTO data_export_requests (export_id, requested_by, requested_role, dataset, contains_pii, purpose, hub_scope, status, approved_by, created_at) VALUES
  ('EXP-01', 'usr-fin-01', 'ACT-10', 'Bảng đối soát Công nợ VinaTech ĐHP Q1/2027 (Đã ẩn PII)', FALSE, 'Xuất hóa đơn GTGT kỳ Q1/2027',      ARRAY['ALL'],     'APPROVED',      'usr-pm-01', TIMESTAMPTZ '2027-03-31T10:00:00Z'),
  ('EXP-02', 'usr-bd-01',  'ACT-01', 'Danh sách SĐT ứng viên Hub Đông HP (Có PII)',           TRUE,  'Khảo sát sự hài lòng khách hàng', ARRAY['HUB-DHP'], 'PENDING_ACT12', NULL,        TIMESTAMPTZ '2027-04-01T09:00:00Z')
ON CONFLICT (export_id) DO NOTHING;

INSERT INTO exception_queue (exception_id, source, entity_type, object_id, hub_id, severity, error_code, message, owner_id, due_at, status, created_at) VALUES
  ('EXC-01', 'K03_RECONCILIATION', 'CHECKPOINT',         'CP-05-D30', 'HUB-DHP', 'HIGH',   'K03B_UNVERIFIED_I17',   'Vũ Thị Hoa tự khai đã có việc làm ở mốc 30 ngày nhưng chưa có chứng cứ xác minh — chờ bổ sung.', 'usr-ops-huu', TIMESTAMPTZ '2027-04-05T17:00:00Z', 'OPEN', TIMESTAMPTZ '2027-03-30T16:05:00Z'),
  ('EXC-02', 'WORKSPACE_SYNC',     'WORKSPACE_DOCUMENT', 'WSD-02',    'HUB-QY',  'MEDIUM', 'INT02_PERMISSION_LOST', 'Tệp chứng cứ tranh chấp nguồn của Lê Hoàng Cường bị mất quyền chia sẻ trên Google Workspace.',    'usr-it-01',   TIMESTAMPTZ '2027-04-02T17:00:00Z', 'OPEN', TIMESTAMPTZ '2027-03-30T14:15:00Z')
ON CONFLICT (exception_id) DO NOTHING;
