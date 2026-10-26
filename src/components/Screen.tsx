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
  /** Allow a wider page on desktop (two-column screens). */
  wide?: boolean;
};

/** Content never stretches past a comfortable reading width on tablets and desktop. */
export const MAX_WIDTH = 720;
export const MAX_WIDTH_WIDE = 1180;

export function Screen({ children, scroll = true, footer, wide = false }: Props) {
  const limit = { maxWidth: wide ? MAX_WIDTH_WIDE : MAX_WIDTH };
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={[styles.content, limit]}>
            <NetworkBanner />
            {children}
          </View>
        </ScrollView>
      ) : (
        <View style={[styles.fill, styles.column, limit]}>
          <View style={styles.bannerSlot}>
            <NetworkBanner />
          </View>
          {children}
        </View>
      )}
      {footer ? (
        <View style={styles.footer}>
          <View style={[styles.footerInner, limit]}>{footer}</View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1 },
  bannerSlot: { paddingHorizontal: space.lg, paddingTop: space.sm },
  scroll: { flexGrow: 1 },
  column: { width: '100%', alignSelf: 'center' },
  content: { width: '100%', alignSelf: 'center', padding: space.lg, paddingBottom: space.xxxl, gap: space.lg },
  footerInner: { width: '100%', alignSelf: 'center', gap: space.sm },
  footer: {
    padding: space.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
});
