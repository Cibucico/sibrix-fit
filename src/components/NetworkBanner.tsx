import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useSyncStore } from '../db/sync/SyncProvider';
import { colors, radius, space } from '../theme/tokens';
import { AppText } from './AppText';

/** Calm, non-blocking notice: the app keeps working offline. */
export function NetworkBanner() {
  const { t } = useTranslation();
  const status = useSyncStore((s) => s.status);
  if (status !== 'offline') return null;
  return (
    <View style={styles.banner} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Ionicons name="cloud-offline" size={18} color={colors.warning} />
      <AppText variant="caption" style={styles.text}>
        {t('network.offline')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    backgroundColor: colors.warningSoft,
  },
  text: { flex: 1 },
});
