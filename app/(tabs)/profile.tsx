import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../src/components/AppText';
import { Card } from '../../src/components/Card';
import { Chip } from '../../src/components/Chip';
import { Screen } from '../../src/components/Screen';
import { LANGUAGES, setLanguage } from '../../src/i18n';
import { space } from '../../src/theme/tokens';

export default function ProfileScreen() {
  const { t, i18n } = useTranslation();
  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        {t('profile.title')}
      </AppText>

      <Card>
        <AppText variant="heading">{t('profile.language')}</AppText>
        <View style={styles.chips}>
          {LANGUAGES.map((lang) => (
            <Chip
              key={lang}
              label={t(`language.names.${lang}`)}
              selected={i18n.language === lang}
              onToggle={() => setLanguage(lang)}
            />
          ))}
        </View>
        {i18n.language !== 'en' ? (
          <AppText variant="caption" tone="muted">
            {t('language.translationPending')}
          </AppText>
        ) : null}
      </Card>

      <Card>
        <AppText variant="heading">{t('profile.disclaimer')}</AppText>
        <AppText tone="muted">{t('profile.disclaimerShort')}</AppText>
      </Card>

      <AppText variant="caption" tone="subtle">
        {t('profile.version', { version: Constants.expoConfig?.version ?? '0.0.0' })}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
