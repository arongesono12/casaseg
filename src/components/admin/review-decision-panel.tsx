import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AlertCircle, CheckCircle2, XCircle } from '@/components/ui/icons';
import { PremiumButton } from '@/components/ui/premium';
import { colors, fontFamily, radius, textSize, touchTarget } from '@/constants/theme';
import { rejectionNotesRequired, type ReviewDecision } from '@/features/admin/admin-reviews';
import { defineCopy, useCopy } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { AppTextInput } from '@/components/ui/app-text-input';

const NOTES_MAX_LENGTH = 1000;

const panelCopy = defineCopy({
  es: { notes: 'Notas de revisión. Para rechazar, el motivo es obligatorio.', notesLabel: 'Notas de revisión', reasonRequired: 'Indica el motivo del rechazo.', reject: 'Rechazar', confirm: 'Sí, aprobar', cancel: 'Volver' },
  fr: { notes: 'Notes de révision. Pour refuser, le motif est obligatoire.', notesLabel: 'Notes de révision', reasonRequired: 'Indiquez le motif du refus.', reject: 'Refuser', confirm: 'Oui, approuver', cancel: 'Retour' },
  en: { notes: 'Review notes. A reason is required to reject.', notesLabel: 'Review notes', reasonRequired: 'Enter the reason for rejecting.', reject: 'Reject', confirm: 'Yes, approve', cancel: 'Back' },
});

type ReviewDecisionPanelProps = {
  approveLabel: string;
  /** Qué se va a confirmar: aprobar no se puede deshacer desde la app. */
  confirmMessage: string;
  approveDisabled?: boolean;
  pendingDecision?: ReviewDecision;
  error?: string | null;
  onDecide: (decision: ReviewDecision, notes: string) => void;
};

export function ReviewDecisionPanel({ approveLabel, confirmMessage, approveDisabled = false, pendingDecision, error, onDecide }: ReviewDecisionPanelProps) {
  const { palette } = useAppTheme();
  const copy = useCopy(panelCopy);
  const [notes, setNotes] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [notesError, setNotesError] = useState(false);
  const busy = Boolean(pendingDecision);
  const visibleError = notesError ? copy.reasonRequired : error;

  const reject = () => {
    if (rejectionNotesRequired('rejected', notes)) {
      setNotesError(true);
      return;
    }
    setConfirming(false);
    onDecide('rejected', notes);
  };

  return (
    <View style={styles.panel}>
      <AppTextInput
        accessibilityLabel={copy.notesLabel}
        placeholder={copy.notes}
        placeholderTextColor={palette.muted}
        value={notes}
        onChangeText={(value) => { setNotes(value); setNotesError(false); }}
        editable={!busy}
        multiline
        maxLength={NOTES_MAX_LENGTH}
        style={[styles.input, { borderColor: notesError ? colors.error : palette.border, color: palette.text }]}
      />
      {confirming ? (
        <View style={styles.confirm}>
          <Text accessibilityRole="alert" style={[styles.confirmText, { color: palette.text }]}>{confirmMessage}</Text>
          <View style={styles.actions}>
            <PremiumButton icon={CheckCircle2} label={copy.confirm} loading={pendingDecision === 'approved'} disabled={busy} onPress={() => onDecide('approved', notes)} style={styles.action} />
            <PremiumButton variant="secondary" label={copy.cancel} disabled={busy} onPress={() => setConfirming(false)} style={styles.action} />
          </View>
        </View>
      ) : (
        <View style={styles.actions}>
          <PremiumButton icon={CheckCircle2} label={approveLabel} disabled={approveDisabled || busy} onPress={() => setConfirming(true)} style={styles.action} />
          <PremiumButton variant="danger" icon={XCircle} label={copy.reject} loading={pendingDecision === 'rejected'} disabled={busy} onPress={reject} style={styles.action} />
        </View>
      )}
      {visibleError ? (
        <View accessibilityRole="alert" style={styles.errorRow}>
          <AlertCircle color={colors.error} size={18} />
          <Text style={[styles.errorText, { color: palette.errorText }]}>{visibleError}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 10 },
  input: { minHeight: 80, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: textSize.input.fontSize, fontFamily: fontFamily.regular, textAlignVertical: 'top' },
  confirm: { gap: 10 },
  confirmText: { ...textSize.sm, fontFamily: fontFamily.semibold },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flex: 1, minWidth: 150, minHeight: touchTarget },
  errorRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  errorText: { ...textSize.xs, fontFamily: fontFamily.regular, flex: 1 },
});
