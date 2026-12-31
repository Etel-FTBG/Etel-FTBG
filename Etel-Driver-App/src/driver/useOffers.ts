import { useEffect, useRef, useState } from 'react';
import { AppState, Vibration } from 'react-native';
import { boot } from '../api/client';
import { pollMs } from '../data/lowData';
import { GroupTag } from './offersLogic';

// Asks again every few seconds while the page is on the screen, and at once when it comes back (for example from the web Driver).
export function useEvery(ask: () => unknown, ms: number, on: boolean) {
  const run = useRef(ask);
  run.current = ask;
  const was = useRef(on);
  useEffect(() => {
    if (on && !was.current) run.current();
    was.current = on;
    if (!on) return;
    const timer = setInterval(() => { if (AppState.currentState === 'active') run.current(); }, pollMs(ms));
    return () => clearInterval(timer);
  }, [ms, on]);
}

// Is this ride a group trip? The answer of one ride is asked once.
export function useGroupTag(ride: number): GroupTag | null {
  const [tag, setTag] = useState<{ ride: number; tag: GroupTag | null }>({ ride: 0, tag: null });
  useEffect(() => {
    if (!ride) return;
    let live = true;
    boot<{ tags?: Record<string, GroupTag> }>('driver_group_tags', { ride_ids: [ride] })
      .then((r) => { if (live) setTag({ ride, tag: r.tags?.[ride] || null }); }, () => {}); // not known: the ride looks like any other
    return () => {
      live = false;
    };
  }, [ride]);
  return tag.ride === ride ? tag.tag : null;
}

// Messages of the rider that are not read yet, for the number on the Message button.
export function useUnread(ride: number, on: boolean): number {
  const [n, setN] = useState(0);
  const newest = useRef(0);
  const ask = () => boot<{ unread?: number; latest_id?: number }>('ride_chat_unread', { ride_id: ride }).then((r) => {
    const count = Number(r.unread) || 0;
    const id = Number(r.latest_id) || 0;
    if (count && id > newest.current) Vibration.vibrate(300);
    newest.current = Math.max(newest.current, id);
    setN(count);
  }, () => {});
  useEffect(() => {
    if (on) ask(); else setN(0);
  }, [ride, on]);
  useEvery(ask, 12000, on);
  return on ? n : 0;
}
