import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Calendar, CheckCircle2, Clock, MapPinned, XCircle } from '@/components/ui/icons';
import { PremiumButton, StatusPill } from '@/components/ui/premium';
import { cardShadow, colors, fontFamily, radius, textSize } from '@/constants/theme';
import type { VisitRequest } from '@/features/properties/api/visit-requests';
import type { VisitRequestStatus } from '@/features/visits/visit-schedule';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

const statusCopy = defineCopy({
  es: { pending: 'Pendiente', accepted: 'Confirmada', rejected: 'Rechazada', cancelled: 'Cancelada', note: 'Mensaje' },
  fr: { pending: 'En attente', accepted: 'Confirmée', rejected: 'Refusée', cancelled: 'Annulée', note: 'Message' },
  en: { pending: 'Pending', accepted: 'Confirmed', rejected: 'Declined', cancelled: 'Cancelled', note: 'Message' },
});

const statusTone: Record<VisitRequestStatus, { tone: string; icon: typeof Clock }> = {
  pending: { tone: colors.warning, icon: Clock },
  accepted: { tone: colors.success, icon: CheckCircle2 },
  rejected: { tone: colors.error, icon: XCircle },
  cancelled: { tone: colors.muted, icon: XCircle },
};

export type VisitRequestAction = {
  label: string;
  variant?: 'primary' | 'secondary' | 'danger';
  onPress: () => void;
};

type VisitRequestCardProps = {
  request: VisitRequest;
  actions?: VisitRequestAction[];
  busy?: boolean;
  onOpenProperty?: () => void;
};

export function VisitRequestCard({ request, actions = [], busy = false, onOpenProperty }: VisitRequestCardProps) {
  const { palette } = useAppTheme();
  const { locale } = useI18n();
  const copy = useCopy(statusCopy);
  const status = statusTone[request.status];
  const date = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(request.proposedAt));

  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <Pressable
        accessibilityRole={onOpenProperty ? 'button' : undefined}
        disabled={!onOpenProperty}
        onPress={onOpenProperty}
        style={styles.header}
      >
        <View style={styles.copy}>
          <View style={styles.titleRow}><MapPinned color={status.tone} size={18} /><Text numberOfLines={2} style={[styles.title, { color: palette.text }]}>{request.propertyTitle}</Text></View>
          <View style={styles.dateRow}>
            <Calendar color={palette.textSecondary} size={16} />
            <Text selectable style={[styles.date, { color: palette.textSecondary }]}>{date}</Text>
          </View>
          <View style={styles.pill}>
            <StatusPill label={copy[request.status]} tone={status.tone} icon={status.icon} />
          </View>
        </View>
      </Pressable>

      {request.note ? (
        <View style={[styles.note, { backgroundColor: palette.subtle }]}>
          <Text style={[styles.noteLabel, { color: palette.textSecondary }]}>{copy.note}</Text>
          <Text selectable style={[styles.noteText, { color: palette.text }]}>{request.note}</Text>
        </View>
      ) : null}

      {actions.length ? (
        <View style={styles.actions}>
          {actions.map((action) => (
            <PremiumButton
              key={action.label}
              label={action.label}
              variant={action.variant ?? 'secondary'}
              disabled={busy}
              onPress={action.onPress}
              style={styles.action}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, borderCurve: 'continuous', padding: 14, gap: 10, boxShadow: cardShadow },
  header: { minHeight: 44 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  copy: { flex: 1, minWidth: 0, gap: 6 },
  title: { flex: 1, minWidth: 0, ...textSize.md, fontFamily: fontFamily.bold },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  date: { ...textSize.sm, fontFamily: fontFamily.semibold, textTransform: 'capitalize' },
  pill: { flexDirection: 'row' },
  note: { borderRadius: radius.md, borderCurve: 'continuous', padding: 12, gap: 3 },
  noteLabel: { ...textSize.xs, fontFamily: fontFamily.semibold },
  noteText: { fontFamily: fontFamily.regular, ...textSize.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flexGrow: 1, flexBasis: 130, minWidth: 0 },
});
