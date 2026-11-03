import Ionicons from '@expo/vector-icons/Ionicons';
import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { Chip } from '../../src/components/Chip';
import { PressableScale } from '../../src/components/PressableScale';
import { Screen } from '../../src/components/Screen';
import { useExercises } from '../../src/db/queries';
import { ExerciseRow } from '../../src/features/library/ExerciseRow';
import {
  activeFilterCount,
  EMPTY_FILTERS,
  EQUIPMENT_GROUPS,
  filterExercises,
  type LibraryFilters,
  toggle,
} from '../../src/features/library/filters';
import { LEVELS, MUSCLE_GROUPS, PATTERNS } from '../../src/lib/schemas/content';
import { colors, radius, space, touch } from '../../src/theme/tokens';

export default function LibraryScreen() {
  const { t } = useTranslation();
  const { data: exercises = [] } = useExercises();
  const { muscle } = useLocalSearchParams<{ muscle?: string }>();
  const [filters, setFilters] = useState<LibraryFilters>(EMPTY_FILTERS);
  // Arriving from a Today focus-area tile: start filtered to that muscle.
  const [seenMuscle, setSeenMuscle] = useState<string | undefined>(undefined);
  if (muscle !== seenMuscle) {
    setSeenMuscle(muscle);
    const m = MUSCLE_GROUPS.find((g) => g === muscle);
    if (m) setFilters({ ...EMPTY_FILTERS, muscles: [m] });
  }
  const [showFilters, setShowFilters] = useState(false);

  const results = useMemo(() => filterExercises(exercises, filters), [exercises, filters]);
  const activeCount = activeFilterCount(filters);
  const set = (patch: Partial<LibraryFilters>) => setFilters((f) => ({ ...f, ...patch }));

  const filterPanel = (
    <View style={styles.panel}>
      {showFilters ? (
        <>
          <FilterGroup title={t('library.filterGroups.pattern')}>
            {PATTERNS.map((p) => (
              <Chip
                key={p}
                label={t(`filters.pattern.${p}`)}
                selected={filters.patterns.includes(p)}
                onToggle={() => set({ patterns: toggle(filters.patterns, p) })}
              />
            ))}
          </FilterGroup>
          <FilterGroup title={t('library.filterGroups.equipment')}>
            {EQUIPMENT_GROUPS.map((g) => (
              <Chip
                key={g}
                label={t(`filters.equipmentGroup.${g}`)}
                selected={filters.equipment.includes(g)}
                onToggle={() => set({ equipment: toggle(filters.equipment, g) })}
              />
            ))}
          </FilterGroup>
          <FilterGroup title={t('library.filterGroups.level')}>
            {LEVELS.map((l) => (
              <Chip
                key={l}
                label={t(`filters.level.${l}`)}
                selected={filters.levels.includes(l)}
                onToggle={() => set({ levels: toggle(filters.levels, l) })}
              />
            ))}
          </FilterGroup>
          <FilterGroup title={t('library.filterGroups.muscle')}>
            {MUSCLE_GROUPS.map((m) => (
              <Chip
                key={m}
                label={t(`filters.muscle.${m}`)}
                selected={filters.muscles.includes(m)}
                onToggle={() => set({ muscles: toggle(filters.muscles, m) })}
              />
            ))}
          </FilterGroup>
          {activeCount > 0 ? (
            <Button
              variant="secondary"
              label={t('library.clearFilters')}
              onPress={() => setFilters((f) => ({ ...EMPTY_FILTERS, query: f.query }))}
            />
          ) : null}
        </>
      ) : null}
      <AppText variant="caption" tone="muted" accessibilityLiveRegion="polite">
        {t('library.results', { count: results.length })}
      </AppText>
    </View>
  );

  return (
    <Screen scroll={false}>
      <View style={styles.header}>
        <AppText variant="title" accessibilityRole="header">
          {t('library.title')}
        </AppText>
        <View style={styles.searchRow}>
          <View style={styles.search}>
            <Ionicons name="search" size={20} color={colors.textMuted} />
            <TextInput
              value={filters.query}
              onChangeText={(query) => set({ query })}
              placeholder={t('library.searchPlaceholder')}
              placeholderTextColor={colors.textSubtle}
              accessibilityLabel={t('library.searchLabel')}
              style={styles.input}
              autoCorrect={false}
              returnKeyType="search"
            />
            {filters.query ? (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={t('library.clearSearch')}
                onPress={() => set({ query: '' })}
                style={styles.iconButton}
              >
                <Ionicons name="close-circle" size={20} color={colors.textMuted} />
              </PressableScale>
            ) : null}
          </View>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={showFilters ? t('library.hideFilters') : t('library.showFilters')}
            accessibilityState={{ expanded: showFilters }}
            onPress={() => setShowFilters((s) => !s)}
            style={[styles.filterButton, activeCount > 0 && styles.filterButtonActive]}
          >
            <Ionicons
              name="options"
              size={22}
              color={activeCount > 0 ? colors.onAccent : colors.text}
            />
            {activeCount > 0 ? (
              <AppText variant="label" tone="onAccent">
                {activeCount}
              </AppText>
            ) : null}
          </PressableScale>
        </View>
      </View>
      <FlashList
        data={results}
        keyExtractor={(e) => e.id}
        renderItem={({ item }) => <ExerciseRow exercise={item} />}
        ListHeaderComponent={filterPanel}
        ListEmptyComponent={
          <AppText tone="muted" style={styles.empty}>
            {t('library.empty')}
          </AppText>
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      />
    </Screen>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <AppText variant="label" tone="muted">
        {title}
      </AppText>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: space.lg, paddingTop: space.lg, gap: space.md },
  searchRow: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: touch.minTarget + 4,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: { flex: 1, color: colors.text, fontSize: 17, minHeight: touch.minTarget },
  iconButton: { minWidth: touch.minTarget, alignItems: 'center', justifyContent: 'center' },
  filterButton: {
    flexDirection: 'row',
    gap: space.xs,
    minWidth: touch.minTarget + 4,
    minHeight: touch.minTarget + 4,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterButtonActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  panel: { paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.lg },
  group: { gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  empty: { padding: space.xl, textAlign: 'center' },
});
