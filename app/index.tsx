import { Redirect } from 'expo-router';

import { useProfile } from '../src/features/profile/hooks';
import { useWelcomeSeen } from '../src/features/settings/hooks';

/**
 * First screen. New people see the welcome once, then land in the app and set
 * up their plan from Today when they are ready (health check and consent still
 * come before any health data is stored or a workout starts).
 */
export default function Index() {
  const { data: profile, isPending } = useProfile();
  const welcome = useWelcomeSeen();
  if (isPending || welcome.isPending) return null;
  if (profile?.onboarded_at || welcome.seen) return <Redirect href="/today" />;
  return <Redirect href="/welcome" />;
}
