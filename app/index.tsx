import { Redirect } from 'expo-router';

import { useProfile } from '../src/features/profile/hooks';

/** First screen: onboarding until the profile is complete, then Today. */
export default function Index() {
  const { data: profile, isPending } = useProfile();
  if (isPending) return null;
  return <Redirect href={profile?.onboarded_at ? '/today' : '/onboarding'} />;
}
