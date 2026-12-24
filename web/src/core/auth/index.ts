export {
  formatSupabaseError,
  fetchActorContext,
  signInWithPassword,
  signOut,
  findRoleProfile,
  switchUatRole,
  roleProfileFromContext,
  type AuthActionResult,
} from '../../lib/auth';
export { supabase, isUatSwitcherEnabled, getUatPassword } from '../../lib/supabase';
