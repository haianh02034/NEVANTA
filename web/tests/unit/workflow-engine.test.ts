import { describe, it, expect } from 'vitest';
import { evaluateWorkflowEvent, WorkflowEvent } from '../../src/lib/workflowEngine';

describe('WorkflowEngine', () => {
  const baseTime = '2026-03-01T00:00:00.000Z';

  it('evaluates NEW_APPLICATION correctly', () => {
    const event: WorkflowEvent = {
      eventType: 'NEW_APPLICATION',
      entityId: 'APP-101',
      hubCode: 'HUB-HN',
      occurredAt: baseTime,
      label: 'John Doe',
    };
    const tasks = evaluateWorkflowEvent(event);
    expect(tasks).toHaveLength(1);
    expect(tasks[0].idempotencyKey).toBe('NEW_APPLICATION:APP-101');
    expect(tasks[0].route).toBe('/ats/intake');
    expect(tasks[0].priority).toBe('HIGH');
    expect(tasks[0].targetRole).toBe('ACT-04');
    expect(tasks[0].dueDate).toBe('2026-03-01T04:00:00.000Z');
    expect(tasks[0].hubCode).toBe('HUB-HN');
  });

  it('evaluates D1_VERIFIED correctly (generates 2 tasks)', () => {
    const event: WorkflowEvent = {
      eventType: 'D1_VERIFIED',
      entityId: 'ENTITY-202',
      occurredAt: baseTime,
    };
    const tasks = evaluateWorkflowEvent(event);
    expect(tasks).toHaveLength(2);
    expect(tasks[0].idempotencyKey).toBe('D1_VERIFIED:ENTITY-202:dx');
    expect(tasks[0].route).toBe('/employment/cohorts-dx');
    expect(tasks[0].priority).toBe('MEDIUM');
    expect(tasks[0].targetRole).toBe('ACT-06');
    expect(tasks[0].dueDate).toBe('2026-03-02T00:00:00.000Z');

    expect(tasks[1].idempotencyKey).toBe('D1_VERIFIED:ENTITY-202:charge');
    expect(tasks[1].route).toBe('/commercial/charges');
    expect(tasks[1].priority).toBe('LOW');
    expect(tasks[1].targetRole).toBe('ACT-08');
    expect(tasks[1].dueDate).toBe('2026-03-03T00:00:00.000Z');
  });

  it('evaluates DX_DUE correctly', () => {
    const event: WorkflowEvent = {
      eventType: 'DX_DUE',
      entityId: 'DX-303',
      occurredAt: baseTime,
    };
    const tasks = evaluateWorkflowEvent(event);
    expect(tasks).toHaveLength(1);
    expect(tasks[0].idempotencyKey).toBe('DX_DUE:DX-303');
    expect(tasks[0].route).toBe('/employment/k03');
    expect(tasks[0].priority).toBe('HIGH');
    expect(tasks[0].targetRole).toBe('ACT-06');
    expect(tasks[0].dueDate).toBe('2026-03-02T00:00:00.000Z');
  });

  it('evaluates DISPUTE_OPENED correctly', () => {
    const event: WorkflowEvent = {
      eventType: 'DISPUTE_OPENED',
      entityId: 'DISP-404',
      occurredAt: baseTime,
    };
    const tasks = evaluateWorkflowEvent(event);
    expect(tasks).toHaveLength(1);
    expect(tasks[0].idempotencyKey).toBe('DISPUTE_OPENED:DISP-404');
    expect(tasks[0].route).toBe('/vms/disputes');
    expect(tasks[0].priority).toBe('HIGH');
    expect(tasks[0].targetRole).toBe('ACT-07');
    expect(tasks[0].dueDate).toBe('2026-03-01T12:00:00.000Z');
  });

  it('evaluates SLA_OVERDUE correctly', () => {
    const event: WorkflowEvent = {
      eventType: 'SLA_OVERDUE',
      entityId: 'SLA-505',
      occurredAt: baseTime,
    };
    const tasks = evaluateWorkflowEvent(event);
    expect(tasks).toHaveLength(1);
    expect(tasks[0].idempotencyKey).toBe('SLA_OVERDUE:SLA-505');
    expect(tasks[0].route).toBe('/');
    expect(tasks[0].priority).toBe('HIGH');
    expect(tasks[0].targetRole).toBe('ACT-02');
    expect(tasks[0].dueDate).toBe('2026-03-01T02:00:00.000Z');
  });
});
