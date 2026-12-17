import { fontAssets, fontSets } from '@/theme/fonts';

describe('fontSets', () => {
  it.each(Object.keys(fontSets) as (keyof typeof fontSets)[])(
    'names only faces that useFonts loads, so %s text never falls back to the system font',
    (language) => {
      for (const face of Object.values(fontSets[language])) {
        expect(Object.keys(fontAssets)).toContain(face);
      }
    },
  );

  it('gives Bulgarian its own faces, role for role', () => {
    expect(Object.keys(fontSets.bg)).toEqual(Object.keys(fontSets.en));
    for (const role of Object.keys(fontSets.en) as (keyof typeof fontSets.en)[]) {
      expect(fontSets.bg[role]).not.toBe(fontSets.en[role]);
    }
  });

  it('loads no face that neither language uses', () => {
    const used = new Set([...Object.values(fontSets.en), ...Object.values(fontSets.bg)]);
    expect(Object.keys(fontAssets).filter((face) => !used.has(face))).toEqual([]);
  });
});
