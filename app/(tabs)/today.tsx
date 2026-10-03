import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppText } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';

export default function TodayScreen() {
  const { t } = useTranslation();
  return (
    <Screen>
      <AppText variant="caption" tone="accent">
        {t('common.appName')}
      </AppText>
      <AppText variant="display" accessibilityRole="header">
        {t('today.greeting')}
      </AppText>
      <AppText tone="muted">{t('common.tagline')}</AppText>
      <Card>
        <AppText variant="heading">{t('today.noProgramme')}</AppText>
        <AppText tone="muted">{t('today.playerComingSoon')}</AppText>
        <Button label={t('today.browseLibrary')} onPress={() => router.navigate('/library')} />
      </Card>
    </Screen>
  );
}
