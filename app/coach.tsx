import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '../src/components/AppText';
import { PressableScale } from '../src/components/PressableScale';
import { useDb } from '../src/db/DbProvider';
import { qk } from '../src/db/queries';
import { listRecords } from '../src/db/records';
import { useSyncStore } from '../src/db/sync/SyncProvider';
import { askCoach, CoachError, type CoachErrorKind } from '../src/features/coach/api';
import { colors, radius, space, touch } from '../src/theme/tokens';

type Bubble = { key: string; role: 'user' | 'assistant'; content: string };

const PROBLEM_TEXT = {
  offline: 'coach.needsOnline',
  dailyLimit: 'coach.dailyLimit',
  notConfigured: 'coach.notConfigured',
  busy: 'coach.busy',
  error: 'coach.error',
} as const satisfies Record<CoachErrorKind, string>;

export default function CoachScreen() {
  const { t } = useTranslation();
  const db = useDb();
  const status = useSyncStore((s) => s.status);
  const requestSync = useSyncStore((s) => s.request);
  const [input, setInput] = useState('');
  const [local, setLocal] = useState<Bubble[]>([]);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<CoachErrorKind | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);

  // Messages already saved by the coach (pulled by sync), oldest first.
  const { data: saved = [] } = useQuery({
    queryKey: [...qk.user, 'coach'],
    queryFn: async () =>
      (await listRecords(db, 'coach_messages'))
        .map((r) => ({ key: r.id, role: r.data.role, content: r.data.content, at: r.data.created_at }))
        .sort((a, b) => a.at.localeCompare(b.at)),
  });
  // This session's messages that sync hasn't brought back yet.
  const savedKeys = new Set(saved.map((m) => `${m.role}:${m.content}`));
  const bubbles: Bubble[] = [...saved, ...local.filter((m) => !savedKeys.has(`${m.role}:${m.content}`))];

  const offline = status === 'offline' || status === 'disabled';

  const send = async () => {
    const message = input.trim();
    if (!message || sending) return;
    setInput('');
    setProblem(null);
    setSending(true);
    setLocal((l) => [...l, { key: `u${Date.now()}`, role: 'user', content: message }]);
    try {
      const res = await askCoach(message);
      setLocal((l) => [...l, { key: `a${Date.now()}`, role: 'assistant', content: res.reply }]);
      setRemaining(res.remaining);
      requestSync();
    } catch (e) {
      setProblem(e instanceof CoachError ? e.kind : 'error');
      setLocal((l) => l.slice(0, -1));
      setInput(message);
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <PressableScale accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={() => router.back()} style={styles.iconButton}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </PressableScale>
          <AppText variant="heading" accessibilityRole="header" style={styles.flex}>
            {t('coach.title')}
          </AppText>
        </View>
        <View style={styles.disclaimer}>
          <Ionicons name="medkit-outline" size={18} color={colors.warning} />
          <AppText variant="caption" style={styles.flex}>
            {t('coach.disclaimer')}
          </AppText>
        </View>

        <ScrollView style={styles.flex} contentContainerStyle={styles.thread}>
          {bubbles.length === 0 ? <AppText tone="muted">{t('coach.empty')}</AppText> : null}
          {bubbles.map((b) => (
            <View
              key={b.key}
              style={[styles.bubble, b.role === 'user' ? styles.mine : styles.theirs]}
              accessible
              accessibilityLabel={`${b.role === 'user' ? t('coach.you') : t('coach.coach')}: ${b.content}`}
            >
              <AppText tone={b.role === 'user' ? 'onAccent' : 'default'}>{b.content}</AppText>
            </View>
          ))}
          {sending ? (
            <AppText variant="caption" tone="muted" accessibilityLiveRegion="polite">
              {t('coach.thinking')}
            </AppText>
          ) : null}
        </ScrollView>

        {problem || offline ? (
          <AppText tone="warning" style={styles.notice} accessibilityRole="alert">
            {offline || problem === 'offline' ? t('coach.needsOnline') : t(PROBLEM_TEXT[problem ?? 'error'])}
          </AppText>
        ) : remaining !== null ? (
          <AppText variant="caption" tone="muted" style={styles.notice}>
            {t('coach.remaining', { count: remaining })}
          </AppText>
        ) : null}

        <View style={styles.composer}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={t('coach.placeholder')}
            placeholderTextColor={colors.textSubtle}
            accessibilityLabel={t('coach.inputLabel')}
            editable={!offline}
            multiline
            maxLength={1000}
            style={styles.input}
          />
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={t('coach.send')}
            disabled={!input.trim() || sending || offline}
            onPress={() => void send()}
            style={styles.send}
          >
            <Ionicons name="send" size={22} color={colors.onAccent} />
          </PressableScale>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.sm },
  iconButton: { width: touch.minTarget, alignItems: 'center', justifyContent: 'center' },
  disclaimer: {
    flexDirection: 'row',
    gap: space.sm,
    alignItems: 'center',
    marginHorizontal: space.lg,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.warningSoft,
  },
  thread: { padding: space.lg, gap: space.md },
  bubble: { maxWidth: '85%', padding: space.md, borderRadius: radius.lg },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.accent },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.surfaceRaised },
  notice: { paddingHorizontal: space.lg, paddingBottom: space.xs },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    padding: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    minHeight: touch.minTarget,
    maxHeight: 140,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 17,
  },
  send: {
    width: touch.minTarget + 4,
    height: touch.minTarget + 4,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
