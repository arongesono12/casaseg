import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { OperationCard, OperationFilters, OperationListState, OperationPagination, OperationText, operationsCopy } from '@/components/admin/operation-list';
import { RouteScreen } from '@/components/route-screen';
import { Download } from '@/components/ui/icons';
import { uiDensity } from '@/constants/theme';
import { CardColumns } from '@/components/ui/adaptive-layout';
import { PremiumButton } from '@/components/ui/premium';
import { fetchContractAuditEvents, fetchContractAuditPage, operationsPageSize } from '@/features/admin/admin-operations.api';
import { useProfileId } from '@/features/auth/use-profile-id';
import { openContractDocument } from '@/features/contracts/contracts.api';
import type { LeaseContract } from '@/features/contracts/lease-contract.model';
import type { PdfAction } from '@/lib/pdf-export';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { formatDate, formatTime } from '@/utils/formatters';

const labels = defineCopy({
  es: { awaiting_signatures: 'Pendiente de firmas', partially_signed: 'Firma parcial', signed: 'Firmado', cancelled: 'Cancelado', open: 'Abrir documento', download: 'Descargar PDF', history: 'Ver historial', hide: 'Ocultar historial' },
  fr: { awaiting_signatures: 'Signatures en attente', partially_signed: 'Partiellement signé', signed: 'Signé', cancelled: 'Annulé', open: 'Ouvrir le document', download: 'Télécharger le PDF', history: 'Afficher l’historique', hide: 'Masquer l’historique' },
  en: { awaiting_signatures: 'Awaiting signatures', partially_signed: 'Partially signed', signed: 'Signed', cancelled: 'Cancelled', open: 'Open document', download: 'Download PDF', history: 'Show history', hide: 'Hide history' },
});

export default function AdminContractsScreen() {
  const { user, role } = useAuth();
  return user && (role === 'admin' || role === 'superadmin') ? <ContractsContent key={user.id} userId={user.id} /> : null;
}

function ContractsContent({ userId }: { userId: string }) {
  const common = useCopy(operationsCopy);
  const copy = useCopy(labels);
  const { locale } = useI18n();
  const client = useQueryClient();
  const profileId = useProfileId();
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState('');
  const [expanded, setExpanded] = useState<string>();
  const key = ['admin', 'contracts', userId] as const;
  const contracts = useQuery({ queryKey: [...key, status, page], queryFn: ({ signal }) => fetchContractAuditPage(page, status, signal) });
  const history = useQuery({ queryKey: [...key, 'events', expanded], enabled: Boolean(expanded), queryFn: ({ signal }) => fetchContractAuditEvents(expanded!, signal) });
  const open = useMutation({
    mutationFn: ({ contract, action }: { contract: LeaseContract; action: PdfAction }) => openContractDocument(contract, profileId, action),
    onSettled: () => client.invalidateQueries({ queryKey: [...key, 'events'] }),
  });

  return (
    <RouteScreen wideContent title={common.contracts} description={common.contractsBody} maxWidth={780}>
      <OperationFilters options={[[ '', common.all ], ['awaiting_signatures', copy.awaiting_signatures], ['partially_signed', copy.partially_signed], ['signed', copy.signed], ['cancelled', copy.cancelled]]}
        value={status} onChange={(value) => { setStatus(value); setPage(0); setExpanded(undefined); }} />
      <OperationListState pending={contracts.isPending} error={contracts.isError} empty={contracts.data?.length === 0} onRetry={() => void contracts.refetch()} />
      <CardColumns gap={uiDensity.sectionGap}>
      {contracts.data?.slice(0, operationsPageSize).map((contract) => (
        <OperationCard key={contract.id} title={contract.propertyTitle || contract.contractNumber} status={copy[contract.status]}>
          <OperationText>{contract.contractNumber}</OperationText>
          {contract.snapshot ? <OperationText>{contract.snapshot.owner.name} · {contract.snapshot.client.name}</OperationText> : null}
          <PremiumButton label={copy.open} variant="secondary" disabled={!profileId || open.isPending} loading={open.isPending && open.variables?.contract.id === contract.id && open.variables.action === 'view'} onPress={() => open.mutate({ contract, action: 'view' })} />
          <PremiumButton label={copy.download} icon={Download} variant="secondary" disabled={!profileId || open.isPending} loading={open.isPending && open.variables?.contract.id === contract.id && open.variables.action === 'download'} onPress={() => open.mutate({ contract, action: 'download' })} />
          {open.isError && open.variables?.contract.id === contract.id ? <OperationText error>{open.error.message}</OperationText> : null}
          <PremiumButton label={expanded === contract.id ? copy.hide : copy.history} variant="secondary" onPress={() => setExpanded(expanded === contract.id ? undefined : contract.id)} />
          {expanded === contract.id ? (
            <>
              <OperationListState pending={history.isPending} error={history.isError} empty={history.data?.length === 0} onRetry={() => void history.refetch()} />
              {history.data?.map((event) => <OperationText key={event.id}>{event.event_type} · {formatDate(event.created_at, locale)} {formatTime(event.created_at, locale)}</OperationText>)}
            </>
          ) : null}
        </OperationCard>
      ))}
      </CardColumns>
      <OperationPagination page={page} hasNext={(contracts.data?.length ?? 0) > operationsPageSize} disabled={contracts.isFetching} onPage={(value) => { setPage(value); setExpanded(undefined); }} />
    </RouteScreen>
  );
}
