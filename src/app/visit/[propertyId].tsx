import { Redirect, useLocalSearchParams } from 'expo-router';

import { AppErrorScreen } from '@/components/app-error-screen';

/** Conserva enlaces antiguos y lleva todas las visitas al chat de la vivienda. */
export default function VisitRequestRedirect() {
  const { propertyId } = useLocalSearchParams<{ propertyId: string }>();
  if (!propertyId) return <AppErrorScreen kind="visit" />;

  return <Redirect href={{ pathname: '/chat/[conversationId]', params: { conversationId: `property-${propertyId}`, intent: 'visit' } }} />;
}
