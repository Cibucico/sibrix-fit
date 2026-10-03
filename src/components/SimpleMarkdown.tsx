import { StyleSheet, View } from 'react-native';

import { space } from '../theme/tokens';
import { AppText } from './AppText';

/**
 * Renders the small Markdown subset used in lessons: paragraphs, **bold**,
 * "- " bullet lists and "1. " numbered lists. No HTML, no links.
 */
export function SimpleMarkdown({ source }: { source: string }) {
  const blocks = source.split(/\n{2,}/);
  return (
    <View style={styles.container}>
      {blocks.map((block, b) => {
        const lines = block.split('\n');
        const isList = lines.every((l) => /^(- |\d+\. )/.test(l));
        if (isList) {
          return (
            <View key={b} style={styles.list}>
              {lines.map((line, i) => {
                const numbered = /^(\d+)\. /.exec(line);
                const marker = numbered ? `${numbered[1]}.` : '•';
                const text = line.replace(/^(- |\d+\. )/, '');
                return (
                  <View key={i} style={styles.item}>
                    <AppText tone="accent" style={styles.marker}>
                      {marker}
                    </AppText>
                    <AppText style={styles.flex}>
                      <Inline text={text} />
                    </AppText>
                  </View>
                );
              })}
            </View>
          );
        }
        return (
          <AppText key={b}>
            <Inline text={lines.join(' ')} />
          </AppText>
        );
      })}
    </View>
  );
}

function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith('**') && part.endsWith('**') ? (
          <AppText key={i} variant="bodyStrong">
            {part.slice(2, -2)}
          </AppText>
        ) : (
          part
        ),
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: { gap: space.md },
  list: { gap: space.sm },
  item: { flexDirection: 'row', gap: space.sm },
  marker: { minWidth: 20 },
  flex: { flex: 1 },
});
