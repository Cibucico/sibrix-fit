import { useVideoPlayer, VideoView } from 'expo-video';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { colors, radius } from '../../theme/tokens';

/** A licensed exercise clip: muted, looping, no controls — it plays like the animated coach. */
export function ExerciseVideo({ url, name, height }: { url: string; name: string; height: number }) {
  const { t } = useTranslation();
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  return (
    <View style={[styles.frame, { height }]} accessible accessibilityRole="image" accessibilityLabel={t('demo.videoLabel', { name })}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface },
});
