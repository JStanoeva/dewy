import type { Product } from '@/features/products/types';

type SearchableProduct = Pick<Product, 'name' | 'brand'>;

// Lower case without accents, so "creme" and "Crème" compare equal.
function normalise(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

// Every typed word must appear in the name or the brand, in any order; blank text matches all.
export function matchesSearch(product: SearchableProduct, text: string): boolean {
  const words = normalise(text).trim().split(/\s+/).filter(Boolean);
  const haystack = normalise(`${product.name} ${product.brand ?? ''}`);
  return words.every((word) => haystack.includes(word));
}
