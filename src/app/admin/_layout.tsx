import { Stack } from 'expo-router';
import { Platform } from 'react-native';

import { canAccessAdminPanel } from '@/lib/access-control';
import { useAuth } from '@/providers/auth-context';

export default function AdminLayout() {
  const { isAuthenticated, role } = useAuth();
  const adminAccess = isAuthenticated && canAccessAdminPanel(role);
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
      </Stack.Protected>
    </Stack>
  );
}
