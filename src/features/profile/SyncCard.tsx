import { useTranslation } from 'react-i18next';

import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { useSyncStore } from '../../db/sync/SyncProvider';

export function SyncCard() {
  const { t, i18n } = useTranslation();
  const { status, pending, lastSyncedAt, request } = useSyncStore();
  if (status === 'disabled') return null;

  const when = lastSyncedAt
    ? t('profile.lastSynced', {
        time: new Date(lastSyncedAt).toLocaleTimeString(i18n.language, {
          hour: '2-digit',
          minute: '2-digit',
        }),
      })
    : t('profile.neverSynced');

  return (
    <Card>
      <AppText variant="heading">{t('profile.sync')}</AppText>
      <AppText tone="muted" accessibilityLiveRegion="polite">
        {status === 'syncing' ? t('network.syncing') : when}
      </AppText>
      {pending > 0 ? (
        <AppText variant="caption" tone="warning">
          {t('network.pending', { count: pending })}
        </AppText>
      ) : null}
      {status === 'error' ? (
        <AppText variant="caption" tone="danger">
          {t('common.error')}
        </AppText>
      ) : null}
      <Button
        variant="secondary"
        label={t('profile.syncNow')}
        loading={status === 'syncing'}
        disabled={status === 'offline'}
        onPress={request}
      />
    </Card>
  );
}
