import * as LegacyMediaLibrary from 'expo-media-library/legacy';

/**
 * Ensures media library read permission (`photo`, `video`) is granted without
 * re-triggering Android 14+ Limited Access management sheet when access is already granted.
 */
export async function ensureMediaLibraryPermission(): Promise<LegacyMediaLibrary.PermissionResponse> {
  if (typeof LegacyMediaLibrary.getPermissionsAsync === 'function') {
    try {
      const current = await LegacyMediaLibrary.getPermissionsAsync(false, ['photo', 'video']);
      if (current?.status === 'granted') {
        return current;
      }
    } catch (err) {
      console.warn('[MediaLibraryPermission] Failed to check permission status:', err);
    }
  }

  return LegacyMediaLibrary.requestPermissionsAsync(false, ['photo', 'video']);
}
