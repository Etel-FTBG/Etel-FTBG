import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import type { Palette } from '../theme/palette';

// The styles of the support screen, light or dark.
const make = (p: Palette) => {
  const bold = { fontFamily: font.bold, color: p.text };
  const body = { fontFamily: font.regular, fontSize: 14, lineHeight: 21 };
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: p.bg },
    content: { paddingHorizontal: 16, paddingBottom: 60 },
    title: { ...bold, fontSize: 20, lineHeight: 30, marginBottom: 2 },
    sectionTitle: { ...bold, fontSize: 18, lineHeight: 27, marginTop: 20, marginBottom: 8 },
    card: { backgroundColor: p.surface, borderColor: p.border, borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 12, marginTop: 8 },
    cardTitle: { ...bold, fontSize: 15, lineHeight: 23, marginBottom: 6 },
    cardBody: { ...body, color: p.textSecondary },
    primary: { backgroundColor: p.goldFill, borderRadius: 14, minHeight: 52, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
    primaryText: { fontFamily: font.bold, color: p.onGold, fontSize: 16, lineHeight: 24 },
    secondary: { borderColor: p.border, backgroundColor: p.surface, borderWidth: 1.5, borderRadius: 14, minHeight: 52, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
    secondaryText: { ...bold, fontSize: 15, lineHeight: 23 },
    rowWrap: { marginBottom: 10 },
    ticket: { backgroundColor: p.surface, borderColor: p.border, borderWidth: 1, borderRadius: 16 },
    row: { flexDirection: 'row', alignItems: 'center', padding: 14 },
    statusDot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
    empty: { alignItems: 'center', gap: 6, padding: 24, marginTop: 0 },
    emptyTitle: { ...bold, fontSize: 15, lineHeight: 23 },
    rowTitle: { ...bold, fontSize: 15, lineHeight: 23 },
    rowSub: { ...body, color: p.textSecondary, fontSize: 13, lineHeight: 20 },
    dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: p.goldFill, marginLeft: 10 },
    link: { alignItems: 'center', justifyContent: 'center', minHeight: 44 },
    linkText: { fontFamily: font.bold, color: p.goldStrong, fontSize: 14 },
    label: { ...bold, color: p.textSecondary, fontSize: 13, lineHeight: 20, marginTop: 14, marginBottom: 6 },
    input: { fontFamily: font.regular, backgroundColor: p.surface, borderColor: p.border, borderWidth: 1, borderRadius: 14, color: p.text, paddingHorizontal: 14, paddingVertical: 10, minHeight: 50, fontSize: 16 },
    multiline: { minHeight: 130 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { borderColor: p.border, backgroundColor: p.surface, borderWidth: 1, borderRadius: 22, minHeight: 44, justifyContent: 'center', paddingHorizontal: 14 },
    chipOn: { borderColor: p.gold, backgroundColor: p.tint },
    chipText: { ...body, color: p.textSecondary },
    chipTextOn: { fontFamily: font.bold, color: p.goldStrong },
    warn: { ...body, color: p.danger, marginTop: 8 },
    error: { ...body, color: p.danger, marginTop: 10 },
    bubble: { borderRadius: 16, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: p.border },
    mine: { backgroundColor: p.tint, marginLeft: 30 },
    theirs: { backgroundColor: p.surface, borderColor: p.gold, marginRight: 30 },
    system: { backgroundColor: 'transparent' },
    bubbleWho: { fontFamily: font.bold, color: p.goldStrong, fontSize: 13, marginBottom: 2 },
    bubbleText: { ...body, color: p.text },
    bubbleTime: { ...body, color: p.textSecondary, fontSize: 13, marginTop: 4 },
    stars: { flexDirection: 'row', gap: 10 },
  });
};

export function useSupportStyles() {
  const { p } = useTheme();
  const styles = useMemo(() => make(p), [p]);
  return { styles, p };
}
