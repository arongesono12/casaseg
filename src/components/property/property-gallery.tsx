import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View, type ListRenderItem } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { X } from '@/components/ui/icons';
import { useI18n } from '@/providers/i18n-context';

import { fontFamily, textSize } from '@/constants/theme';
import { uniquePropertyImages } from '@/features/properties/property-images';

type GalleryItem = { id: string; uri: string };
type PropertyGalleryProps = { visible: boolean; images: string[]; title: string; initialIndex?: number; onClose: () => void };

// Alto explícito: en una lista horizontal `flex: 1` reparte el ancho, no el alto,
// y la foto se quedaba en 0 px (solo se veía el fondo negro).
const GalleryImage = memo(function GalleryImage({ item, width, height, title, index, total }: { item: GalleryItem; width: number; height: number; title: string; index: number; total: number }) {
  return <Image source={{ uri: item.uri }} cachePolicy="disk" contentFit="contain" transition={150} style={{ width, height }} accessibilityLabel={`${title}, ${index + 1} / ${total}`} />;
});

export function PropertyGallery({ visible, images, title, initialIndex = 0, onClose }: PropertyGalleryProps) {
  const { width } = useWindowDimensions();
  const { t } = useI18n();
  const listRef = useRef<FlatList<GalleryItem>>(null);
  const thumbnailRef = useRef<FlatList<GalleryItem>>(null);
  const galleryItems = useMemo<GalleryItem[]>(() => uniquePropertyImages(images).map((uri) => ({ id: uri, uri })), [images]);
  const safeInitialIndex = Math.min(Math.max(initialIndex, 0), Math.max(galleryItems.length - 1, 0));
  const [index, setIndex] = useState(safeInitialIndex);
  const [stageHeight, setStageHeight] = useState(0);
  // Cada vez que la galería se abre (o cambia la foto de partida) el contador
  // vuelve a esa foto. Se ajusta durante el render para no pintar antes el
  // índice anterior, como ocurría con el efecto.
  const openedAt = visible ? safeInitialIndex : null;
  const [lastOpenedAt, setLastOpenedAt] = useState(openedAt);
  if (lastOpenedAt !== openedAt) {
    setLastOpenedAt(openedAt);
    if (openedAt !== null) setIndex(openedAt);
  }
  const renderImage = useCallback<ListRenderItem<GalleryItem>>(
    ({ item, index: itemIndex }) => <GalleryImage item={item} width={width} height={stageHeight} title={title} index={itemIndex} total={galleryItems.length} />,
    [galleryItems.length, stageHeight, title, width],
  );
  const getItemLayout = useCallback(
    (_: ArrayLike<GalleryItem> | null | undefined, itemIndex: number) => ({ length: width, offset: width * itemIndex, index: itemIndex }),
    [width],
  );
  const syncIndex = useCallback((nextIndex: number) => {
    setIndex(nextIndex);
    thumbnailRef.current?.scrollToIndex({ index: nextIndex, viewPosition: 0.5, animated: true });
  }, []);
  const openImage = useCallback((nextIndex: number) => {
    syncIndex(nextIndex);
    listRef.current?.scrollToIndex({ index: nextIndex, animated: true });
  }, [syncIndex]);

  return (
    <Modal visible={visible} animationType="fade" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={onClose}>
      <StatusBar style="light" />
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <View style={styles.header}>
          <Text selectable numberOfLines={1} style={styles.title}>{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('closeGallery')} hitSlop={6} onPress={onClose} style={({ pressed }) => [styles.close, { opacity: pressed ? 0.72 : 1 }]}>
            <X color="white" size={24} />
          </Pressable>
        </View>
        {galleryItems.length ? <View style={styles.stage} onLayout={(event) => setStageHeight(Math.round(event.nativeEvent.layout.height))}>{stageHeight > 0 ? <FlatList
          ref={listRef}
          key={`${visible}-${safeInitialIndex}-${Math.round(width)}`}
          data={galleryItems}
          horizontal
          pagingEnabled
          bounces={false}
          initialScrollIndex={safeInitialIndex}
          getItemLayout={getItemLayout}
          keyExtractor={(item) => item.id}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          windowSize={3}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(event) => syncIndex(Math.min(Math.round(event.nativeEvent.contentOffset.x / width), galleryItems.length - 1))}
          renderItem={renderImage}
          extraData={stageHeight}
        /> : null}</View> : <View style={styles.empty}><Text style={styles.emptyText}>{t('noPhotos')}</Text></View>}
        <View style={styles.footer}>
          <Text selectable accessibilityLiveRegion="polite" style={styles.counter}>{galleryItems.length ? index + 1 : 0} / {galleryItems.length}</Text>
          {galleryItems.length > 1 ? <FlatList
            ref={thumbnailRef}
            key={`thumbnails-${visible}-${safeInitialIndex}-${Math.round(width)}`}
            data={galleryItems}
            horizontal
            keyExtractor={(item) => item.id}
            initialScrollIndex={safeInitialIndex}
            getItemLayout={(_, itemIndex) => ({ length: 64, offset: 64 * itemIndex, index: itemIndex })}
            contentContainerStyle={styles.thumbnails}
            showsHorizontalScrollIndicator={false}
            renderItem={({ item, index: itemIndex }) => <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${title}, ${itemIndex + 1} / ${galleryItems.length}`}
              accessibilityState={{ selected: itemIndex === index }}
              onPress={() => openImage(itemIndex)}
              style={[styles.thumbnail, itemIndex === index && styles.thumbnailSelected]}
            ><Image source={{ uri: item.uri }} cachePolicy="disk" contentFit="cover" style={styles.thumbnailImage} /></Pressable>}
          /> : null}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#050505' },
  header: { minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 12 },
  title: { flex: 1, color: 'white', ...textSize.md, fontFamily: fontFamily.bold },
  close: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  stage: { flex: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: 'white', ...textSize.md, fontFamily: fontFamily.medium },
  footer: { paddingBottom: 12, gap: 12 },
  counter: { color: 'white', textAlign: 'center', paddingTop: 8, ...textSize.sm, fontFamily: fontFamily.semibold, fontVariant: ['tabular-nums'] },
  thumbnails: { paddingHorizontal: 16, gap: 8 },
  thumbnail: { width: 56, height: 56, borderRadius: 8, overflow: 'hidden', opacity: 0.66 },
  thumbnailImage: { position: 'absolute', top: 2, right: 2, bottom: 2, left: 2, borderRadius: 5 },
  thumbnailSelected: { borderWidth: 2, borderColor: 'white', opacity: 1 },
});
