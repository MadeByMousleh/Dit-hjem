import {useRef, useState} from 'react';
import {StyleSheet, TextInput, View} from 'react-native';
import {AppText as Text} from './AppText';
import {HapticPressable as Pressable} from './HapticPressable';
import {useHouseholdSession} from '../hooks/useHouseholdSession';
import {colors} from '../styles/theme';

/** Normal Supabase password authentication; no embedded credentials or special access. */
export function PasswordSignIn({onBack}: {onBack: () => void}) {
  const auth = useHouseholdSession();
  const [password, setPassword] = useState('');
  const passwordInput = useRef<TextInput>(null);
  const submit = async () => {
    if (await auth.authenticateWithPassword(password)) setPassword('');
  };
  return <View>
    <Text style={s.label}>E-mail</Text>
    <TextInput accessibilityLabel="E-mail" autoComplete="email" textContentType="username" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} editable={!auth.authLoading} value={auth.email} onChangeText={auth.setEmail} placeholder="Din e-mail" placeholderTextColor={colors.muted} style={s.input} returnKeyType="next" onSubmitEditing={() => passwordInput.current?.focus()} />
    <Text style={s.label}>Adgangskode</Text>
    <TextInput ref={passwordInput} accessibilityLabel="Adgangskode" autoComplete="current-password" textContentType="password" secureTextEntry autoCapitalize="none" autoCorrect={false} editable={!auth.authLoading} value={password} onChangeText={setPassword} placeholder="Din adgangskode" placeholderTextColor={colors.muted} style={s.input} returnKeyType="go" onSubmitEditing={() => void submit()} />
    <Pressable accessibilityRole="button" disabled={auth.authLoading || !auth.email.trim() || !password} onPress={() => void submit()} style={[s.button, (auth.authLoading || !auth.email.trim() || !password) && s.disabled]}><Text style={s.buttonText}>{auth.authLoading ? 'Logger ind…' : 'Log ind med adgangskode'}</Text></Pressable>
    <Pressable accessibilityRole="button" disabled={auth.authLoading} onPress={() => {setPassword(''); onBack();}} style={s.back}><Text style={s.backText}>Brug loginmail i stedet</Text></Pressable>
  </View>;
}
const s = StyleSheet.create({
  label: {fontFamily:'Nunito_700Bold',fontSize:12,color:colors.ink,marginTop:18},
  input: {fontFamily:'Nunito_500Medium',fontSize:16,minHeight:50,backgroundColor:colors.paper,borderWidth:1,borderColor:colors.line,borderRadius:12,paddingHorizontal:14,color:colors.ink,marginTop:8},
  button: {minHeight:48,borderRadius:24,backgroundColor:colors.primary,alignItems:'center',justifyContent:'center',marginTop:18,paddingHorizontal:12},
  disabled:{opacity:0.5},
  buttonText:{fontFamily:'Nunito_700Bold',fontSize:14,color:colors.white},
  back:{minHeight:48,justifyContent:'center',marginTop:8},
  backText:{fontFamily:'Nunito_500Medium',fontSize:12,color:colors.primary},
});
