import {Platform} from 'react-native';
import {isRunningInExpoGo} from 'expo';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {API_URL, getSupabase} from './supabase';
import {getNotificationSession} from './notification-session';

const storageKey = 'huslyg.daily-usage-push-token';
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(action: () => Promise<T>): Promise<T> {
  const result = queue.catch(() => undefined).then(action);
  queue = result;
  return result;
}
export const supportsDailyUsagePush = () => Platform.OS !== 'web' && !isRunningInExpoGo();

export async function dailyUsagePushRequest(action: 'enable' | 'disable' | 'status', pushToken: string, householdId?: string) {
  const client = await getSupabase();
  const {data: {session}} = await client.auth.getSession();
  if (!session) throw Error('Log ind igen.');
  const response = await fetch(`${API_URL}/api/eloverblik/usage`, {
    method: 'POST', headers: {'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}`},
    body: JSON.stringify({operation: 'daily-usage', action, pushToken, householdId}),
  });
  const body = await response.json();
  if (!response.ok) throw Error(body.error ?? 'Notifikationen kunne ikke gemmes.');
  return body as {enabled: boolean};
}

export async function savedDailyUsagePushToken() { return AsyncStorage.getItem(storageKey); }

export function registerDailyUsagePush(householdId: string, askPermission = true) {
  const owner = getNotificationSession();
  return serial(async () => {
  if (!owner || owner.householdId !== householdId) throw Error('Vælg husstanden igen.');
  if (!supportsDailyUsagePush()) throw Error('Virker kun i mobilappen.');
  const notifications = await import('expo-notifications');
  if (Platform.OS === 'android') await notifications.setNotificationChannelAsync('daily-usage', {name: 'Dagligt elforbrug', importance: notifications.AndroidImportance.DEFAULT});
  let permission = await notifications.getPermissionsAsync();
  if (!permission.granted && askPermission) permission = await notifications.requestPermissionsAsync();
  if (!permission.granted) throw Error('Tillad notifikationer i telefonens indstillinger.');
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) throw Error('Denne appversion mangler push-konfiguration.');
  const token = (await notifications.getExpoPushTokenAsync({projectId})).data;
  if (getNotificationSession() !== owner) throw Error('Din aktive husstand er ændret. Prøv igen.');
  const old = await savedDailyUsagePushToken();
  if (old && old !== token) await dailyUsagePushRequest('disable', old);
  // Persist before enabling, so logout can always find and revoke this device.
  await AsyncStorage.setItem(storageKey, token);
  if (getNotificationSession() !== owner) throw Error('Din aktive husstand er ændret. Prøv igen.');
  const result = await dailyUsagePushRequest('enable', token, householdId);
  if (getNotificationSession() !== owner) {
    await dailyUsagePushRequest('disable', token);
    throw Error('Din aktive husstand er ændret. Prøv igen.');
  }
  return result;
  });
}

export function disableDailyUsagePush() { return serial(async () => {
  const token = await savedDailyUsagePushToken();
  if (token) {
    await dailyUsagePushRequest('disable', token);
    await AsyncStorage.removeItem(storageKey);
  }
}); }

/** Reconcile an existing opt-in without asking for permission on app startup. */
export async function refreshDailyUsagePush(householdId: string) {
  if (!supportsDailyUsagePush()) return;
  const token = await savedDailyUsagePushToken();
  if (!token) return;
  const status = await dailyUsagePushRequest('status', token, householdId);
  if (!status.enabled) return;
  const notifications = await import('expo-notifications');
  if (!(await notifications.getPermissionsAsync()).granted) { await disableDailyUsagePush(); return; }
  await registerDailyUsagePush(householdId, false);
}
