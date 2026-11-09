import { Alert, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { SocialFacebook, SocialInstagram, SocialLinkedin, SocialWebsite, SocialX, SocialYoutube, type AppIcon } from '@/components/ui/icons';
import { getVisibleSocialLinks, type SocialNetworkKey } from '@/features/profile/social-links';
import { defineCopy, useCopy } from '@/providers/i18n-context';

const copy = defineCopy({
  es: { open: 'Abrir', failed: 'No se pudo abrir el enlace.' },
  fr: { open: 'Ouvrir', failed: 'Impossible d’ouvrir le lien.' },
  en: { open: 'Open', failed: 'Could not open the link.' },
});

const icons: Record<SocialNetworkKey, AppIcon> = {
  instagram: SocialInstagram,
  twitter: SocialX,
  linkedin: SocialLinkedin,
  facebook: SocialFacebook,
  youtube: SocialYoutube,
  website: SocialWebsite,
};

/** En el perfil propio fluye con el contenido; en el público se superpone a la portada. */
export function CoverSocialLinks({ links, inline = false }: { links?: Record<string, unknown> | null; inline?: boolean }) {
  const text = useCopy(copy);
  const visibleLinks = getVisibleSocialLinks(links);
  if (!visibleLinks.length) return null;

  return (
    <View style={[styles.links, inline ? styles.linksInline : styles.linksOverlay]}>
      {visibleLinks.map(({ key, label, url }) => {
        const Icon = icons[key];
        return (
          <Pressable
            key={key}
            accessibilityRole="link"
            accessibilityLabel={`${text.open} ${label}`}
            hitSlop={3}
            onPress={() => {
              void Linking.openURL(url).catch(() => {
                if (Platform.OS !== 'web') Alert.alert(text.failed);
              });
            }}
            style={({ pressed }) => [styles.link, pressed && styles.pressed]}
          >
            <Icon color="white" size={18} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  linksOverlay: { position: 'absolute', right: 12, bottom: 10, justifyContent: 'flex-end', maxWidth: '80%' },
  linksInline: { maxWidth: '100%', justifyContent: 'flex-start', marginTop: 8 },
  link: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.52)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
  pressed: { opacity: 0.72 },
});
