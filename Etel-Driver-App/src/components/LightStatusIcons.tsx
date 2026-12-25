import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { useIsFocused } from '@react-navigation/native';

// Light status bar icons while this screen (with a dark top) is in front. Mounted one step late so it wins over the app's own status bar.
export default function LightStatusIcons() {
  const focused = useIsFocused();
  const [late, setLate] = useState(false);
  useEffect(() => setLate(true), []);
  return late && focused ? <StatusBar style="light" /> : null;
}
