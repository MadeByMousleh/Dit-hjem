import { useHouseholdSession } from './useHouseholdSession';
import { heatingEnabled, hiddenWidgets } from '../utils/featureFlags';

// Flags for the signed-in user. Outside a session (previews, logged out) every hidden feature stays hidden.
export function useFeatureFlags() {
  let user: Parameters<typeof heatingEnabled>[0] = null;
  try { user = useHouseholdSession().session?.user; } catch { /* No session provider. */ }
  return { heating: heatingEnabled(user), hiddenWidgets: hiddenWidgets(user) };
}
