import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { OperationCard, OperationFilters, OperationListState, OperationPagination, OperationText, operationsCopy } from '@/components/admin/operation-list';
import { FormField } from '@/components/form-field';
import { RouteScreen } from '@/components/route-screen';
import { uiDensity } from '@/constants/theme';
import { CardColumns, WideLimit } from '@/components/ui/adaptive-layout';
import { PremiumButton } from '@/components/ui/premium';
import { fetchAuditEvents, operationsPageSize } from '@/features/admin/admin-operations.api';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { formatDate, formatTime } from '@/utils/formatters';

const labels = defineCopy({
  es: { INSERT: 'Creación', UPDATE: 'Actualización', DELETE: 'Eliminación', source: 'Origen del evento (tabla)', apply: 'Filtrar por origen', system: 'Sistema', week: 'Últimos 7 días', month: 'Últimos 30 días', anyDate: 'Cualquier fecha' },
  fr: { INSERT: 'Création', UPDATE: 'Modification', DELETE: 'Suppression', source: 'Source de l’événement (table)', apply: 'Filtrer par source', system: 'Système', week: '7 derniers jours', month: '30 derniers jours', anyDate: 'Toutes les dates' },
  en: { INSERT: 'Created', UPDATE: 'Updated', DELETE: 'Deleted', source: 'Event source (table)', apply: 'Filter by source', system: 'System', week: 'Last 7 days', month: 'Last 30 days', anyDate: 'Any date' },
});

export default function AuditScreen() {
  const { role, user } = useAuth();
  return role === 'superadmin' && user ? <AuditContent key={user.id} userId={user.id} /> : null;
}

function AuditContent({ userId }: { userId: string }) {
  const copy = useCopy(labels);
  const common = useCopy(operationsCopy);
  const { locale } = useI18n();
  const [page, setPage] = useState(0);
  const [operation, setOperation] = useState('');
  const [source, setSource] = useState('');
  const [sourceInput, setSourceInput] = useState('');
  const [period, setPeriod] = useState('');
  const events = useQuery({
    queryKey: ['admin', 'audit', userId, page, operation, source, period],
    queryFn: ({ signal }) => fetchAuditEvents(page, operation, source, period, signal),
  });
  function applySource() {
    setPage(0);
    setSource(sourceInput.trim());
  }

  return (
    <RouteScreen wideContent title={common.audit} description={common.auditBody} maxWidth={780}>
      <OperationFilters options={[[ '', copy.anyDate ], ['7', copy.week], ['30', copy.month]]} value={period} onChange={(value) => { setPeriod(value); setPage(0); }} />
      <OperationFilters options={[[ '', common.all ], ['INSERT', copy.INSERT], ['UPDATE', copy.UPDATE], ['DELETE', copy.DELETE]]} value={operation} onChange={(value) => { setOperation(value); setPage(0); }} />
      <WideLimit maxWidth={480}><FormField label={copy.source} value={sourceInput} onChangeText={setSourceInput} onSubmitEditing={applySource} returnKeyType="search" autoCapitalize="none" autoCorrect={false} maxLength={64} /></WideLimit>
      <WideLimit><PremiumButton label={copy.apply} variant="secondary" onPress={applySource} disabled={sourceInput.trim() === source} /></WideLimit>
      <WideLimit><PremiumButton label={common.refresh} variant="secondary" onPress={() => void events.refetch()} disabled={events.isFetching} /></WideLimit>
      <OperationListState pending={events.isPending} error={events.isError} empty={events.data?.length === 0} onRetry={() => void events.refetch()} />
      <CardColumns gap={uiDensity.sectionGap}>
      {events.data?.slice(0, operationsPageSize).map((event) => (
        <OperationCard key={event.id} title={copy[event.operation as 'INSERT' | 'UPDATE' | 'DELETE'] ?? event.operation}>
          <OperationText>{event.source_table} · {formatDate(event.created_at, locale)} {formatTime(event.created_at, locale)}</OperationText>
          <OperationText>{event.actorName || event.actor_user_id || copy.system}{event.actor_role ? ` · ${event.actor_role}` : ''}</OperationText>
          {event.record_id ? <OperationText>{event.record_id}</OperationText> : null}
        </OperationCard>
      ))}
      </CardColumns>
      <OperationPagination page={page} hasNext={(events.data?.length ?? 0) > operationsPageSize} disabled={events.isFetching} onPage={setPage} />
    </RouteScreen>
  );
}
