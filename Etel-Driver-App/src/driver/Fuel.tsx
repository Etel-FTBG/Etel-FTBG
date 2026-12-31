import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, useLanguage } from '../i18n';
import { useCalendar } from '../calendar/calendarSetting';
import { boot } from '../api/client';
import { money, tripTime } from '../statement/statementLogic';
import { useTheme } from '../theme/ThemeContext';
import { Gold, Say } from './Bits';
import { addFuelOnce, removeFuelOnce } from './moneyActions';
import { amountOf, FuelLog, fuelProblem } from './moneyLogic';
import { Card, Field, Line, Note, PageProps, Section, styles, Wait } from './MoneyParts';
import { useLoad, useSend } from './useMoney';

interface Summary { fuel_cost: number; liters_bought: number; real_cost_per_km: number | null; using_real_rate: boolean }

// "Fuel log": what fuel costs. Only for the driver; it changes no price.
export default function Fuel({ user, onBusy }: Pick<PageProps, 'user' | 'onBusy'>) {
  const { p } = useTheme();
  const { t, lang } = useLanguage();
  const cal = useCalendar();
  const list = useLoad(user, 'fuel', () => boot<{ logs: FuelLog[] }>('driver_list_fuel_logs', {}));
  const sum = useLoad(user, 'fuelsum', () => boot<Summary>('driver_get_fuel_summary', { period: 'month' }));
  const { busy, say, setSay, ask, run } = useSend(onBusy);
  const [liters, setLiters] = useState('');
  const [cost, setCost] = useState('');
  const [km, setKm] = useState('');
  const again = () => Promise.all([list.reload(), sum.reload()]);
  const logs = list.data?.logs || [];
  const save = () => {
    const wrong = fuelProblem({ liters, cost, km });
    if (wrong) return setSay({ text: wrong, bad: true });
    setSay(null);
    const last = list.fresh ? Math.max(0, ...logs.map((l) => Number(l.id) || 0)) : null;
    run(async () => {
      try {
        await addFuelOnce({ liters: amountOf(liters), cost: amountOf(cost), km: amountOf(km) || null }, last);
        setLiters('');
        setCost('');
        setKm('');
        return { text: 'Fuel saved.' };
      } finally {
        await again();
      }
    });
  };
  const remove = (l: FuelLog) => ask('Remove this fuel log?', `${Number(l.liters)} ${t('liters')} · ${money(l.cost_etb)}`, 'Remove', async () => {
    try {
      await removeFuelOnce(Number(l.id));
      return { text: 'Removed.' };
    } finally {
      await again();
    }
  });
  const s = sum.data;
  return (
    <View style={styles.page}>
      <Note>See what each km really costs you.</Note>
      {say ? <Say text={say.text} bad={say.bad} /> : null}
      <Card>
        <Field label="Liters" value={liters} onChangeText={setLiters} keyboardType="decimal-pad" editable={!busy} />
        <Field label="You paid (ETB)" value={cost} onChangeText={setCost} keyboardType="decimal-pad" editable={!busy} />
        <Field label="Km on the dashboard (you can skip this)" value={km} onChangeText={setKm} keyboardType="number-pad" editable={!busy} />
        <Gold label={busy ? 'Please wait' : 'Save fuel'} onPress={save} busy={busy} />
      </Card>
      {s ? (
        <Card>
          <Line label="Fuel in the last 30 days" value={money(s.fuel_cost)} strong />
          <Note>{s.using_real_rate && s.real_cost_per_km ? t('Your cost: ETB {n} for each km').replace('{n}', Number(s.real_cost_per_km).toFixed(2)) : 'Write the dashboard km two times to see your real cost for each km.'}</Note>
        </Card>
      ) : null}
      {!list.data || list.fail ? <Wait fail={list.fail} onRetry={again} /> : (
        <Card>
          <Section>Your fuel</Section>
          {logs.length === 0 ? <Note>No fuel saved yet.</Note> : null}
          {logs.map((l) => (
            <View key={l.id} style={styles.line}>
              <View style={styles.flex}>
                <Text style={[styles.sub, { color: p.text }]}>{`${Number(l.liters)} ${t('liters')} · ${money(l.cost_etb)}`}</Text>
                <Text style={[styles.small, { color: p.textSecondary }]}>{[tripTime(l.logged_at, cal, lang === 'am'), Number(l.odometer_km) ? `${Number(l.odometer_km).toLocaleString('en-US')} ${t('km')}` : ''].filter(Boolean).join(' · ')}</Text>
              </View>
              <Pressable onPress={() => remove(l)} disabled={busy} style={styles.back} accessibilityRole="button" accessibilityLabel={t('Remove')}>
                <Ionicons name="trash-outline" size={20} color={p.textSecondary} />
              </Pressable>
            </View>
          ))}
        </Card>
      )}
    </View>
  );
}
