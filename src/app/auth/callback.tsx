import { Redirect, useLocalSearchParams } from 'expo-router';

import { AppErrorScreen } from '@/components/app-error-screen';

export default function AuthCallback() {
  const { error, error_code } = useLocalSearchParams<{ error?: string; error_code?: string }>();
  if (error_code === 'otp_expired') return <AppErrorScreen kind="recovery" />;
  if (error || error_code) return <AppErrorScreen kind={error === 'oauth_error' || error === 'server_error' ? 'googleSignIn' : 'accountVerification'} />;
  return <Redirect href="/(auth)/login" />;
}
