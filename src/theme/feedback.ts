import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export type FeedbackKind = 'tap' | 'select' | 'success' | 'warning' | 'error';

/** One place for haptics. Silently does nothing where haptics are unavailable (web). */
export function feedback(kind: FeedbackKind = 'tap'): void {
  if (Platform.OS === 'web') return;
  const run = (): Promise<void> => {
    switch (kind) {
      case 'tap':
        return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      case 'select':
        return Haptics.selectionAsync();
      case 'success':
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      case 'warning':
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      case 'error':
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };
  run().catch(() => undefined);
}
