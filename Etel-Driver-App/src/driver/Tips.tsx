import React from 'react';
import { View } from 'react-native';
import { Text, useLanguage } from '../i18n';
import { useCalendar } from '../calendar/calendarSetting';
import { boot } from '../api/client';
import { money, shortDate } from '../statement/statementLogic';
import { useTheme } from '../theme/ThemeContext';
import { Money } from './Bits';
import { Card, Line, Note, styles, Wait } from './MoneyParts';
import { useLoad } from './useMoney';

interface Tip { ride_id: number; amount: number | string; created_at: string; reviewed_at: string | null }

export default function Tips({ user }: { user: number }) {
  const { p } = useTheme();
  const { t, lang } = useLanguage();
  const cal = useCalendar();
  const r = useLoad(user, 'tips', () => boot<{ tips: Tip[]; total: number }>('driver_get_tips', {}));
  if (!r.data) return <Wait fail={r.fail} onRetry={r.reload} />;
  const tips = (r.data.tips || []).slice(0, 20);
  return (
    <View style={styles.page}>
      {r.fail ? <Wait fail onRetry={r.reload} /> : null}
      <Card>
        <Text style={[styles.sub, { color: p.textSecondary }]}>Tips received</Text>
        <Money n={r.data.total} big />
      </Card>
      <Card>
        {tips.length === 0 ? <Note>No tips yet.</Note> : null}
        {tips.map((x, i) => <Line key={i} label={`${t('Trip')} ${x.ride_id} · ${shortDate(x.reviewed_at || x.created_at, cal, lang === 'am')}`} value={money(x.amount)} />)}
      </Card>
      <Note>You keep every tip in full. It is added to your cash-out balance when Etel has checked it.</Note>
      <Note>Promo discounts are paid by Etel, not by you.</Note>
    </View>
  );
}
