import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Calendar, CheckCircle2, Clock, MapPinned, XCircle } from '@/components/ui/icons';
import { PremiumButton } from '@/components/ui/premium';
import { colors, fontFamily, radius, textSize } from '@/constants/theme';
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

  const when = new Date(request.proposedAt);
  const month = new Intl.DateTimeFormat(locale, { month: 'short' }).format(when);
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric' }).format(when);
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(when);

  // Tarjeta de «Viajes» de la referencia: foto con el estado encima, título y
  // una fila con la fecha a la izquierda y el lugar a la derecha.
  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <Pressable
        accessibilityRole={onOpenProperty ? 'button' : undefined}
        accessibilityLabel={`${request.propertyTitle}, ${date}, ${copy[request.status]}`}
        disabled={!onOpenProperty}
        onPress={onOpenProperty}
      >
        <View style={[styles.photo, { backgroundColor: palette.subtle }]}>
          {request.propertyImage ? <Image source={{ uri: request.propertyImage }} cachePolicy="disk" contentFit="cover" style={StyleSheet.absoluteFill} /> : <MapPinned color={palette.textSecondary} size={32} />}
          <View style={styles.statusBadge}>
            <status.icon color={status.tone} size={14} />
            <Text style={styles.statusText}>{copy[request.status]}</Text>
          </View>
        </View>
        <View style={styles.body}>
          <Text numberOfLines={2} style={[styles.title, { color: palette.text }]}>{request.propertyTitle}</Text>
          <View style={[styles.divider, { backgroundColor: palette.border }]} />
          <View style={styles.meta}>
            <View style={styles.when}>
              <Text style={[styles.month, { color: palette.text }]}>{month}</Text>
              <Text style={[styles.day, { color: palette.text }]}>{day}</Text>
              <Text style={[styles.time, { color: palette.textSecondary }]}>{time}</Text>
            </View>
            <View style={[styles.metaDivider, { backgroundColor: palette.border }]} />
            <View style={styles.where}>
              <Text numberOfLines={2} style={[styles.place, { color: palette.text }]}>{request.propertyLocation ?? request.propertyTitle}</Text>
              <View style={styles.dateRow}>
                <Calendar color={palette.textSecondary} size={14} />
                <Text selectable style={[styles.date, { color: palette.textSecondary }]}>{date}</Text>
              </View>
            </View>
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
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', boxShadow: '0 6px 20px rgba(0,0,0,0.12)' },
  photo: { aspectRatio: 16 / 9, alignItems: 'center', justifyContent: 'center' },
  statusBadge: { position: 'absolute', top: 12, left: 12, minHeight: 28, borderRadius: radius.sm, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'white', boxShadow: '0 1px 4px rgba(0,0,0,0.18)' },
  statusText: { color: colors.ink, ...textSize.xs, fontFamily: fontFamily.semibold },
  body: { padding: 20, gap: 16 },
  title: { ...textSize.xl, fontFamily: fontFamily.semibold },
  divider: { height: StyleSheet.hairlineWidth },
  meta: { flexDirection: 'row', alignItems: 'stretch', gap: 16 },
  when: { width: 64, gap: 2 },
  month: { ...textSize.md, fontFamily: fontFamily.regular, textTransform: 'capitalize' },
  day: { ...textSize.md, fontFamily: fontFamily.regular },
  time: { ...textSize.sm, fontFamily: fontFamily.regular },
  metaDivider: { width: StyleSheet.hairlineWidth },
  where: { flex: 1, minWidth: 0, gap: 4 },
  place: { ...textSize.md, fontFamily: fontFamily.regular },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  date: { flex: 1, ...textSize.sm, fontFamily: fontFamily.regular, textTransform: 'capitalize' },
  note: { borderRadius: radius.md, borderCurve: 'continuous', padding: 12, gap: 3, marginHorizontal: 20, marginBottom: 16 },
  noteLabel: { ...textSize.xs, fontFamily: fontFamily.semibold },
  noteText: { fontFamily: fontFamily.regular, ...textSize.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20, paddingBottom: 20 },
  action: { flexGrow: 1, flexBasis: 130, minWidth: 0 },
});
