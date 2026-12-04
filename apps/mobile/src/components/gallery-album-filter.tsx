import type * as LegacyMediaLibrary from 'expo-media-library/legacy';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Fonts, Rounded, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type GalleryAlbumFilterProps = {
  albums: LegacyMediaLibrary.Album[];
  selectedAlbumId?: string;
  onSelectAlbum: (albumId?: string) => void;
};

/**
 * Horizontal album pill selector shared by media gallery bottom sheets.
 */
export function GalleryAlbumFilter({
  albums,
  selectedAlbumId,
  onSelectAlbum,
}: GalleryAlbumFilterProps) {
  const theme = useTheme();

  return (
    <View style={[styles.albumFilterContainer, { borderBottomColor: theme.border }]}>
      <ScrollView
        contentContainerStyle={styles.albumFilterList}
        horizontal
        showsHorizontalScrollIndicator={false}
      >
        <Pressable
          accessibilityLabel="Tất cả ảnh và video"
          accessibilityRole="button"
          onPress={() => onSelectAlbum(undefined)}
          style={[
            styles.albumPill,
            {
              backgroundColor:
                selectedAlbumId === undefined ? theme.primary : theme.backgroundElement,
              borderColor: selectedAlbumId === undefined ? theme.primary : theme.border,
            },
          ]}
        >
          <Text
            style={[
              styles.albumPillText,
              {
                color: selectedAlbumId === undefined ? '#FFFFFF' : theme.text,
                fontWeight: selectedAlbumId === undefined ? '700' : '500',
              },
            ]}
          >
            Tất cả
          </Text>
        </Pressable>
        {albums.map((album) => {
          const isSelected = selectedAlbumId === album.id;
          return (
            <Pressable
              accessibilityLabel={`Album ${album.title}`}
              accessibilityRole="button"
              key={album.id}
              onPress={() => onSelectAlbum(album.id)}
              style={[
                styles.albumPill,
                {
                  backgroundColor: isSelected ? theme.primary : theme.backgroundElement,
                  borderColor: isSelected ? theme.primary : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.albumPillText,
                  {
                    color: isSelected ? '#FFFFFF' : theme.text,
                    fontWeight: isSelected ? '700' : '500',
                  },
                ]}
              >
                {album.title}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  albumFilterContainer: {
    paddingVertical: Spacing.one,
    borderBottomWidth: 1,
  },
  albumFilterList: {
    paddingHorizontal: Spacing.three,
    gap: Spacing.one,
    flexDirection: 'row',
    alignItems: 'center',
  },
  albumPill: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 6,
    borderRadius: Rounded.round,
    borderWidth: 1,
  },
  albumPillText: {
    fontFamily: Fonts.body,
    fontSize: 13,
  },
});
