import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Platform, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { Card } from '../src/components/Card';
import { PressableScale } from '../src/components/PressableScale';
import { Screen } from '../src/components/Screen';
import {
  type FoodItem,
  FoodError,
  lookupBarcode,
  scanPhoto,
  totals,
  useAddFood,
  useDeleteFood,
  useTodayFood,
} from '../src/features/food/api';
import { colors, radius, space, touch } from '../src/theme/tokens';

type Pending = { items: FoodItem[]; source: 'photo' | 'barcode' | 'manual'; note?: string; barcode?: string };

const kind = (e: unknown) => (e instanceof FoodError ? e.kind : 'error');

/** Food diary: snap a meal for an estimate, scan a barcode, or type it in. Estimates only, no targets. */
export default function FoodScreen() {
  const { t } = useTranslation();
  const { data: entries = [], isLoading } = useTodayFood();
  const add = useAddFood();
  const del = useDeleteFood();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [scanning, setScanning] = useState(false);
  const [code, setCode] = useState('');
  const [manual, setManual] = useState({ name: '', kcal: '' });
  const [permission, requestPermission] = useCameraPermissions();

  const day = totals(entries);

  const run = async (fn: () => Promise<Pending>) => {
    setError(null);
    setBusy(true);
    try {
      setPending(await fn());
    } catch (e) {
      setError(t(`food.error.${kind(e)}`));
    } finally {
      setBusy(false);
    }
  };

  const snap = async () => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], base64: true, quality: 0.5, allowsEditing: false };
    let res: ImagePicker.ImagePickerResult;
    if (Platform.OS === 'web') res = await ImagePicker.launchImageLibraryAsync(opts);
    else {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      res = perm.granted ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    }
    const asset = res.canceled ? null : res.assets[0];
    if (!asset?.base64) return;
    await run(async () => {
      const r = await scanPhoto(asset.base64!, asset.mimeType ?? 'image/jpeg');
      return { items: r.items, source: 'photo', note: r.note };
    });
  };

  const byBarcode = (value: string) =>
    run(async () => ({ items: [await lookupBarcode(value)], source: 'barcode', barcode: value }));

  const startScan = async () => {
    if (!permission?.granted && !(await requestPermission()).granted) {
      setError(t('food.error.camera'));
      return;
    }
    setScanning(true);
  };

  const save = () => {
    if (!pending) return;
    add.mutate({ items: pending.items, source: pending.source, barcode: pending.barcode }, { onSuccess: () => setPending(null) });
  };

  const scale = (i: number, grams: number) =>
    setPending((p) => {
      if (!p) return p;
      const it = p.items[i]!;
      const f = it.grams > 0 ? grams / it.grams : 1;
      const r = (v: number) => Math.round(v * f * 10) / 10;
      const items = p.items.map((x, j) => (j === i ? { ...x, grams, kcal: Math.round(x.kcal * f), protein_g: r(x.protein_g), carbs_g: r(x.carbs_g), fat_g: r(x.fat_g) } : x));
      return { ...p, items };
    });

  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        {t('food.title')}
      </AppText>

      <Card>
        <AppText variant="caption" tone="muted">
          {t('food.today')}
        </AppText>
        <AppText variant="display">{t('food.kcal', { value: Math.round(day.kcal) })}</AppText>
        <AppText tone="muted">{t('food.macros', { p: Math.round(day.protein_g), c: Math.round(day.carbs_g), f: Math.round(day.fat_g) })}</AppText>
      </Card>

      {scanning ? (
        <View style={styles.camera}>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
            onBarcodeScanned={(r) => {
              setScanning(false);
              setCode(r.data);
              void byBarcode(r.data);
            }}
          />
          <Button label={t('food.stopScan')} variant="secondary" style={styles.stop} onPress={() => setScanning(false)} />
        </View>
      ) : null}

      <View style={styles.actions}>
        <Action icon="camera" label={t('food.photo')} onPress={() => void snap()} />
        <Action icon="barcode" label={t('food.barcode')} onPress={() => void startScan()} />
      </View>
      <AppText variant="caption" tone="subtle">
        {t('food.photoPrivacy')}
      </AppText>

      <View style={styles.row}>
        <TextInput
          style={[styles.input, styles.flex]}
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          placeholder={t('food.barcodePlaceholder')}
          placeholderTextColor={colors.textSubtle}
          accessibilityLabel={t('food.barcodePlaceholder')}
        />
        <Button label={t('food.lookUp')} variant="secondary" disabled={code.length < 6} onPress={() => void byBarcode(code)} />
      </View>

      {busy ? <ActivityIndicator color={colors.accent} accessibilityLabel={t('food.working')} /> : null}
      {error ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}

      {pending ? (
        <Card style={styles.pending}>
          <AppText variant="heading">{t('food.check')}</AppText>
          {pending.items.map((it, i) => (
            <View key={`${it.name}-${i}`} style={styles.row}>
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{it.name}</AppText>
                <AppText variant="caption" tone="muted">
                  {t('food.itemLine', { kcal: Math.round(it.kcal), p: it.protein_g, c: it.carbs_g, f: it.fat_g })}
                </AppText>
              </View>
              <TextInput
                style={[styles.input, styles.grams]}
                defaultValue={String(Math.round(it.grams))}
                keyboardType="number-pad"
                onEndEditing={(e) => {
                  const g = Number(e.nativeEvent.text);
                  if (g > 0) scale(i, g);
                }}
                accessibilityLabel={t('food.grams', { name: it.name })}
              />
              <AppText variant="caption" tone="muted">
                {t('food.gramsUnit')}
              </AppText>
            </View>
          ))}
          {pending.note ? (
            <AppText variant="caption" tone="subtle">
              {pending.note}
            </AppText>
          ) : null}
          <AppText variant="caption" tone="subtle">
            {t('food.estimate')}
          </AppText>
          <View style={styles.row}>
            <Button label={t('food.discard')} variant="ghost" onPress={() => setPending(null)} />
            <Button label={t('food.save', { kcal: Math.round(totals(pending.items).kcal) })} loading={add.isPending} style={styles.flex} onPress={save} />
          </View>
        </Card>
      ) : null}

      <Card>
        <AppText variant="bodyStrong">{t('food.manual')}</AppText>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.flex]}
            value={manual.name}
            onChangeText={(name) => setManual((m) => ({ ...m, name }))}
            placeholder={t('food.name')}
            placeholderTextColor={colors.textSubtle}
            accessibilityLabel={t('food.name')}
          />
          <TextInput
            style={[styles.input, styles.grams]}
            value={manual.kcal}
            onChangeText={(kcal) => setManual((m) => ({ ...m, kcal: kcal.replace(/\D/g, '') }))}
            keyboardType="number-pad"
            placeholder={t('food.kcalUnit')}
            placeholderTextColor={colors.textSubtle}
            accessibilityLabel={t('food.kcalLabel')}
          />
        </View>
        <Button
          label={t('food.add')}
          variant="secondary"
          disabled={!manual.name.trim() || !manual.kcal}
          onPress={() =>
            add.mutate(
              { items: [{ name: manual.name.trim(), grams: 0, kcal: Number(manual.kcal), protein_g: 0, carbs_g: 0, fat_g: 0 }], source: 'manual' },
              { onSuccess: () => setManual({ name: '', kcal: '' }) },
            )
          }
        />
      </Card>

      <AppText variant="heading" accessibilityRole="header">
        {t('food.diary')}
      </AppText>
      {isLoading ? <ActivityIndicator color={colors.accent} /> : null}
      {!isLoading && entries.length === 0 ? <AppText tone="muted">{t('food.empty')}</AppText> : null}
      {entries.map((e) => (
        <View key={e.id} style={[styles.row, styles.entry]}>
          <Ionicons name={e.source === 'photo' ? 'camera' : e.source === 'barcode' ? 'barcode' : 'create'} size={18} color={colors.textSubtle} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong">{e.name}</AppText>
            <AppText variant="caption" tone="muted">
              {t('food.kcal', { value: Math.round(e.kcal) })}
              {e.grams ? ` · ${Math.round(e.grams)} g` : ''}
            </AppText>
          </View>
          <PressableScale accessibilityRole="button" accessibilityLabel={t('food.remove', { name: e.name })} onPress={() => del.mutate(e.id)} style={styles.icon}>
            <Ionicons name="trash-outline" size={20} color={colors.textMuted} />
          </PressableScale>
        </View>
      ))}
    </Screen>
  );
}

function Action({ icon, label, onPress }: { icon: 'camera' | 'barcode'; label: string; onPress: () => void }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.action}>
      <Ionicons name={icon} size={28} color={colors.onAccent} />
      <AppText variant="bodyStrong" tone="onAccent">
        {label}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: space.md },
  action: { flex: 1, alignItems: 'center', gap: space.xs, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.accent },
  camera: { height: 300, borderRadius: radius.lg, overflow: 'hidden', justifyContent: 'flex-end' },
  stop: { margin: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  input: {
    minHeight: touch.minTarget,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.md,
    color: colors.text,
    backgroundColor: colors.bg,
  },
  grams: { width: 72, textAlign: 'right' },
  pending: { borderColor: colors.accent },
  entry: { padding: space.md, borderRadius: radius.md, backgroundColor: colors.surface },
  icon: { minWidth: touch.minTarget, minHeight: touch.minTarget, alignItems: 'center', justifyContent: 'center' },
});
