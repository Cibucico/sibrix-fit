import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { ContentSnapshotSchema } from '../lib/schemas/content';
import { colors, space } from '../theme/tokens';
import { ensureContent } from './content';
import snapshotJson from './content-snapshot.json';
import { openAppDb } from './expoDb';
import type { Db } from './types';

const DbContext = createContext<Db | null>(null);

export function useDb(): Db {
  const db = useContext(DbContext);
  if (!db) throw new Error('useDb must be used inside <DbProvider>');
  return db;
}

/** Opens + migrates SQLite and loads the bundled content before rendering the app. */
export function DbProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [db, setDb] = useState<Db | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const opened = await openAppDb();
      await ensureContent(opened, ContentSnapshotSchema.parse(snapshotJson));
      if (!cancelled) setDb(opened);
    })().catch((e: unknown) => {
      console.error('Database failed to open', e);
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (db) return <DbContext.Provider value={db}>{children}</DbContext.Provider>;

  return (
    <View style={styles.center}>
      {failed ? (
        <>
          <AppText tone="muted" style={styles.text}>
            {t('common.error')}
          </AppText>
          <Button
            label={t('common.retry')}
            onPress={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
          />
        </>
      ) : (
        <ActivityIndicator color={colors.accent} accessibilityLabel={t('common.loading')} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.lg,
    padding: space.xl,
    backgroundColor: colors.bg,
  },
  text: { textAlign: 'center' },
});
