import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../src/components/AppText';
import { Card } from '../src/components/Card';
import { PressableScale } from '../src/components/PressableScale';
import { Screen } from '../src/components/Screen';
import { useSkillTree } from '../src/features/progress/hooks';
import { buildSkillTree, type SkillNodeView } from '../src/features/progress/skillTree';
import { colors, radius, space, touch } from '../src/theme/tokens';

export default function SkillsScreen() {
  const { t } = useTranslation();
  const { data } = useSkillTree();
  if (!data) return <Screen>{null}</Screen>;
  const trees = buildSkillTree(data);

  return (
    <Screen>
      <PressableScale accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={() => router.back()} style={styles.back}>
        <Ionicons name="arrow-back" size={24} color={colors.text} />
      </PressableScale>
      <AppText variant="title" accessibilityRole="header">
        {t('skills.title')}
      </AppText>
      <AppText tone="muted">{t('skills.subtitle')}</AppText>
      {trees.map((tree) => (
        <Card key={tree.pattern}>
          <AppText variant="heading" accessibilityRole="header">
            {t(`filters.pattern.${tree.pattern}`)}
          </AppText>
          {tree.nodes.map((node) => (
            <Node key={node.exercise.id} node={node} />
          ))}
        </Card>
      ))}
    </Screen>
  );
}

function Node({ node }: { node: SkillNodeView }) {
  const { t } = useTranslation();
  const status = node.unlocked ? t(`skills.levels.${node.level}`) : t('skills.locked');
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={t('skills.nodeLabel', { name: node.exercise.name, status })}
      onPress={() => router.push({ pathname: '/exercise/[slug]', params: { slug: node.exercise.slug } })}
      style={[styles.node, { marginLeft: Math.min(node.depth, 4) * space.md }]}
    >
      <Ionicons
        name={node.unlocked ? (node.level === 3 ? 'trophy' : 'ellipse') : 'lock-closed'}
        size={20}
        color={node.unlocked ? colors.accent : colors.textSubtle}
      />
      <View style={styles.flex}>
        <AppText variant="bodyStrong" tone={node.unlocked ? 'default' : 'subtle'}>
          {node.exercise.name}
        </AppText>
        <AppText variant="caption" tone="muted">
          {status}
        </AppText>
      </View>
      <View style={styles.dots}>
        {[1, 2, 3].map((l) => (
          <View key={l} style={[styles.dot, node.level >= l && styles.dotOn]} />
        ))}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  back: { width: touch.minTarget, alignItems: 'center', justifyContent: 'center' },
  node: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
  },
  flex: { flex: 1 },
  dots: { flexDirection: 'row', gap: space.xs },
  dot: { width: 10, height: 10, borderRadius: radius.pill, backgroundColor: colors.border },
  dotOn: { backgroundColor: colors.accent },
});
