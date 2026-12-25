import { describe, expect, it, vi } from 'vitest';
import { createSessionRequestGuard } from '../../src/store/useNevantaStore';

interface SimulatedStoreState {
  userId: string | null;
  roleId: string | null;
  rows: Array<{ id: string }>;
  lastRpcResult: string | null;
}

function createHarness() {
  const guard = createSessionRequestGuard();
  const state: SimulatedStoreState = {
    userId: 'user-A',
    roleId: 'ACT-01',
    rows: [{ id: 'seed-A' }],
    lastRpcResult: null,
  };
  guard.setUserId('user-A');

  const clearInternalState = () => {
    state.rows = [];
    state.lastRpcResult = null;
  };

  const startRefreshAll = (pendingData: Promise<Array<{ id: string }>>) => {
    const token = guard.beginRefresh();
    return pendingData.then((rows) => {
      if (token.isStale()) return { applied: false, aborted: token.signal.aborted };
      state.rows = rows;
      guard.settleRefresh(token);
      return { applied: true, aborted: false };
    });
  };

  const startCallRpc = (pendingResult: Promise<string>) => {
    const callToken = guard.captureCall();
    return pendingResult.then((result) => {
      if (callToken.isStale()) return { ok: false, errorCode: 'SESSION_CHANGED' };
      state.lastRpcResult = result;
      return { ok: true, data: result };
    });
  };

  const signOut = () => {
    guard.invalidate();
    guard.setUserId(null);
    state.userId = null;
    state.roleId = null;
    clearInternalState();
  };

  const switchUser = (nextUserId: string, nextRoleId: string) => {
    if (nextUserId !== guard.getUserId()) {
      guard.invalidate();
      guard.setUserId(nextUserId);
      state.userId = nextUserId;
      state.roleId = nextRoleId;
      clearInternalState();
    }
  };

  const switchRole = (nextRoleId: string) => {
    guard.invalidate();
    state.roleId = nextRoleId;
    clearInternalState();
  };

  return { guard, state, startRefreshAll, startCallRpc, signOut, switchUser, switchRole };
}

describe('ĐỢT 1 — 1.3 Đổi phiên khi đang tải (SEC-03)', () => {
  it('1. Đăng xuất khi refreshAll và callRpc đang chạy: hủy signal, xóa dữ liệu cũ, bỏ qua phản hồi muộn', async () => {
    const h = createHarness();
    let resolveRefresh!: (rows: Array<{ id: string }>) => void;
    let resolveRpc!: (res: string) => void;

    const refreshTokenPromise = new Promise<Array<{ id: string }>>((r) => (resolveRefresh = r));
    const rpcPromise = new Promise<string>((r) => (resolveRpc = r));

    const refreshDone = h.startRefreshAll(refreshTokenPromise);
    const rpcDone = h.startCallRpc(rpcPromise);

    // User logs out while both requests are still in flight
    h.signOut();
    expect(h.state.userId).toBeNull();
    expect(h.state.rows).toEqual([]);
    expect(h.state.lastRpcResult).toBeNull();

    // Late responses from the logged-out session arrive
    resolveRefresh([{ id: 'stale-secret-A' }]);
    resolveRpc('stale-rpc-ok-A');

    const [refreshRes, rpcRes] = await Promise.all([refreshDone, rpcDone]);

    expect(refreshRes.applied).toBe(false);
    expect(refreshRes.aborted).toBe(true);
    expect(rpcRes).toEqual({ ok: false, errorCode: 'SESSION_CHANGED' });
    expect(h.state.rows).toEqual([]);
    expect(h.state.lastRpcResult).toBeNull();
  });

  it('2. Đổi người dùng (user-A -> user-B) khi đang tải: phản hồi user-A không ghi đè dữ liệu user-B', async () => {
    const h = createHarness();
    let resolveUserA!: (rows: Array<{ id: string }>) => void;
    let resolveRpcA!: (res: string) => void;

    const refreshA = h.startRefreshAll(
      new Promise<Array<{ id: string }>>((r) => (resolveUserA = r))
    );
    const rpcA = h.startCallRpc(new Promise<string>((r) => (resolveRpcA = r)));

    // Switch to user-B before user-A resolves
    h.switchUser('user-B', 'ACT-04');
    expect(h.state.rows).toEqual([]);

    const refreshB = h.startRefreshAll(Promise.resolve([{ id: 'row-B' }]));
    await refreshB;
    expect(h.state.rows).toEqual([{ id: 'row-B' }]);

    // Now user-A's late responses arrive
    resolveUserA([{ id: 'row-A-LEAK' }]);
    resolveRpcA('rpc-A-LEAK');
    const [resA, resRpcA] = await Promise.all([refreshA, rpcA]);

    expect(resA.applied).toBe(false);
    expect(resA.aborted).toBe(true);
    expect(resRpcA).toEqual({ ok: false, errorCode: 'SESSION_CHANGED' });
    expect(h.state.rows).toEqual([{ id: 'row-B' }]);
    expect(h.state.lastRpcResult).toBeNull();
  });

  it('3. Đổi vai trò (ACT-01 -> ACT-06) khi đang tải: hủy request cũ, không rò dữ liệu vai trò trước', async () => {
    const h = createHarness();
    let resolveOldRole!: (rows: Array<{ id: string }>) => void;
    const onAbortSpy = vi.fn();

    const token = h.guard.beginRefresh();
    token.signal.addEventListener('abort', onAbortSpy);
    const pendingOld = new Promise<Array<{ id: string }>>((r) => (resolveOldRole = r)).then(
      (rows) => {
        if (token.isStale()) return false;
        h.state.rows = rows;
        return true;
      }
    );

    // Switch role mid-flight
    h.switchRole('ACT-06');
    expect(onAbortSpy).toHaveBeenCalledTimes(1);
    expect(h.state.rows).toEqual([]);

    // Old role payload arrives late
    resolveOldRole([{ id: 'act01-only-data' }]);
    const applied = await pendingOld;

    expect(applied).toBe(false);
    expect(h.state.rows).toEqual([]);
  });
});
