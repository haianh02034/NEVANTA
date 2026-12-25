import { createContext, useContext } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { ActorContext, ActorRoleId, RoleProfile } from '../types/domain/auth';
import type { ActionResult } from './nevantaStoreTypes';

/**
 * Lightweight authentication, role, and Hub-scope context separated from
 * NevantaStoreContext (PLAN-PER-03 / GAP-04) so components needing only
 * session/RBAC info do not re-render when unrelated domain tables update.
 */
export interface AuthSessionValue {
  session: Session | null;
  authLoading: boolean;
  actorContext: ActorContext | null;
  isAuthenticated: boolean;
  currentRole: RoleProfile;
  isHubVisible: (hubId: string) => boolean;
  signIn: (email: string, password: string) => Promise<ActionResult<ActorContext | null>>;
  signOut: () => Promise<void>;
  setRole: (profileIdOrRoleId: ActorRoleId | string) => Promise<ActionResult>;
}

export const AuthSessionContext = createContext<AuthSessionValue | null>(null);

export function useAuthSession(): AuthSessionValue {
  const ctx = useContext(AuthSessionContext);
  if (!ctx) {
    throw new Error('useAuthSession must be used inside NevantaStoreProvider');
  }
  return ctx;
}

export function useAuthSessionOptional(): AuthSessionValue | null {
  return useContext(AuthSessionContext);
}
