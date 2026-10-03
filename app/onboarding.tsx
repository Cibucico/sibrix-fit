import Ionicons from '@expo/vector-icons/Ionicons';
import { randomUUID } from 'expo-crypto';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeInRight } from 'react-native-reanimated';

import { AppText } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { Card } from '../src/components/Card';
import { OptionCard } from '../src/components/OptionCard';
import { PressableScale } from '../src/components/PressableScale';
import { ProgressBar } from '../src/components/ProgressBar';
import { Screen } from '../src/components/Screen';
import { YesNo } from '../src/components/YesNo';
import { useProgrammes } from '../src/db/queries';
import {
  EQUIPMENT_CHOICES,
  expandEquipment,
  parqComplete,
  parqFlagged,
  planOnboardingWrites,
  recommendProgramme,
} from '../src/features/onboarding/logic';
import { canContinue, QUESTION_STEPS, type Step, STEPS } from '../src/features/onboarding/steps';
import { useOnboarding } from '../src/features/onboarding/store';
import { useSaveRecords } from '../src/features/profile/hooks';
import { LANGUAGES, setLanguage } from '../src/i18n';
import { toggle } from '../src/features/library/filters';
import { LEVELS } from '../src/lib/schemas/content';
import { GOALS, INJURY_AREAS, PARQ_QUESTIONS, SESSION_MINUTES } from '../src/lib/schemas/user';
import { feedback } from '../src/theme/feedback';
import { colors, radius, space, touch } from '../src/theme/tokens';

const DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 7] as const;

