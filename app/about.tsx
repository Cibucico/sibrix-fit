import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../src/components/AppText';
import { Screen } from '../src/components/Screen';
import { colors, radius, space } from '../src/theme/tokens';

const SECTIONS = [
  { icon: 'flag', key: 'mission' },
  { icon: 'sparkles', key: 'how' },
  { icon: 'people', key: 'trainers' },
  { icon: 'shield-checkmark', key: 'safety' },
  { icon: 'lock-closed', key: 'privacy' },
] as const;

/** About Sibrix Fit: who we are, how the coaching works, and how we keep people and their data safe. */
export default function AboutScreen() {
  const { t } = useTranslation();
  return (
    <Screen>
      <View style={styles.hero}>
        <AppText variant="caption" tone="accent">
          {t('about.byline')}
        </AppText>
        <AppText variant="display" accessibilityRole="header">
          {t('about.title')}
        </AppText>
        <AppText tone="muted">{t('about.intro')}</AppText>
      </View>
      {SECTIONS.map((s) => (
        <View key={s.key} style={styles.section}>
          <View style={styles.icon}>
            <Ionicons name={s.icon} size={20} color={colors.accent} />
          </View>
          <View style={styles.flex}>
            <AppText variant="heading" accessibilityRole="header">
              {t(`about.${s.key}.title`)}
            </AppText>
            <AppText tone="muted">{t(`about.${s.key}.body`)}</AppText>
          </View>
        </View>
      ))}
      <AppText variant="caption" tone="subtle">
        {t('profile.version', { version: Constants.expoConfig?.version ?? '0.0.0' })}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: space.sm, paddingBottom: space.md },
  section: { flexDirection: 'row', gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.surface },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1, gap: space.xs },
});
