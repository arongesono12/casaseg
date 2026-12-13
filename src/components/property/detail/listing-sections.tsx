import { Image } from 'expo-image';
import { createElement, useState, type ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { amenityIcon } from '@/components/property/detail/detail-parts';
import { UserAvatar } from '@/components/user-avatar';
import { ArrowLeft, ChevronRight, Flag, Lock, X, type AppIcon } from '@/components/ui/icons';
import { PremiumButton } from '@/components/ui/premium';
import { fontFamily, radius, textSize, touchTarget, type AppPalette } from '@/constants/theme';
import { submitContactForm } from '@/features/contact/contact.api';
import { useAuth } from '@/providers/auth-context';
import { useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { AppTextInput } from '@/components/ui/app-text-input';

/*
 * Secciones de la ficha con el patrón de la referencia de Figma: bloques
 * separados por una línea fina, listas de icono + texto, «Mostrar más» que abre
 * una hoja y filas con flecha. Sin tarjetas ni sombras dentro del contenido.
 */

const sectionCopy = {
  es: {
    showMore: 'Mostrar más', refundPolicy: 'Política de cancelación y reembolso', refundCaption: 'Consulta cuándo se devuelve un pago y cómo solicitarlo.', helpCenter: 'Seguridad y ayuda', helpCaption: 'Consejos para visitar y pagar con seguridad.', showAllAmenities: 'Mostrar las {count} comodidades', close: 'Cerrar', back: 'Volver',
    report: 'Denunciar este anuncio', reportTitle: '¿Por qué denuncias este anuncio?', reportPrivate: 'El propietario no verá tu denuncia.',
    reasons: ['La información es inexacta o incorrecta', 'No es una vivienda real', 'Es una estafa', 'Es ofensivo', 'Es otra cosa'],
    next: 'Siguiente', detailsTitle: 'Cuéntanos qué ocurre', detailsHint: 'Añade los detalles que nos ayuden a revisarlo (opcional).',
    emailLabel: 'Tu correo', send: 'Enviar denuncia', sentTitle: 'Gracias por avisarnos', sentBody: 'Nuestro equipo revisará el anuncio. Si hace falta, te escribiremos a tu correo.',
    done: 'Hecho', photos: 'Fotos', sendError: 'No se pudo enviar la denuncia. Inténtalo de nuevo.',
  },
  fr: {
    showMore: 'Afficher plus', refundPolicy: 'Politique d’annulation et de remboursement', refundCaption: 'Quand un paiement est remboursé et comment le demander.', helpCenter: 'Sécurité et aide', helpCaption: 'Conseils pour visiter et payer en toute sécurité.', showAllAmenities: 'Afficher les {count} équipements', close: 'Fermer', back: 'Retour',
    report: 'Signaler cette annonce', reportTitle: 'Pourquoi signalez-vous cette annonce ?', reportPrivate: 'Le propriétaire ne verra pas votre signalement.',
    reasons: ['Les informations sont inexactes ou incorrectes', 'Ce n’est pas un vrai logement', 'C’est une arnaque', 'C’est offensant', 'C’est autre chose'],
    next: 'Suivant', detailsTitle: 'Dites-nous ce qui se passe', detailsHint: 'Ajoutez les détails qui nous aideront à vérifier (facultatif).',
    emailLabel: 'Votre e-mail', send: 'Envoyer le signalement', sentTitle: 'Merci de nous avoir prévenus', sentBody: 'Notre équipe examinera l’annonce. Si besoin, nous vous écrirons par e-mail.',
    done: 'Terminé', photos: 'Photos', sendError: 'Le signalement n’a pas pu être envoyé. Réessayez.',
  },
  en: {
    showMore: 'Show more', refundPolicy: 'Cancellation and refund policy', refundCaption: 'When a payment is refunded and how to request it.', helpCenter: 'Safety and help', helpCaption: 'Tips for visiting and paying safely.', showAllAmenities: 'Show all {count} amenities', close: 'Close', back: 'Back',
    report: 'Report this listing', reportTitle: 'Why are you reporting this listing?', reportPrivate: 'This won’t be shared with the owner.',
    reasons: ['It’s inaccurate or incorrect', 'It’s not a real place to stay', 'It’s a scam', 'It’s offensive', 'It’s something else'],
    next: 'Next', detailsTitle: 'Tell us what’s happening', detailsHint: 'Add any details that help us review it (optional).',
    emailLabel: 'Your email', send: 'Send report', sentTitle: 'Thanks for letting us know', sentBody: 'Our team will review the listing. We’ll email you if we need more information.',
    done: 'Done', photos: 'Photos', sendError: 'The report could not be sent. Please try again.',
  },
} as const;

export function useSectionCopy() {
  const { locale } = useI18n();
  return sectionCopy[locale] ?? sectionCopy.es;
}

export function Divider({ palette }: { palette: AppPalette }) {
  return <View style={[styles.divider, { backgroundColor: palette.border }]} />;
}

export function SectionHeading({ title, palette }: { title: string; palette: AppPalette }) {
  return <Text accessibilityRole="header" style={[styles.sectionHeading, { color: palette.text }]}>{title}</Text>;
}

/** Fila «Propietario» con el avatar a la derecha, como «Hosted by…» de la referencia. */
export function HostSummary({ title, caption, facts, name, avatar, palette, onPress, onAvatar }: {
  title: string; caption: string; facts: { icon: AppIcon; label: string }[]; name: string; avatar?: string; palette: AppPalette; onPress: () => void; onAvatar: () => void;
}) {
  return (
    <View style={styles.hostRow}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${caption}`} onPress={onPress} style={({ pressed }) => [styles.flex, pressed && styles.pressed]}>
        <Text style={[styles.hostTitle, { color: palette.text }]}>{title}</Text>
        <View style={styles.facts}>
          {facts.map((fact) => (
            <View key={fact.label} style={styles.fact}>
              {createElement(fact.icon, { color: palette.textSecondary, size: 18 })}
              <Text style={[styles.caption, { color: palette.textSecondary }]}>{fact.label}</Text>
            </View>
          ))}
        </View>
      </Pressable>
      <UserAvatar name={name} uri={avatar} size={48} onPress={onAvatar} />
    </View>
  );
}

export type Highlight = { icon: AppIcon; title: string; caption?: string };

export function Highlights({ items, palette }: { items: Highlight[]; palette: AppPalette }) {
  return (
    <View style={styles.highlights}>
      {items.map((item) => (
        <View key={item.title} style={styles.highlight}>
          {createElement(item.icon, { color: palette.text, size: 24 })}
          <View style={styles.flex}>
            <Text style={[styles.highlightTitle, { color: palette.text }]}>{item.title}</Text>
            {item.caption ? <Text style={[styles.caption, { color: palette.textSecondary }]}>{item.caption}</Text> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

export function UnderlinedLink({ label, onPress, palette, chevron = true }: { label: string; onPress: () => void; palette: AppPalette; chevron?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
      <Text style={[styles.linkText, { color: palette.brandText }]}>{label}</Text>
      {chevron ? <ChevronRight color={palette.text} size={18} /> : null}
    </Pressable>
  );
}

/** Texto recortado a cinco líneas; «Mostrar más» abre la hoja con el texto completo. */
export function ExpandableText({ text, title, palette }: { text: string; title: string; palette: AppPalette }) {
  const copy = useSectionCopy();
  const [open, setOpen] = useState(false);
  const [truncated, setTruncated] = useState(false);
  return (
    <View style={styles.block}>
      <Text
        selectable
        numberOfLines={5}
        onTextLayout={(event) => { if (event.nativeEvent.lines.length >= 5) setTruncated(true); }}
        style={[styles.body, { color: palette.text }]}
      >
        {text}
      </Text>
      {truncated || text.length > 280 ? <UnderlinedLink label={copy.showMore} onPress={() => setOpen(true)} palette={palette} /> : null}
      <InfoSheet visible={open} title={title} onClose={() => setOpen(false)}>
        <Text selectable style={[styles.body, { color: palette.text }]}>{text}</Text>
      </InfoSheet>
    </View>
  );
}

const VISIBLE_AMENITIES = 6;

export function AmenityList({ amenities, labelFor, title, emptyLabel, palette }: {
  amenities: string[]; labelFor: (amenity: string) => string; title: string; emptyLabel: string; palette: AppPalette;
}) {
  const copy = useSectionCopy();
  const [open, setOpen] = useState(false);
  if (!amenities.length) return <Text style={[styles.body, { color: palette.textSecondary }]}>{emptyLabel}</Text>;
  const rows = (items: string[]) => items.map((amenity) => (
    <View key={amenity} style={styles.amenityRow}>
      {createElement(amenityIcon(amenity), { color: palette.text, size: 24 })}
      <Text style={[styles.amenityText, { color: palette.text }]}>{labelFor(amenity)}</Text>
    </View>
  ));
  return (
    <View style={styles.block}>
      <View style={styles.amenities}>{rows(amenities.slice(0, VISIBLE_AMENITIES))}</View>
      {amenities.length > VISIBLE_AMENITIES ? (
        <PremiumButton variant="secondary" label={copy.showAllAmenities.replace('{count}', String(amenities.length))} onPress={() => setOpen(true)} />
      ) : null}
      <InfoSheet visible={open} title={title} onClose={() => setOpen(false)}>
        <View style={styles.amenities}>{rows(amenities)}</View>
      </InfoSheet>
    </View>
  );
}

/** Fila de las secciones finales («Disponibilidad», «Política de cancelación»…). */
export function LinkRow({ title, caption, onPress, palette }: { title: string; caption?: string; onPress: () => void; palette: AppPalette }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}>
      <View style={styles.flex}>
        <Text style={[styles.sectionHeading, { color: palette.text }]}>{title}</Text>
        {caption ? <Text numberOfLines={3} style={[styles.caption, { color: palette.textSecondary }]}>{caption}</Text> : null}
      </View>
      <ChevronRight color={palette.text} size={22} />
    </Pressable>
  );
}

export function InfoSheet({ visible, title, onClose, children, footer }: { visible: boolean; title?: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const { palette } = useAppTheme();
  const copy = useSectionCopy();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView edges={['top', 'bottom']} style={[styles.sheet, { backgroundColor: palette.background }]}>
        <View style={styles.sheetBar}>
          <Pressable accessibilityRole="button" accessibilityLabel={copy.close} hitSlop={8} onPress={onClose} style={({ pressed }) => [styles.sheetClose, pressed && styles.pressed]}>
            <X color={palette.text} size={22} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.sheetContent}>
          {title ? <Text accessibilityRole="header" style={[styles.sheetTitle, { color: palette.text }]}>{title}</Text> : null}
          {children}
        </ScrollView>
        {footer ? <View style={[styles.sheetFooter, { borderTopColor: palette.border }]}>{footer}</View> : null}
      </SafeAreaView>
    </Modal>
  );
}

/** Rejilla de fotos de la referencia: una ancha y dos en paralelo, alternando. */
export function PhotoGrid({ visible, images, title, onClose, onOpen }: { visible: boolean; images: string[]; title: string; onClose: () => void; onOpen: (index: number) => void }) {
  const { palette } = useAppTheme();
  const copy = useSectionCopy();
  const rows: number[][] = [];
  for (let index = 0; index < images.length;) {
    if (rows.length % 2 === 0) { rows.push([index]); index += 1; }
    else { rows.push(images[index + 1] ? [index, index + 1] : [index]); index += 2; }
  }
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView edges={['top', 'bottom']} style={[styles.sheet, { backgroundColor: palette.background }]}>
        <View style={styles.sheetBar}>
          <Pressable accessibilityRole="button" accessibilityLabel={copy.back} hitSlop={8} onPress={onClose} style={({ pressed }) => [styles.sheetClose, pressed && styles.pressed]}>
            <ArrowLeft color={palette.text} size={22} />
          </Pressable>
          <Text numberOfLines={1} style={[styles.gridTitle, { color: palette.text }]}>{copy.photos}</Text>
        </View>
        <ScrollView contentContainerStyle={styles.grid}>
          {rows.map((row) => (
            <View key={row.join('-')} style={styles.gridRow}>
              {row.map((index) => (
                <Pressable key={images[index]} accessibilityRole="imagebutton" accessibilityLabel={`${title}, ${index + 1} / ${images.length}`} onPress={() => onOpen(index)} style={[styles.flex, { aspectRatio: row.length === 1 ? 4 / 3 : 3 / 4 }]}>
                  <Image source={{ uri: images[index] }} cachePolicy="disk" contentFit="cover" style={StyleSheet.absoluteFill} />
                </Pressable>
              ))}
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

/** Denuncia en dos pasos: motivo y detalles. Llega al buzón de soporte. */
export function ReportListing({ propertyId, propertyTitle, palette }: { propertyId: string; propertyTitle: string; palette: AppPalette }) {
  const copy = useSectionCopy();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<'reason' | 'details' | 'sent'>('reason');
  const [reason, setReason] = useState<number | null>(null);
  const [details, setDetails] = useState('');
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const close = () => { setOpen(false); setStep('reason'); setReason(null); setDetails(''); setError(''); };
  const send = async () => {
    if (reason === null) return;
    setSending(true); setError('');
    try {
      await submitContactForm({
        name: user?.name || 'Usuario de CasasEG',
        email: user?.email || email,
        message: [`Denuncia de anuncio: ${copy.reasons[reason]}`, `Vivienda: ${propertyTitle} (${propertyId})`, details.trim()].filter(Boolean).join('\n'),
      });
      setStep('sent');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.sendError);
    } finally {
      setSending(false);
    }
  };

  const footer = step === 'reason'
    ? <PremiumButton label={copy.next} disabled={reason === null} onPress={() => setStep('details')} size="lg" />
    : step === 'details'
      ? <PremiumButton label={copy.send} loading={sending} disabled={!user && !email.trim()} onPress={() => void send()} size="lg" />
      : <PremiumButton label={copy.done} onPress={close} size="lg" />;

  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={({ pressed }) => [styles.reportLink, pressed && styles.pressed]}>
        <Flag color={palette.text} size={20} />
        <Text style={[styles.linkText, { color: palette.brandText }]}>{copy.report}</Text>
      </Pressable>
      <InfoSheet visible={open} onClose={close} footer={footer}>
        {step === 'reason' ? (
          <View style={styles.block}>
            <Text accessibilityRole="header" style={[styles.reportHeading, { color: palette.text }]}>{copy.reportTitle}</Text>
            <View style={styles.privateRow}>
              <Lock color={palette.text} size={16} />
              <Text style={[styles.caption, { color: palette.text }]}>{copy.reportPrivate}</Text>
            </View>
            <View>
              {copy.reasons.map((label, index) => {
                const selected = reason === index;
                return (
                  <Pressable key={label} accessibilityRole="radio" accessibilityState={{ selected }} onPress={() => setReason(index)} style={[styles.reasonRow, { borderBottomColor: palette.border }]}>
                    <Text style={[styles.reasonText, { color: palette.text }]}>{label}</Text>
                    <View style={[styles.radio, { borderColor: selected ? palette.brandIcon : palette.border }]}>
                      {selected ? <View style={[styles.radioDot, { backgroundColor: palette.brandIcon }]} /> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : step === 'details' ? (
          <View style={styles.block}>
            <Text accessibilityRole="header" style={[styles.reportHeading, { color: palette.text }]}>{copy.detailsTitle}</Text>
            <Text style={[styles.caption, { color: palette.textSecondary }]}>{copy.detailsHint}</Text>
            <AppTextInput
              value={details}
              onChangeText={setDetails}
              multiline
              maxLength={2000}
              placeholderTextColor={palette.textSecondary}
              style={[styles.textArea, { color: palette.text, borderColor: palette.border }]}
            />
            {!user ? (
              <AppTextInput
                value={email}
                onChangeText={setEmail}
                placeholder={copy.emailLabel}
                accessibilityLabel={copy.emailLabel}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholderTextColor={palette.textSecondary}
                style={[styles.input, { color: palette.text, borderColor: palette.border }]}
              />
            ) : null}
            {sending ? <ActivityIndicator color={palette.text} /> : null}
            {error ? <Text style={[styles.caption, { color: palette.errorText }]}>{error}</Text> : null}
          </View>
        ) : (
          <View style={styles.block}>
            <Text accessibilityRole="header" style={[styles.reportHeading, { color: palette.text }]}>{copy.sentTitle}</Text>
            <Text style={[styles.body, { color: palette.textSecondary }]}>{copy.sentBody}</Text>
          </View>
        )}
      </InfoSheet>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
  divider: { height: StyleSheet.hairlineWidth },
  block: { gap: 16 },
  sectionHeading: { ...textSize.xl, fontFamily: fontFamily.semibold },
  caption: { ...textSize.sm, fontFamily: fontFamily.regular },
  body: { ...textSize.md, fontFamily: fontFamily.regular },
  hostRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  hostTitle: { ...textSize.xl, fontFamily: fontFamily.semibold },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4, marginTop: 6 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  highlights: { gap: 20 },
  highlight: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  highlightTitle: { ...textSize.md, fontFamily: fontFamily.semibold },
  link: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start', minHeight: 32 },
  linkText: { ...textSize.md, fontFamily: fontFamily.semibold },
  amenities: { gap: 18 },
  amenityRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  amenityText: { flex: 1, ...textSize.md, fontFamily: fontFamily.regular },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: touchTarget },
  sheet: { flex: 1 },
  sheetBar: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8 },
  sheetClose: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  sheetContent: { paddingHorizontal: 24, paddingBottom: 32, gap: 24 },
  sheetTitle: { ...textSize.headline, fontFamily: fontFamily.semibold },
  sheetFooter: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 8, borderTopWidth: StyleSheet.hairlineWidth },
  gridTitle: { flex: 1, ...textSize.md, fontFamily: fontFamily.semibold },
  grid: { gap: 8, paddingBottom: 24 },
  gridRow: { flexDirection: 'row', gap: 8 },
  reportLink: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: touchTarget, alignSelf: 'flex-start' },
  reportHeading: { ...textSize.headline, fontFamily: fontFamily.semibold },
  privateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reasonRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  reasonText: { flex: 1, ...textSize.md, fontFamily: fontFamily.regular },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 12, height: 12, borderRadius: 6 },
  textArea: { minHeight: 140, borderWidth: 1, borderRadius: radius.sm, padding: 14, textAlignVertical: 'top', ...textSize.md, fontFamily: fontFamily.regular },
  input: { minHeight: 52, borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: 14, ...textSize.md, fontFamily: fontFamily.regular },
});

