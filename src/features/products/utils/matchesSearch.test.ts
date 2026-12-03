import { matchesSearch } from '@/features/products/utils/matchesSearch';

const cleanser = { name: 'Blemish Control Cleanser', brand: 'CeraVe' };
const chwiii = { name: 'Chwiii Toner Pads', brand: 'Melt' };
const creme = { name: 'Crème de Rose', brand: null };
const cyrillic = { name: 'Крем за лице', brand: 'Розова вода' };

describe('matchesSearch', () => {
  it('ignores case', () => {
    expect(matchesSearch(cleanser, 'cerave')).toBe(true);
    expect(matchesSearch(cleanser, 'BLEMISH')).toBe(true);
  });

  it('ignores accents in the product and in the text', () => {
    expect(matchesSearch(creme, 'creme')).toBe(true);
    expect(matchesSearch({ name: 'Creme de Rose', brand: null }, 'Crème')).toBe(true);
  });

  it('needs every word, in any order', () => {
    expect(matchesSearch(chwiii, 'melt chwiii')).toBe(true);
    expect(matchesSearch(chwiii, 'chwiii melt')).toBe(true);
    expect(matchesSearch(chwiii, 'melt serum')).toBe(false);
  });

  it('matches part of a word', () => {
    expect(matchesSearch(cleanser, 'cera')).toBe(true);
    expect(matchesSearch(cleanser, 'clean')).toBe(true);
  });

  it('finds a word that appears only in the brand', () => {
    expect(matchesSearch(chwiii, 'melt')).toBe(true);
  });

  it('searches the name of a product without a brand', () => {
    expect(matchesSearch(creme, 'rose')).toBe(true);
    expect(matchesSearch(creme, 'cerave')).toBe(false);
  });

  it('matches everything for blank or whitespace-only text', () => {
    expect(matchesSearch(cleanser, '')).toBe(true);
    expect(matchesSearch(creme, '   ')).toBe(true);
  });

  it('ignores spaces at either end and between words', () => {
    expect(matchesSearch(chwiii, '  melt   pads ')).toBe(true);
  });

  it('matches Cyrillic regardless of case', () => {
    expect(matchesSearch(cyrillic, 'крем')).toBe(true);
    expect(matchesSearch(cyrillic, 'РОЗОВА')).toBe(true);
    expect(matchesSearch(cyrillic, 'серум')).toBe(false);
  });
});
