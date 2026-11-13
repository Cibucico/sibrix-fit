import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Switch, View } from 'react-native';

import { AppText } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { Chip } from '../../src/components/Chip';
import { Screen } from '../../src/components/Screen';
import { useIsAdmin } from '../../src/features/admin/api';
import { AccountCard } from '../../src/features/profile/AccountCard';
import { useConsents, useProfile, useUpdateProfile } from '../../src/features/profile/hooks';
import { SyncCard } from '../../src/features/profile/SyncCard';
import { useBetaFormCoach } from '../../src/features/settings/hooks';
import { LANGUAGES, type Language, setLanguage } from '../../src/i18n';
import { colors, space } from '../../src/theme/tokens';

export default function ProfileScreen() {
  const { t, i18n } = useTranslation();
  const { data: profile } = useProfile();
  const { data: consents = [] } = useConsents();
  const updateProfile = useUpdateProfile();
  const hasConsent = consents.some((c) => c.data.kind === 'popia');
  const betaFormCoach = useBetaFormCoach();
  const { data: isAdmin } = useIsAdmin();

  const chooseLanguage = (lang: Language) => {
    setLanguage(lang);
    if (profile) updateProfile.mutate({ language: lang });
  };

  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        {t('profile.title')}
      </AppText>

      <AccountCard />
      <SyncCard />

      <Card>
        <AppText variant="heading">{t('profile.language')}</AppText>
        <View style={styles.chips}>
          {LANGUAGES.map((lang) => (
            <Chip
              key={lang}
              label={t(`language.names.${lang}`)}
              selected={i18n.language === lang}
              onToggle={() => chooseLanguage(lang)}
            />
          ))}
        </View>
        {i18n.language !== 'en' ? (
          <AppText variant="caption" tone="muted">
            {t('language.translationPending')}
          </AppText>
        ) : null}
      </Card>

      {profile ? (
        <Card>
          <View style={styles.row}>
            <View style={styles.flex}>
              <AppText variant="heading">{t('profile.dataMode')}</AppText>
              <AppText tone="muted">{t('profile.dataModeHint')}</AppText>
            </View>
            <Switch
              value={profile.data_mode === 'low'}
              onValueChange={(on) => updateProfile.mutate({ data_mode: on ? 'low' : 'standard' })}
              accessibilityLabel={t('profile.dataMode')}
              accessibilityHint={t('profile.dataModeHint')}
              trackColor={{ false: colors.surfaceRaised, true: colors.accent }}
              thumbColor={colors.text}
            />
          </View>
        </Card>
      ) : null}

      <Card>
        <View style={styles.row}>
          <View style={styles.flex}>
            <AppText variant="heading">{t('profile.betaFormCoach')}</AppText>
            <AppText tone="muted">{t('profile.betaFormCoachHint')}</AppText>
          </View>
          <Switch
            value={betaFormCoach.enabled}
            onValueChange={betaFormCoach.set}
            accessibilityLabel={t('profile.betaFormCoach')}
            accessibilityHint={t('profile.betaFormCoachHint')}
            trackColor={{ false: colors.surfaceRaised, true: colors.accent }}
            thumbColor={colors.text}
          />
        </View>
      </Card>

      <Card>
        <AppText variant="heading">{t('profile.consent')}</AppText>
        <AppText tone={hasConsent ? 'accent' : 'muted'}>
          {hasConsent ? t('profile.consentGiven') : t('profile.consentMissing')}
        </AppText>
        {hasConsent ? null : (
          <Button
            variant="secondary"
            label={t('profile.giveConsent')}
            onPress={() => router.push('/onboarding')}
          />
        )}
      </Card>

      <Card>
        <AppText variant="heading">{t('profile.disclaimer')}</AppText>
        <AppText tone="muted">{t('profile.disclaimerShort')}</AppText>
      </Card>

      <Button variant="secondary" label={t('profile.about')} onPress={() => router.push('/about')} />
      {isAdmin ? <Button variant="secondary" label={t('admin.title')} onPress={() => router.push('/admin')} /> : null}

      <AppText variant="caption" tone="subtle">
        {t('profile.version', { version: Constants.expoConfig?.version ?? '0.0.0' })}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  flex: { flex: 1, gap: space.xxs },
});
