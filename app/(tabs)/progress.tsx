import { useTranslation } from 'react-i18next';

import { AppText } from '../../src/components/AppText';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';

export default function ProgressScreen() {
  const { t } = useTranslation();
  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        {t('progress.title')}
      </AppText>
      <Card>
        <AppText tone="muted">{t('progress.empty')}</AppText>
      </Card>
    </Screen>
  );
}