export default function OnboardingScreen() {
  const { t } = useTranslation();
  const draft = useOnboarding();
  const { update } = draft;
  const [step, setStep] = useState<Step>('welcome');
  const [declined, setDeclined] = useState(false);
  const save = useSaveRecords();
  const { data: programmes = [] } = useProgrammes();

  const index = STEPS.indexOf(step);
  const questionIndex = QUESTION_STEPS.indexOf(step);
  const ok = canContinue(step, draft);

  const programme = useMemo(
    () =>
      draft.level && draft.session_minutes
        ? recommendProgramme(
            {
              level: draft.level,
              equipment: expandEquipment(draft.equipment),
              session_minutes: draft.session_minutes,
            },
            programmes,
          )
        : null,
    [draft.level, draft.session_minutes, draft.equipment, programmes],
  );

  const goBack = () => {
    if (declined) {
      setDeclined(false);
      return true;
    }
    if (index <= 0 || step === 'done') return false;
    setStep(STEPS[index - 1]!);
    return true;
  };

  // Android hardware back walks back through the questions.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', goBack);
    return () => sub.remove();
  });

  const next = () => {
    if (!ok) return;
    feedback('tap');
    setStep(STEPS[index + 1] ?? 'done');
  };

  const finish = async (consented: boolean) => {
    const { language, goal, level, days_per_week, session_minutes } = draft;
    if (!language || !goal || !level || !days_per_week || !session_minutes) return;
    if (consented && !parqComplete(draft.parq)) return;
    const writes = planOnboardingWrites({
      answers: {
        language,
        goal,
        level,
        equipment: draft.equipment,
        days_per_week,
        session_minutes,
        injuries: draft.injuries,
        injury_notes: draft.injury_notes,
        parq: parqComplete(draft.parq) ? draft.parq : null,
      },
      consented,
      programme,
      now: new Date(),
      newId: randomUUID,
    });
    await save.mutateAsync(writes);
    feedback('success');
    if (consented) {
      setStep('done');
    } else {
      useOnboarding.getState().reset();
      router.replace('/library');
    }
  };

  const header =
    questionIndex >= 0 ? (
      <View style={styles.header}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={goBack}
          style={styles.back}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </PressableScale>
        <ProgressBar
          value={(questionIndex + 1) / QUESTION_STEPS.length}
          label={t('common.stepOf', { current: questionIndex + 1, total: QUESTION_STEPS.length })}
        />
      </View>
    ) : null;

  const footer = (() => {
    if (step === 'welcome') {
      return <Button label={t('onboarding.welcome.start')} onPress={next} />;
    }
    if (step === 'done') {
      return (
        <Button
          label={t('onboarding.done.go')}
          onPress={() => {
            useOnboarding.getState().reset();
            router.replace('/today');
          }}
        />
      );
    }
    if (step === 'consent') {
      if (declined) {
        return (
          <Button
            variant="secondary"
            label={t('onboarding.consent.browseOnly')}
            loading={save.isPending}
            onPress={() => void finish(false)}
          />
        );
      }
      return (
        <>
          <Button
            label={t('onboarding.consent.agree')}
            disabled={!ok}
            loading={save.isPending}
            onPress={() => void finish(true)}
          />
          <Button
            variant="ghost"
            label={t('onboarding.consent.decline')}
            onPress={() => setDeclined(true)}
          />
        </>
      );
    }
    return <Button label={t('common.continue')} disabled={!ok} onPress={next} />;
  })();

  return (
    <Screen footer={footer}>
      {header}
      <Animated.View key={`${step}-${declined}`} entering={FadeInRight.duration(250)} style={styles.body}>
        {step === 'welcome' ? (
          <>
            <View style={styles.hero}>
              <Ionicons name="flash" size={64} color={colors.accent} />
            </View>
            <AppText variant="caption" tone="accent">
              {t('common.appName')}
            </AppText>
            <AppText variant="display" accessibilityRole="header">
              {t('onboarding.welcome.title')}
            </AppText>
            <AppText tone="muted">{t('onboarding.welcome.body')}</AppText>
          </>
        ) : null}

        {step === 'language' ? (
          <Question title={t('onboarding.language.title')} hint={t('onboarding.language.hint')}>
            {LANGUAGES.map((lang) => (
              <OptionCard
                key={lang}
                label={t(`language.names.${lang}`)}
                selected={draft.language === lang}
                onPress={() => {
                  update({ language: lang });
                  setLanguage(lang);
                }}
              />
            ))}
            {draft.language && draft.language !== 'en' ? (
              <AppText variant="caption" tone="muted">
                {t('language.translationPending')}
              </AppText>
            ) : null}
          </Question>
        ) : null}

        {step === 'goal' ? (
          <Question title={t('onboarding.goal.title')}>
            {GOALS.map((g) => (
              <OptionCard
                key={g}
                label={t(`onboarding.goal.options.${g}`)}
                selected={draft.goal === g}
                onPress={() => update({ goal: g })}
              />
            ))}
          </Question>
        ) : null}

        {step === 'level' ? (
          <Question title={t('onboarding.level.title')}>
            {LEVELS.map((l) => (
              <OptionCard
                key={l}
                label={t(`onboarding.level.options.${l}`)}
                selected={draft.level === l}
                onPress={() => update({ level: l })}
              />
            ))}
          </Question>
        ) : null}

        {step === 'equipment' ? (
          <Question title={t('onboarding.equipment.title')} hint={t('onboarding.equipment.hint')}>
            {EQUIPMENT_CHOICES.map((e) => (
              <OptionCard
                key={e}
                kind="checkbox"
                label={t(`onboarding.equipment.options.${e}`)}
                selected={draft.equipment.includes(e)}
                onPress={() => update({ equipment: toggle(draft.equipment, e) })}
              />
            ))}
          </Question>
        ) : null}

        {step === 'days' ? (
          <Question title={t('onboarding.days.title')} hint={t('onboarding.days.hint')}>
            <View style={styles.grid}>
              {DAY_OPTIONS.map((n) => (
                <NumberTile
                  key={n}
                  value={n}
                  label={t('onboarding.days.value', { count: n })}
                  selected={draft.days_per_week === n}
                  onPress={() => update({ days_per_week: n })}
                />
              ))}
            </View>
          </Question>
        ) : null}

        {step === 'minutes' ? (
          <Question title={t('onboarding.minutes.title')}>
            {SESSION_MINUTES.map((m) => (
              <OptionCard
                key={m}
                label={t('common.minutes', { count: m })}
                selected={draft.session_minutes === m}
                onPress={() => update({ session_minutes: m })}
              />
            ))}
          </Question>
        ) : null}

        {step === 'injuries' ? (
          <Question title={t('onboarding.injuries.title')} hint={t('onboarding.injuries.hint')}>
            <OptionCard
              kind="checkbox"
              label={t('onboarding.injuries.none')}
              selected={draft.injuries.length === 0}
              onPress={() => update({ injuries: [] })}
            />
            {INJURY_AREAS.map((area) => (
              <OptionCard
                key={area}
                kind="checkbox"
                label={t(`onboarding.injuries.options.${area}`)}
                selected={draft.injuries.includes(area)}
                onPress={() => update({ injuries: toggle(draft.injuries, area) })}
              />
            ))}
            <AppText variant="label" tone="muted">
              {t('onboarding.injuries.notesLabel')}
            </AppText>
            <TextInput
              value={draft.injury_notes}
              onChangeText={(injury_notes) => update({ injury_notes })}
              placeholder={t('onboarding.injuries.notesPlaceholder')}
              placeholderTextColor={colors.textSubtle}
              accessibilityLabel={t('onboarding.injuries.notesLabel')}
              maxLength={500}
              multiline
              style={styles.notes}
            />
          </Question>
        ) : null}

        {step === 'health' ? (
          <Question title={t('onboarding.health.title')} hint={t('onboarding.health.body')}>
            {PARQ_QUESTIONS.map((q) => (
              <YesNo
                key={q}
                question={t(`onboarding.health.questions.${q}`)}
                value={draft.parq[q]}
                onChange={(v) =>
                  update({
                    parq: { ...draft.parq, [q]: v },
                    // A changed answer needs a fresh acknowledgement.
                    parqAcknowledged: false,
                  })
                }
              />
            ))}
            {parqFlagged(draft.parq) ? (
              <Card style={styles.warning}>
                <AppText variant="heading" tone="warning" accessibilityRole="alert">
                  {t('onboarding.health.flaggedTitle')}
                </AppText>
                <AppText>{t('onboarding.health.flaggedBody')}</AppText>
                <OptionCard
                  kind="checkbox"
                  label={t('onboarding.health.flaggedAck')}
                  selected={draft.parqAcknowledged}
                  onPress={() => update({ parqAcknowledged: !draft.parqAcknowledged })}
                />
              </Card>
            ) : null}
            {!parqComplete(draft.parq) ? (
              <AppText variant="caption" tone="muted">
                {t('onboarding.health.answerAll')}
              </AppText>
            ) : null}
          </Question>
        ) : null}

        {step === 'disclaimer' ? (
          <Question title={t('onboarding.disclaimer.title')}>
            <Card>
              <AppText>{t('onboarding.disclaimer.body')}</AppText>
            </Card>
            <OptionCard
              kind="checkbox"
              label={t('onboarding.disclaimer.accept')}
              selected={draft.disclaimerAccepted}
              onPress={() => update({ disclaimerAccepted: !draft.disclaimerAccepted })}
            />
          </Question>
        ) : null}

        {step === 'consent' && !declined ? (
          <Question title={t('onboarding.consent.title')}>
            <Card>
              <AppText>{t('onboarding.consent.body')}</AppText>
            </Card>
            <OptionCard
              kind="checkbox"
              label={t('onboarding.consent.accept')}
              selected={draft.consentChecked}
              onPress={() => update({ consentChecked: !draft.consentChecked })}
            />
            {save.isError ? (
              <AppText tone="danger" accessibilityRole="alert">
                {t('common.error')}
              </AppText>
            ) : null}
          </Question>
        ) : null}

        {step === 'consent' && declined ? (
          <Question title={t('onboarding.consent.declinedTitle')}>
            <AppText tone="muted">{t('onboarding.consent.declinedBody')}</AppText>
          </Question>
        ) : null}

        {step === 'done' ? (
          <>
            <View style={styles.hero}>
              <Ionicons name="checkmark-circle" size={72} color={colors.accent} />
            </View>
            <AppText variant="display" accessibilityRole="header">
              {t('onboarding.done.title')}
            </AppText>
            <AppText tone="muted">{t('onboarding.done.body')}</AppText>
            {programme ? (
              <Card>
                <AppText variant="caption" tone="accent">
                  {t('onboarding.done.programme')}
                </AppText>
                <AppText variant="heading">{programme.name}</AppText>
                <AppText tone="muted">{programme.description}</AppText>
                <AppText variant="label">
                  {t('onboarding.done.summary', {
                    days: programme.days_per_week,
                    minutes: programme.session_minutes,
                    weeks: programme.weeks,
                  })}
                </AppText>
              </Card>
            ) : null}
          </>
        ) : null}
      </Animated.View>
    </Screen>
  );
}

function Question({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={styles.question}>
      <AppText variant="title" accessibilityRole="header">
        {title}
      </AppText>
      {hint ? <AppText tone="muted">{hint}</AppText> : null}
      <View style={styles.options}>{children}</View>
    </View>
  );
}

function NumberTile({
  value,
  label,
  selected,
  onPress,
}: {
  value: number;
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityLabel={label}
      aria-checked={selected}
      haptic="select"
      onPress={onPress}
      style={[styles.tile, selected && styles.tileSelected]}
    >
      <AppText variant="title" tone={selected ? 'onAccent' : 'default'}>
        {value}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  back: {
    width: touch.minTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  body: { gap: space.lg },
  hero: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: space.xxl,
  },
  question: { gap: space.md },
  options: { gap: space.sm, marginTop: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: {
    width: 72,
    height: 72,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  notes: {
    minHeight: 96,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 17,
    textAlignVertical: 'top',
  },
  warning: { backgroundColor: colors.warningSoft, borderColor: colors.warning },
});
