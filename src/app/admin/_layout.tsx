import { Stack, usePathname } from 'expo-router';
import { Platform } from 'react-native';

import { canAccessAdminPanel } from '@/lib/access-control';
import { AppErrorScreen } from '@/components/app-error-screen';
import { useAuth } from '@/providers/auth-context';

export default function AdminLayout() {
  const { isAuthenticated, role } = useAuth();
  const adminAccess = isAuthenticated && canAccessAdminPanel(role);
  const [, , screen] = usePathname().split('/');
  if (!isAuthenticated) return <AppErrorScreen kind="signIn" />;
  const requiresSuperadmin = screen === 'audit' || screen === 'revenue';
  if (!adminAccess || (requiresSuperadmin && role !== 'superadmin')) return <AppErrorScreen kind="access" />;
  return (
    <Stack screenOptions={{ headerShown: false, keyboardHandlingEnabled: Platform.OS !== 'web' }}>
      <Stack.Protected guard={adminAccess}>
        <Stack.Screen name="index" />
        <Stack.Screen name="users" />
        <Stack.Screen name="properties" />
        <Stack.Screen name="ownership" />
        <Stack.Screen name="owner-requests" />
        <Stack.Screen name="bank-transfers" />
        <Stack.Screen name="rental-payments" />
        <Stack.Screen name="payouts" />
        <Stack.Screen name="contracts" />
      </Stack.Protected>
      <Stack.Protected guard={adminAccess && role === 'superadmin'}>
        <Stack.Screen name="revenue" />
        <Stack.Screen name="audit" />
      </Stack.Protected>
    </Stack>
  );
}
