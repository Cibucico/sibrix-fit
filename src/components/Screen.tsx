import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, space } from '../theme/tokens';
import { NetworkBanner } from './NetworkBanner';

type Props = {
  children: ReactNode;
  /** Wrap content in a ScrollView (default). Use false for screens with their own list. */
  scroll?: boolean;
  footer?: ReactNode;
};

export function Screen({ children, scroll = true, footer }: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <NetworkBanner />
          {children}
        </ScrollView>
      ) : (
        <View style={styles.fill}>
          <View style={styles.bannerSlot}>
            <NetworkBanner />
          </View>
          {children}
        </View>
      )}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1 },
  bannerSlot: { paddingHorizontal: space.lg, paddingTop: space.sm },
  content: { padding: space.lg, paddingBottom: space.xxxl, gap: space.lg },
  footer: {
    padding: space.lg,
    gap: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
});
