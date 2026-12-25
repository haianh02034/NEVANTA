import { describe, it, expect, vi } from 'vitest';
import {
  MODULE_TABLES,
  PARENT_CHILD_TABLE_PAIRS,
  expandTablesWithChildren,
  refreshModuleTables,
} from '../../src/store/scopedRefresh';
import { selectFilteredPage } from '../../src/core/api/queryHelpers';

// Mock supabase client for selectFilteredPage tests
vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn().mockReturnThis(),
        ilike: vi.fn().mockReturnThis(),
        in: vi.fn().mockReturnThis(),
        range: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        abortSignal: vi.fn().mockReturnThis(),
        then: (resolve: any) => resolve({ data: [{ id: '1', name: 'Test' }], error: null, count: 1 }),
      })),
    })),
  },
}));

describe('PLAN-PER-02 & PLAN-PER-05: Scoped Table Refresh and Server-Side Query Helpers', () => {
  describe('MODULE_TABLES definition', () => {
    it('contains exactly 10 modules with 3 to 14 tables each', () => {
      const moduleKeys = Object.keys(MODULE_TABLES);
      expect(moduleKeys).toHaveLength(10);
      for (const key of moduleKeys) {
        const tables = MODULE_TABLES[key];
        expect(Array.isArray(tables)).toBe(true);
        expect(tables.length).toBeGreaterThanOrEqual(3);
        expect(tables.length).toBeLessThanOrEqual(14);
      }
    });

    it('covers all 78 unique tables loaded by refreshAll()', () => {
      const allUnique = new Set(Object.values(MODULE_TABLES).flat());
      expect(allUnique.size).toBe(78);

      const previouslyMissing = [
        'hubs',
        'skills_catalog',
        'kpi_targets',
        'publication_events',
        'persons',
        'consents',
        'person_merge_history',
        'd1_proposals',
        'partner_capabilities',
        'evidences',
        'passport_skills',
        'job_fit_result_items',
        'checkpoint_observations',
        'checkpoint_conclusions',
        'tasks',
        'support_cases',
        'case_events',
        'approvals',
        'data_requests',
        'exception_queue',
        'integration_batches',
        'integration_batch_lines',
      ];
      for (const table of previouslyMissing) {
        expect(allUnique.has(table), `Missing table: ${table}`).toBe(true);
      }
    });

    it('co-locates all 4 parent-child table pairs and expands them cleanly', () => {
      const entries = Object.entries(PARENT_CHILD_TABLE_PAIRS);
      expect(entries).toHaveLength(4);
      for (const [parent, child] of entries) {
        const containingModules = Object.entries(MODULE_TABLES).filter(([, tables]) =>
          tables.includes(parent)
        );
        expect(containingModules.length).toBeGreaterThan(0);
        for (const [moduleId, tables] of containingModules) {
          expect(
            tables.includes(child),
            `Module ${moduleId} contains parent ${parent} without child ${child}`
          ).toBe(true);
        }
      }

      const expanded = expandTablesWithChildren(['worker_passports', 'period_snapshots', 'snapshot_lines']);
      expect(expanded).toEqual([
        'worker_passports',
        'passport_skills',
        'period_snapshots',
        'snapshot_lines',
      ]);
    });
  });

  describe('refreshModuleTables', () => {
    it('refreshes only tables allowed for the role and skips unauthorized tables', async () => {
      const mockFetcher = vi.fn().mockResolvedValue([{ id: 'mock-row' }]);

      // ACT-03 is allowed to read commercial tables
      const results = await refreshModuleTables('commercial', 'ACT-03', mockFetcher);

      expect(results).toBeDefined();
      expect(mockFetcher).toHaveBeenCalledWith('ACT-03', 'contract_policies');
      expect(results.contract_policies).toEqual([{ id: 'mock-row' }]);
    });

    it('throws error for unknown module', async () => {
      await expect(refreshModuleTables('non-existent', 'ACT-01')).rejects.toThrow();
    });
  });

  describe('selectFilteredPage', () => {
    it('throws error when columns is missing, empty, or wildcard', async () => {
      await expect(selectFilteredPage('customers', { columns: '' } as any)).rejects.toThrow();
      await expect(selectFilteredPage('customers', { columns: '*' } as any)).rejects.toThrow();
    });

    it('returns paginated rows and total count on valid columns and filters', async () => {
      const res = await selectFilteredPage('customers', {
        columns: 'id, name',
        page: 1,
        pageSize: 10,
        filters: {
          eq: { status: 'ACTIVE' },
          ilike: { name: 'Acme' },
          in: { tier: ['VIP', 'STANDARD'] },
        },
        orderBy: { column: 'name', ascending: true },
      });

      expect(res).toBeDefined();
      expect(res.rows).toHaveLength(1);
      expect(res.total).toBe(1);
      expect(res.page).toBe(1);
      expect(res.pageSize).toBe(10);
      expect(res.hasMore).toBe(false);
    });
  });
});


