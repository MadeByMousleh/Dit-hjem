import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';
import { AppText as Text } from './AppText';
import { AppIcon } from './AppIcon';
import { HapticPressable as Pressable } from './HapticPressable';
import { BottomSheet, kit } from './SettingsKit';
import { colors } from '../styles/theme';
import { resolveAddress, searchAddresses, type AddressSuggestion } from '../addresses';

// Search on its own. The saved address only changes when a complete address is chosen,
// so closing the sheet halfway never loses the address you already have.
export function AddressSheet({ visible, current, onChoose, onClose }: { visible: boolean; current: string; onChoose: (suggestion: AddressSuggestion) => Promise<void> | void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AddressSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [choosing, setChoosing] = useState('');
  const [error, setError] = useState('');
  const [hint, setHint] = useState('');
  const input = useRef<TextInput>(null);

  useEffect(() => { if (visible) { setQuery(''); setResults([]); setError(''); setHint(''); setChoosing(''); } }, [visible]);
  useEffect(() => {
    if (query.trim().length < 3) { setResults([]); setSearching(false); return; }
    let active = true;
    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(() => {
      searchAddresses(query, controller.signal)
        .then(found => { if (active) { setResults(found); setError(''); } })
        .catch(() => { if (active) { setResults([]); setError('Vi kunne ikke søge lige nu. Tjek din forbindelse og prøv igen.'); } })
        .finally(() => { if (active) setSearching(false); });
    }, 200);
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [query]);

  async function pick(suggestion: AddressSuggestion) {
    // A road or an entrance: narrow the search instead of saving a half address.
    if (suggestion.searchText) {
      setQuery(suggestion.searchText);
      setHint(suggestion.refinement === 'unit' ? 'Vælg etage og dør.' : 'Skriv husnummeret.');
      input.current?.focus();
      return;
    }
    setChoosing(suggestion.id); setError('');
    try {
      const full = suggestion.x === undefined || suggestion.y === undefined ? await resolveAddress(suggestion.id, suggestion.text) : suggestion;
      await onChoose(full);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Adressen kunne ikke vælges. Prøv igen.');
    } finally { setChoosing(''); }
  }

  return <BottomSheet visible={visible} icon="map-pin" title="Din adresse" onClose={onClose}>
    <Text style={kit.hint}>Vi bruger adressen til at finde dit netselskab, din affaldskalender og dit hus.</Text>
    <View style={kit.inputBox}>
      <AppIcon name="search" size={18} color={colors.muted} />
      <TextInput ref={input} autoFocus accessibilityLabel="Søg efter din adresse" autoComplete="street-address" textContentType="fullStreetAddress" autoCorrect={false}
        placeholder="Vej og husnummer" placeholderTextColor={colors.muted} value={query} onChangeText={value => { setQuery(value); setHint(''); }} returnKeyType="search" style={kit.input} />
      {searching ? <ActivityIndicator size="small" color={colors.muted} /> : query ? <Pressable accessibilityRole="button" accessibilityLabel="Ryd søgning" onPress={() => { setQuery(''); input.current?.focus(); }} hitSlop={10} style={s.clear}><AppIcon name="x" size={17} color={colors.muted} /></Pressable> : null}
    </View>
    {hint ? <Text style={kit.hint}>{hint}</Text> : null}
    {error ? <Text accessibilityRole="alert" style={kit.error}>{error}</Text> : null}

    {results.length ? <View style={kit.group}>{results.map((suggestion, index) => <Pressable key={suggestion.id} accessibilityRole="button" accessibilityLabel={`${suggestion.searchText ? 'Søg videre i' : 'Vælg'} ${suggestion.text}`}
      disabled={!!choosing} onPress={() => void pick(suggestion)} style={[s.result, index > 0 && kit.rowLine]}>
      <AppIcon name="map-pin" size={17} color={colors.muted} />
      <Text style={s.resultText}>{suggestion.text}</Text>
      {choosing === suggestion.id ? <ActivityIndicator size="small" color={colors.primary} /> : <AppIcon name={suggestion.searchText ? 'chevron-right' : 'check'} size={17} color={suggestion.searchText ? colors.muted : colors.primary} />}
    </Pressable>)}</View>
      : query.trim().length >= 3 && !searching && !error ? <Text style={kit.hint}>Ingen adresser fundet. Prøv med vejnavn, husnummer og postnummer.</Text>
      : current && !query ? <View style={s.current}>
        <Text style={s.currentLabel}>Din adresse nu</Text>
        <Text style={s.currentText}>{current}</Text>
      </View> : null}
  </BottomSheet>;
}

const s = StyleSheet.create({
  clear: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  result: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  resultText: { flex: 1, fontFamily: 'Nunito_600SemiBold', fontSize: 15, lineHeight: 21, color: colors.ink },
  current: { backgroundColor: colors.white, borderRadius: 16, padding: 16, gap: 2 },
  currentLabel: { fontFamily: 'Nunito_600SemiBold', fontSize: 13, color: colors.muted },
  currentText: { fontFamily: 'Nunito_700Bold', fontSize: 16, lineHeight: 22, color: colors.ink },
});
