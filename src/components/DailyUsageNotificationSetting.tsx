import {useEffect, useState} from 'react';
import {AppState} from 'react-native';
import {useHouseholdSession} from '../hooks/useHouseholdSession';
import {dailyUsagePushRequest, disableDailyUsagePush, registerDailyUsagePush, savedDailyUsagePushToken, supportsDailyUsagePush} from '../services/daily-usage-push';
import {SettingsRow} from './SettingsKit';
import {SettingSwitch} from './SettingSwitch';

export function DailyUsageNotificationSetting() {
  const {householdId, session} = useHouseholdSession();
  const [enabled, setEnabled] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const supported = supportsDailyUsagePush();
  useEffect(() => {
    let alive = true;
    setEnabled(false); setError('');
    const refresh = async () => {
      if (!supported || !householdId) return;
      try {
        const token = await savedDailyUsagePushToken();
        const status = token ? await dailyUsagePushRequest('status', token, householdId) : {enabled: false};
        if (alive) { setEnabled(status.enabled); setError(''); }
      } catch { if (alive) setError('Indstillingen kunne ikke hentes. Prøv igen.'); }
    };
    void refresh();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    return () => { alive = false; listener.remove(); };
  }, [householdId, session?.user.id, supported]);
  return <SettingsRow first icon="bar-chart-2" title="Dagligt elforbrug"
    note={!supported ? 'Virker kun i mobilappen' : error || (enabled ? 'Besked, når en ny dags forbrug er klar – også når appen er lukket. Dato og kWh vises på låseskærmen.' : 'Slå til for at få dato og kWh, når nye målinger er klar.')}
    noteTone={error ? 'error' : 'muted'} busy={busy}
    right={<SettingSwitch checked={enabled} busy={busy} />}
    onPress={!supported || !householdId ? undefined : async () => {
      setBusy(true); setError('');
      try {
        if (enabled) { await disableDailyUsagePush(); setEnabled(false); }
        else { const result = await registerDailyUsagePush(householdId); setEnabled(result.enabled); }
      } catch (e) { setError(e instanceof Error ? e.message : 'Prøv igen.'); }
      finally { setBusy(false); }
    }} />;
}
