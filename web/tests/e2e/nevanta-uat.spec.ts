import { test, expect, type Page } from '@playwright/test';
import { adminClient, FixtureTracker, UAT_PASSWORD, uniqueId } from '../integration/setup';

const tracker = new FixtureTracker();

async function switchRoleInAppShell(page: Page, roleCode: string): Promise<void> {
  // Click the topbar profile/role menu button (contains chevron/name in header)
  const header = page.locator('header');
  await header.locator('button').last().click();
  const roleOption = page.locator('header').getByRole('button', { name: new RegExp(roleCode) }).first();
  await expect(roleOption).toBeVisible();
  await roleOption.click();
  // Wait for sync indicator or menu to close
  await expect(roleOption).toBeHidden({ timeout: 20_000 });
}

test.describe('NEVANTA L3 End-to-End UAT Browser Suite (Playwright)', () => {
  test.afterAll(async () => {
    await tracker.cleanup();
  });

  test('1. Public /careers portal: VI-EN toggle, I18 consent check, EICAR rejection & valid submission receipt_id (no login)', async ({
    page,
  }) => {
    await page.goto('/careers');
    await expect(page.getByRole('heading', { name: 'Cơ hội việc làm tại NEVANTA' })).toBeVisible();
    await expect(page.getByText('PUB-01')).toBeVisible();
    await expect(page.getByText('PUB-02')).toBeVisible();

    // Toggle VI -> EN -> VI
    await page.getByRole('button', { name: /Switch to English/i }).click();
    await expect(page.getByRole('heading', { name: 'Career Opportunities at NEVANTA' })).toBeVisible();
    await page.getByRole('button', { name: /Chuyển Tiếng Việt/i }).click();
    await expect(page.getByRole('heading', { name: 'Cơ hội việc làm tại NEVANTA' })).toBeVisible();

    // Fill form without checking I18 consent -> rejected
    const applicantName = `TEST-E2E-UNGVIEN-${Date.now().toString().slice(-4)}`;
    const idemKey = `TEST-E2E-IDEM-${Date.now()}`;
    await page.getByPlaceholder('Nguyễn Văn A').fill(applicantName);
    await page.getByPlaceholder('0912345678').fill('0909777888');
    await page.locator('input[placeholder^="idem-"]').fill(idemKey);

    await page.getByRole('button', { name: /Gửi hồ sơ ứng tuyển/i }).click();
    await expect(page.getByText(/I18|đồng ý/i).first()).toBeVisible();

    // Upload EICAR test file -> rejected client-side
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'eicar-cv.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'),
    });
    await expect(page.getByText(/EICAR/i).first()).toBeVisible();

    // Replace with clean valid CV file + check I18 consent -> submit -> receipt_id issued
    await fileInput.setInputFiles({
      name: 'valid-cv.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('Clean candidate resume content for NEVANTA UAT'),
    });
    await page.locator('form input[type="checkbox"]').check();
    await page.getByRole('button', { name: /Gửi hồ sơ ứng tuyển/i }).click();

    await expect(page.getByText('Receipt ID:')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('text=/^NVT-\\d{8}-[A-Z0-9]+$/')).toBeVisible();

    // G2-C2 TC-U13-01: Receipt Correlation ID rendered on /careers equals application_submissions.correlation_id in DB
    const receiptIdText = (await page.locator('text=/^NVT-\\d{8}-[A-Z0-9]+$/').textContent())?.trim() ?? '';
    const uiCorrId =
      (
        await page
          .locator('div:has(> span:text-is("Correlation ID:")) > span')
          .nth(1)
          .textContent()
      )?.trim() ?? '';
    expect(uiCorrId).toMatch(/^CORR-/);

    const { data: subRow } = await adminClient
      .from('application_submissions')
      .select('correlation_id')
      .eq('receipt_id', receiptIdText)
      .single();
    expect(subRow?.correlation_id).toBeTruthy();
    expect(uiCorrId).toBe(subRow?.correlation_id);
  });

  test('2. Internal LoginGate, CRM persistence across reload, Role Switcher across ATS/VMS/Support/PeriodLock (ACT-13)/Integrations', async ({
    page,
  }) => {
    await page.goto('/ops');

    // Sign in with real credentials as ACT-01 (bd@nevanta.vn)
    await expect(page.getByRole('heading', { name: 'NEVANTA L3 Workbench' })).toBeVisible();
    await page.locator('#login-email').fill('bd@nevanta.vn');
    await page.locator('#login-password').fill(UAT_PASSWORD);
    await page.getByRole('button', { name: /Đăng nhập hệ thống/i }).click();

    await expect(page.locator('header')).toBeVisible({ timeout: 20_000 });

    // CRM Customers: Create TEST-E2E customer -> reload -> verify persisted from Supabase Cloud
    await page.goto('/crm/customers');
    await expect(page.getByRole('heading', { name: 'Khách hàng & Đơn tuyển' })).toBeVisible();

    const custCode = `TEST-E2E-KH-${Date.now().toString().slice(-5)}`;
    const custName = `Công ty ${custCode}`;
    tracker.track('customers', custCode);

    await page.getByRole('button', { name: 'Thêm khách hàng' }).click();
    await page.getByPlaceholder('KH-03 (để trống tự sinh)').fill(custCode);
    await page.getByPlaceholder('Công ty TNHH Điện tử ABC Việt Nam').fill(custName);
    await page.getByRole('button', { name: 'Lưu khách hàng' }).click();
    await expect(page.getByText(custName).first()).toBeVisible({ timeout: 20_000 });

    await page.reload();
    await expect(page.getByText(custName).first()).toBeVisible({ timeout: 20_000 });

    // JD Management check
    await page.goto('/crm/jds');
    await expect(page.getByText('Công nhân Vận hành Dây chuyền SMT').first()).toBeVisible();

    // Switch to ACT-04 (Recruiter) -> verify /ats/intake has the TEST-E2E submission from /careers
    await switchRoleInAppShell(page, 'ACT-04');
    await page.goto('/ats/intake');
    await expect(page.getByText(/TEST-E2E-UNGVIEN/).first()).toBeVisible({ timeout: 20_000 });

    // G2-C2 TC-U02-03: Seed NO_SHOW application + appointment, reschedule via PipelinePage UI -> count=2 + INTERVIEWING
    const nsPid = uniqueId('TEST-E2E-NSP');
    const nsAppId = uniqueId('TEST-E2E-NSA');
    const nsAptId = uniqueId('TEST-E2E-NSAPT');
    tracker.track('persons', nsPid);

    await adminClient.from('persons').insert({
      person_id: nsPid,
      code: nsPid,
      full_name: 'TEST-E2E NoShow Worker',
      phone_masked: '0909***111',
      phone_hash: `hash-${nsPid}`,
      national_id_masked: '0310***111',
      national_id_hash: `nid-${nsPid}`,
      date_of_birth: '1997-01-01',
      gender: 'Nam',
      hub_id: 'HUB-DHP',
      verification_status: 'VERIFIED',
    });
    await adminClient.from('applications').insert({
      application_id: nsAppId,
      person_id: nsPid,
      requisition_id: 'REQ-01',
      jd_version_id: 'JDV-01-V1',
      customer_id: 'KH-01',
      hub_id: 'HUB-DHP',
      site_id: 'SITE-01',
      source_channel: 'INTERNAL_RECRUITER',
      status: 'NO_SHOW',
      application_status: 'NO_SHOW',
    });
    await adminClient.from('interview_appointments').insert({
      appointment_id: nsAptId,
      application_id: nsAppId,
      jd_version_id: 'JDV-01-V1',
      appointment_no: 1,
      scheduled_at: '2027-04-01T09:00:00Z',
      location: 'VSIP Hai Phong',
      appointment_status: 'COMPLETED',
      attendance_status: 'NO_SHOW',
      created_by: 'usr-rec-01',
    });

    await page.goto('/ats/pipeline');
    await page.getByPlaceholder('Tìm tên ứng viên, mã ứng viên hoặc mã hồ sơ...').fill(nsAppId);
    await expect(page.getByText('TEST-E2E NoShow Worker').first()).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Hẹn lại phỏng vấn' }).click();
    await expect(page.getByRole('heading', { name: 'Đặt lịch phỏng vấn ứng viên' })).toBeVisible();
    await page.getByRole('button', { name: 'Xác nhận chuyển bước' }).click();

    await expect(page.getByText(`Đã chuyển hồ sơ ${nsAppId} sang INTERVIEWING.`).first()).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByRole('heading', { name: 'Đặt lịch phỏng vấn ứng viên' })).toBeHidden({
      timeout: 15_000,
    });

    const { data: nsAppts } = await adminClient
      .from('interview_appointments')
      .select('appointment_id, rescheduled_from_id')
      .eq('application_id', nsAppId)
      .order('appointment_no', { ascending: true });
    expect(nsAppts?.length).toBe(2);
    expect(nsAppts?.[1].rescheduled_from_id).toBe(nsAptId);

    const { data: nsAppAfter } = await adminClient
      .from('applications')
      .select('application_status')
      .eq('application_id', nsAppId)
      .single();
    expect(nsAppAfter?.application_status).toBe('INTERVIEWING');

    // Verify ACT-04 is isolated from SUPPORT_ONLY cases (HC-04)
    await page.goto('/employment/support');
    await expect(page.getByText(/CASE-01/)).toHaveCount(0);

    // Switch to ACT-03 (Ops Lead) -> CASE-01 is visible
    await switchRoleInAppShell(page, 'ACT-03');
    await expect(page.getByText(/HT-DHP-2027-001|CASE-01/).first()).toBeVisible({ timeout: 20_000 });

    // Switch to ACT-05 (Onsite) -> check /ats/d1 & /employment/k03 (+ G2-C2 UC-17 default submit)
    await switchRoleInAppShell(page, 'ACT-05');
    await page.goto('/ats/d1');
    await expect(page.getByText(/Nguyễn Văn An|EV-D1-01/).first()).toBeVisible({ timeout: 20_000 });

    const k03Pid = uniqueId('TEST-E2E-K03P');
    const k03AppId = uniqueId('TEST-E2E-K03A');
    const k03PlcId = uniqueId('TEST-E2E-K03PL');
    const k03CpId = uniqueId('TEST-E2E-K03CP');
    tracker.track('persons', k03Pid);

    await adminClient.from('persons').insert({
      person_id: k03Pid,
      code: k03Pid,
      full_name: 'TEST-E2E K03 Worker',
      phone_masked: '0909***222',
      phone_hash: `hash-${k03Pid}`,
      national_id_masked: '0310***222',
      national_id_hash: `nid-${k03Pid}`,
      date_of_birth: '1997-02-02',
      gender: 'Nam',
      hub_id: 'HUB-DHP',
      verification_status: 'VERIFIED',
    });
    await adminClient.from('applications').insert({
      application_id: k03AppId,
      person_id: k03Pid,
      requisition_id: 'REQ-01',
      jd_version_id: 'JDV-01-V1',
      customer_id: 'KH-01',
      hub_id: 'HUB-DHP',
      site_id: 'SITE-01',
      source_channel: 'INTERNAL_RECRUITER',
      status: 'D1_CONFIRMED',
      application_status: 'D1_CONFIRMED',
    });
    await adminClient.from('placements').insert({
      placement_id: k03PlcId,
      cohort_id: 'COH-DHP-202703',
      application_id: k03AppId,
      person_id: k03Pid,
      customer_id: 'KH-01',
      site_id: 'SITE-01',
      hub_id: 'HUB-DHP',
      requisition_id: 'REQ-01',
      d1_date: '2027-03-01',
      status: 'ACTIVE',
    });
    await adminClient.from('checkpoints').insert({
      checkpoint_id: k03CpId,
      placement_id: k03PlcId,
      person_id: k03Pid,
      customer_id: 'KH-01',
      hub_id: 'HUB-DHP',
      cohort_id: 'COH-DHP-202703',
      milestone: 'D30',
      age_day: 30,
      due_date: '2027-03-30',
      checkpoint_status: 'DUE',
      reconciliation_mode: 'PENDING',
      k03a_status: 'NOT_MATURE',
      k03b_status: 'NOT_MATURE',
    });

    await page.goto('/employment/k03');
    await page.getByPlaceholder('Tìm theo tên người lao động, mã ứng viên, mã mốc...').fill(k03CpId);
    await expect(page.getByText(`Đối chiếu — TEST-E2E K03 Worker`).first()).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Lưu xác nhận & Đối chiếu' }).click();
    await expect(page.getByText(/Đã ghi nhận quan sát CUSTOMER/i).first()).toBeVisible({ timeout: 20_000 });

    const { data: k03ObsRows } = await adminClient
      .from('checkpoint_observations')
      .select('observation_id')
      .eq('checkpoint_id', k03CpId);
    expect(k03ObsRows?.length).toBe(1);

    // Switch to ACT-06 (VMS) -> check /vms/disputes
    await switchRoleInAppShell(page, 'ACT-06');
    await page.goto('/vms/disputes');
    await expect(page.getByText(/DSP-01|Minh Phát/).first()).toBeVisible({ timeout: 20_000 });

    // Switch to ACT-13 (Independent Auditor Read-only) -> check /commercial/period-lock & 5-step traceback
    await switchRoleInAppShell(page, 'ACT-13');
    await page.goto('/commercial/period-lock');
    await expect(page.getByText(/Chế độ chỉ xem/i).first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('SNAP-KPI-2027Q1').first()).toBeVisible();
    await expect(page.getByText('Chuỗi đối soát & truy vết 5 bước (UC-29)')).toBeVisible();
    await expect(page.getByText('Lập bản điều chỉnh mới').first()).toBeVisible();

    // Check CUSTOMER_BILLING tab on PeriodLockPage
    await page.getByRole('button', { name: /Đối soát Khách hàng/i }).click();
    await expect(page.getByText('SNAP-BIL-2027Q1').first()).toBeVisible();

    // Switch to ACT-14 (IT Admin) -> check /admin/integrations & /admin/pii (G2-C2 live retention_policies)
    await switchRoleInAppShell(page, 'ACT-14');
    await page.goto('/admin/integrations');
    await expect(page.getByText('WSD-01').first()).toBeVisible({ timeout: 30_000 });

    await page.locator('a[href="/admin/pii"]').click();
    await expect(page.getByText('Chính sách lưu trữ hồ sơ (retention_policies)').first()).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText('RET-01').first()).toBeVisible();
    await expect(page.getByText('RET-02').first()).toBeVisible();
    await expect(page.getByText('RET-03').first()).toBeVisible();
    await expect(page.getByText('CS-01')).toHaveCount(0);
  });
});
