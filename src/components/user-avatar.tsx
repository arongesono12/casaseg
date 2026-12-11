import { useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily } from '@/constants/theme';
import { useI18n } from '@/providers/i18n-context';

type UserAvatarProps = {
  name: string;
  uri?: string;
  size?: number;
  onPress?: () => void;
  accessibilityLabel?: string;
};

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return parts.slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');
}

function normalizeAvatarUrl(uri?: string) {
  if (!uri?.trim()) return undefined;
  const absolute = uri.startsWith('//') ? `https:${uri}` : uri.replace(/^http:/, 'https:');
  // Los avatares migrados de ui-avatars traen espacios sin codificar ("?name=Ana B").
  return /\s/.test(absolute) ? encodeURI(absolute.trim()) : absolute;
}

export function UserAvatar({ name, uri, size = 52, onPress, accessibilityLabel }: UserAvatarProps) {
  const imageUrl = normalizeAvatarUrl(uri);
  const { locale } = useI18n();
  const photoLabel = { es: 'Foto de perfil de', fr: 'Photo de profil de', en: 'Profile photo of' }[locale];
  // Las iniciales solo se ven hasta que carga la foto: con fotos con transparencia se veían a través.
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const photoShown = Boolean(imageUrl) && loadedUrl === imageUrl;
  const children = (
    <>
      {!photoShown ? <Text style={[styles.initials, { fontFamily: fontFamily.regular, fontSize: Math.max(14, size * 0.34) }]}>{getInitials(name)}</Text> : null}
      {imageUrl && (
        <Image
          source={{ uri: imageUrl }}
          onLoad={() => setLoadedUrl(imageUrl)}
          cachePolicy="disk"
          contentFit="cover"
          transition={160}
          style={StyleSheet.absoluteFill}
        />
      )}
    </>
  );
  const style = [styles.avatar, { width: size, height: size, borderRadius: size / 2 }, photoShown && styles.photoBackground];

  if (onPress) return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? `${{ es: 'Ver perfil de', fr: 'Voir le profil de', en: 'View profile of' }[locale]} ${name}`}
      hitSlop={size < 44 ? 8 : 0}
      onPress={(event) => { event.stopPropagation(); onPress(); }}
      style={style}
    >
      {children}
    </Pressable>
  );

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel ?? `${photoLabel} ${name}`}
      style={style}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand,
  },
  photoBackground: { backgroundColor: colors.surface },
  initials: {
    color: 'white',
    fontFamily: fontFamily.bold,
    letterSpacing: 0.4,
  },
});
