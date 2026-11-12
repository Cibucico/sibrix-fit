import Ionicons from '@expo/vector-icons/Ionicons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { Card } from '../../components/Card';
import { Chip } from '../../components/Chip';
import { colors, radius, space } from '../../theme/tokens';
import { type Angle, anglesFor, useFilmedAngles } from './videos';

function Player({ url, label }: { url: string; label: string }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  return (
    <View style={styles.frame} accessible accessibilityRole="image" accessibilityLabel={label}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls />
    </View>
  );
}

/** Real filmed clips per camera angle; angles not filmed yet say so. */
export function VideoSection({ slug, name }: { slug: string; name: string }) {
  const { t } = useTranslation();
  const { data: filmed = [], isLoading } = useFilmedAngles(slug);
  const angles = anglesFor(slug);
  const [picked, setPicked] = useState<Angle | null>(null);
  const angle = picked ?? filmed[0]?.angle ?? angles[0]!;
  const clip = filmed.find((f) => f.angle === angle);

  return (
    <Card>
      <View style={styles.head}>
        <Ionicons name="videocam" size={20} color={colors.accent} />
        <AppText variant="heading" accessibilityRole="header">
          {t('videos.title')}
        </AppText>
      </View>
      <View style={styles.chips}>
        {angles.map((a) => (
          <Chip key={a} label={t(`videos.angle.${a}`)} selected={a === angle} onToggle={() => setPicked(a)} />
        ))}
      </View>
      {clip ? (
        <Player key={clip.url} url={clip.url} label={t('videos.label', { name, angle: t(`videos.angle.${angle}`) })} />
      ) : (
        <View style={[styles.frame, styles.empty]}>
          <Ionicons name="film-outline" size={32} color={colors.textSubtle} />
          <AppText tone="muted" style={styles.center}>
            {isLoading ? t('videos.checking') : t('videos.soon')}
          </AppText>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  frame: { height: 220, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.bg },
  empty: { alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.lg },
  center: { textAlign: 'center' },
});
