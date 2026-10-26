import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import type { FormCoachCameraProps } from './types';

/** Web (dev preview): no camera coach. Manual logging stays available. */
export function FormCoachCamera(_props: FormCoachCameraProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.center}>
      <AppText tone="muted" style={styles.text}>
        {t('pose.unavailable')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  text: { textAlign: 'center' },
});
