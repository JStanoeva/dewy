import type { ProductInput } from '@/features/products/schemas/productSchema';
import {
  addToWishlist,
  createProduct,
  getProduct,
  isProductGoneError,
  listProducts,
  markRunningLowNotified,
} from '@/features/products/services/productService';
import type { Product } from '@/features/products/types';

const mockFrom = jest.fn();
const mockCopyProductPhoto = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: { from: (table: string) => mockFrom(table) },
}));
jest.mock('@/features/products/services/productPhotoService', () => ({
  copyProductPhoto: (path: string) => mockCopyProductPhoto(path),
}));

const row = {
  id: 'p1',
  status: 'owned',
  name: 'Barrier Cream',
  brand: 'Mellow Lab',
  category: 'moisturizer',
  packaging: 'jar',
  photo_path: null,
  opened_on: '2026-11-01',
  pao_months: 12,
  actives: [],
  size_ml: 50,
  start_fraction: 1,
  tracked_from: '2026-11-01',
  notes: null,
  is_favorite: false,
  low_notified_at: null,
  created_at: '2026-11-01T09:00:00+00:00',
  updated_at: '2026-11-01T09:00:00+00:00',
};

// Every column set, each to a different value, so a swapped field shows.
const serumRow = {
  id: 'p3',
  status: 'owned',
  name: 'Night Serum',
  brand: 'Mellow Lab',
  category: 'serum',
  packaging: 'dropper',
  photo_path: 'u1/serum.jpg',
  opened_on: '2026-10-15',
  pao_months: 6,
  actives: ['retinoid', 'acids'],
  size_ml: 30,
  start_fraction: 0.75,
  tracked_from: '2026-11-20',
  notes: 'Patch test first',
  is_favorite: true,
  low_notified_at: '2026-11-28T06:45:00+00:00',
  created_at: '2026-10-15T18:00:00+00:00',
  updated_at: '2026-12-01T07:30:00+00:00',
};

const serum: Product = {
  id: 'p3',
  status: 'owned',
  name: 'Night Serum',
  brand: 'Mellow Lab',
  category: 'serum',
  packaging: 'dropper',
  photoPath: 'u1/serum.jpg',
  openedOn: '2026-10-15',
  paoMonths: 6,
  actives: ['retinoid', 'acids'],
  sizeMl: 30,
  startFraction: 0.75,
  trackedFrom: '2026-11-20',
  notes: 'Patch test first',
  isFavorite: true,
  lowNotifiedAt: '2026-11-28T06:45:00+00:00',
  createdAt: '2026-10-15T18:00:00+00:00',
  updatedAt: '2026-12-01T07:30:00+00:00',
};

// Every nullable column empty, so a mapper that swaps null for '' or 0 shows.
const bareRow = {
  ...serumRow,
  brand: null,
  photo_path: null,
  opened_on: null,
  pao_months: null,
  size_ml: null,
  notes: null,
  low_notified_at: null,
};

const bare: Product = {
  ...serum,
  brand: null,
  photoPath: null,
  openedOn: null,
  paoMonths: null,
  sizeMl: null,
  notes: null,
  lowNotifiedAt: null,
};

const serumInput: ProductInput = {
  status: 'owned',
  name: 'Night Serum',
  brand: 'Mellow Lab',
  category: 'serum',
  packaging: 'dropper',
  openedOn: '2026-10-15',
  paoMonths: 6,
  sizeMl: 30,
  startFraction: 0.75,
  actives: ['retinoid', 'acids'],
  notes: 'Patch test first',
};

// The serum's wishlist copy as the database returns it.
const serumCopyRow = {
  ...serumRow,
  id: 'w1',
  status: 'wishlist',
  photo_path: null,
  opened_on: null,
  pao_months: null,
  size_ml: null,
  start_fraction: 1,
  tracked_from: '2026-12-05',
  notes: null,
  is_favorite: false,
  low_notified_at: null,
  created_at: '2026-12-05T08:00:00+00:00',
  updated_at: '2026-12-05T08:00:00+00:00',
};

type Answer = { data: unknown; error: unknown };

function answerWith(rows: object[]) {
  const secondOrder = () => Promise.resolve({ data: rows, error: null });
  mockFrom.mockReturnValue({ select: () => ({ order: () => ({ order: secondOrder }) }) });
}

// Answers from().insert().select().single() and records the inserted values.
function answerInsertWith(answer: Answer) {
  const calls: { values?: object } = {};
  mockFrom.mockReturnValueOnce({
    insert: (values: object) => {
      calls.values = values;
      return { select: () => ({ single: () => Promise.resolve(answer) }) };
    },
  });
  return calls;
}

// Answers getProduct's from().select().eq().maybeSingle() and records its filter.
function answerReadWith(answer: Answer) {
  const calls: { filter?: [string, string] } = {};
  mockFrom.mockReturnValueOnce({
    select: () => ({
      eq: (column: string, value: string) => {
        calls.filter = [column, value];
        return { maybeSingle: () => Promise.resolve(answer) };
      },
    }),
  });
  return calls;
}

// Answers the wishlist read, from().select().eq().
function answerWishlistWith(answer: Answer) {
  mockFrom.mockReturnValueOnce({
    select: () => ({ eq: () => Promise.resolve(answer) }),
  });
}

// Answers from().update().eq().is().select() and records the values and filters.
function answerMarkWith(answer: Answer) {
  const calls: { values?: object; filters: [string, unknown][] } = { filters: [] };
  mockFrom.mockReturnValueOnce({
    update: (values: object) => {
      calls.values = values;
      return {
        eq: (column: string, value: string) => {
          calls.filters.push([column, value]);
          return {
            is: (nullColumn: string, nullValue: null) => {
              calls.filters.push([nullColumn, nullValue]);
              return { select: () => Promise.resolve(answer) };
            },
          };
        },
      };
    },
  });
  return calls;
}

beforeEach(() => {
  mockFrom.mockReset();
  mockCopyProductPhoto.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('listProducts', () => {
  it('returns rows whose dates are real calendar days', async () => {
    answerWith([row, { ...row, id: 'p2', opened_on: null }]);
    const products = await listProducts();
    expect(products.map((product) => [product.id, product.openedOn, product.trackedFrom])).toEqual([
      ['p1', '2026-11-01', '2026-11-01'],
      ['p2', null, '2026-11-01'],
    ]);
  });

  it('rejects a malformed opened date, so the Shelf shows its error state', async () => {
    answerWith([row, { ...row, id: 'p2', opened_on: '2026-02-30' }]);
    await expect(listProducts()).rejects.toThrow();
  });

  it('rejects a malformed tracking date', async () => {
    answerWith([{ ...row, tracked_from: '22 Nov 2026' }]);
    await expect(listProducts()).rejects.toThrow();
  });

  it('maps every column of a row to its product field', async () => {
    answerWith([serumRow]);
    await expect(listProducts()).resolves.toEqual([serum]);
  });

  it('keeps every empty column null', async () => {
    answerWith([bareRow]);
    await expect(listProducts()).resolves.toEqual([bare]);
  });

  it('rejects a category the app does not know', async () => {
    answerWith([{ ...serumRow, category: 'essence' }]);
    await expect(listProducts()).rejects.toThrow();
  });

  it('rejects a fullness other than the four tiles', async () => {
    answerWith([{ ...serumRow, start_fraction: 0.6 }]);
    await expect(listProducts()).rejects.toThrow();
  });
});

describe('getProduct', () => {
  it('returns the mapped product', async () => {
    const calls = answerReadWith({ data: serumRow, error: null });
    await expect(getProduct('p3')).resolves.toEqual(serum);
    expect(calls.filter).toEqual(['id', 'p3']);
  });

  it('returns null when the product is gone or hidden by RLS', async () => {
    answerReadWith({ data: null, error: null });
    await expect(getProduct('p3')).resolves.toBeNull();
  });
});

describe('createProduct', () => {
  it('saves the form values under the chosen id and returns the saved product', async () => {
    const calls = answerInsertWith({ data: serumRow, error: null });
    const saved = await createProduct('p3', serumInput, 'u1/serum.jpg', '2026-11-20');
    expect(calls.values).toEqual({
      id: 'p3',
      status: 'owned',
      name: 'Night Serum',
      brand: 'Mellow Lab',
      category: 'serum',
      packaging: 'dropper',
      photo_path: 'u1/serum.jpg',
      opened_on: '2026-10-15',
      pao_months: 6,
      actives: ['retinoid', 'acids'],
      size_ml: 30,
      start_fraction: 0.75,
      tracked_from: '2026-11-20',
      notes: 'Patch test first',
    });
    expect(saved).toEqual(serum);
  });

  it('starts the count at Full when no fullness was picked', async () => {
    const calls = answerInsertWith({ data: serumRow, error: null });
    await createProduct('p3', { ...serumInput, startFraction: null }, null, '2026-11-20');
    expect(calls.values).toMatchObject({ start_fraction: 1, photo_path: null });
  });

  it('returns the row an earlier try saved when the id already exists', async () => {
    answerInsertWith({
      data: null,
      error: { code: '23505', message: 'duplicate key value violates unique constraint' },
    });
    const read = answerReadWith({ data: serumRow, error: null });
    await expect(createProduct('p3', serumInput, 'u1/serum.jpg', '2026-11-20')).resolves.toEqual(
      serum,
    );
    expect(read.filter).toEqual(['id', 'p3']);
  });

  it('throws the duplicate error when no saved row can be found under the id', async () => {
    const error = { code: '23505', message: 'duplicate key value violates unique constraint' };
    answerInsertWith({ data: null, error });
    answerReadWith({ data: null, error: null });
    await expect(createProduct('p3', serumInput, null, '2026-11-20')).rejects.toBe(error);
  });

  it('throws any other error without looking for a saved row', async () => {
    const error = { code: '23514', message: 'new row violates check constraint' };
    answerInsertWith({ data: null, error });
    await expect(createProduct('p3', serumInput, null, '2026-11-20')).rejects.toBe(error);
    expect(mockFrom).toHaveBeenCalledTimes(1);
  });
});

describe('markRunningLowNotified', () => {
  it('stamps the bottle only while it has no stamp yet, and reports that it did', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-05T08:00:00.000Z') });
    const calls = answerMarkWith({ data: [{ id: 'p3' }], error: null });
    await expect(markRunningLowNotified('p3')).resolves.toBe(true);
    expect(calls.values).toEqual({ low_notified_at: '2026-12-05T08:00:00.000Z' });
    expect(calls.filters).toEqual([
      ['id', 'p3'],
      ['low_notified_at', null],
    ]);
  });

  it('reports false when another tick or phone stamped it first', async () => {
    answerMarkWith({ data: [], error: null });
    await expect(markRunningLowNotified('p3')).resolves.toBe(false);
  });

  it('throws the error when the update fails', async () => {
    const error = { message: 'Network request failed' };
    answerMarkWith({ data: null, error });
    await expect(markRunningLowNotified('p3')).rejects.toBe(error);
  });
});

describe('addToWishlist', () => {
  it('returns the copy already on the wishlist without adding another', async () => {
    answerWishlistWith({
      data: [{ ...serumCopyRow, name: '  night   serum ', brand: 'MELLOW LAB' }],
      error: null,
    });
    const result = await addToWishlist('new-id', serum, '2026-12-05');
    expect(result.added).toBe(false);
    expect(result.product.id).toBe('w1');
    expect(mockFrom).toHaveBeenCalledTimes(1);
    expect(mockCopyProductPhoto).not.toHaveBeenCalled();
  });

  it('counts a retry that finds its own earlier copy as added', async () => {
    answerWishlistWith({ data: [{ ...serumCopyRow, id: 'new-id' }], error: null });
    const result = await addToWishlist('new-id', serum, '2026-12-05');
    expect(result).toEqual({ added: true, product: expect.objectContaining({ id: 'new-id' }) });
    expect(mockFrom).toHaveBeenCalledTimes(1);
  });

  it('copies the photo and saves a fresh wishlist copy when there is no twin', async () => {
    answerWishlistWith({ data: [{ ...serumCopyRow, name: 'Day Serum' }], error: null });
    mockCopyProductPhoto.mockResolvedValue('u1/copy.jpg');
    const savedRow = { ...serumCopyRow, id: 'new-id', photo_path: 'u1/copy.jpg' };
    const calls = answerInsertWith({ data: savedRow, error: null });
    const result = await addToWishlist('new-id', serum, '2026-12-05');
    expect(mockCopyProductPhoto).toHaveBeenCalledWith('u1/serum.jpg');
    expect(calls.values).toEqual({
      id: 'new-id',
      status: 'wishlist',
      name: 'Night Serum',
      brand: 'Mellow Lab',
      category: 'serum',
      packaging: 'dropper',
      photo_path: 'u1/copy.jpg',
      opened_on: null,
      pao_months: null,
      actives: ['retinoid', 'acids'],
      size_ml: null,
      start_fraction: 1,
      tracked_from: '2026-12-05',
      notes: null,
    });
    expect(result.added).toBe(true);
    expect(result.product).toMatchObject({
      id: 'new-id',
      status: 'wishlist',
      photoPath: 'u1/copy.jpg',
    });
  });

  it('saves a copy without a photo when the product has none', async () => {
    answerWishlistWith({ data: [], error: null });
    const calls = answerInsertWith({ data: { ...serumCopyRow, id: 'new-id' }, error: null });
    const result = await addToWishlist('new-id', { ...serum, photoPath: null }, '2026-12-05');
    expect(mockCopyProductPhoto).not.toHaveBeenCalled();
    expect(calls.values).toMatchObject({ photo_path: null });
    expect(result.added).toBe(true);
  });

  it('throws when the wishlist cannot be read, before copying anything', async () => {
    const error = { message: 'Network request failed' };
    answerWishlistWith({ data: null, error });
    await expect(addToWishlist('new-id', serum, '2026-12-05')).rejects.toBe(error);
    expect(mockCopyProductPhoto).not.toHaveBeenCalled();
  });
});

describe('isProductGoneError', () => {
  it('recognises the no-row error a single-row update or read gets', () => {
    expect(
      isProductGoneError({
        code: 'PGRST116',
        message: 'Cannot coerce the result to a single JSON object',
      }),
    ).toBe(true);
  });

  it('is false for other errors and for values that are not errors', () => {
    expect(isProductGoneError({ code: '23505', message: 'duplicate key' })).toBe(false);
    expect(isProductGoneError({ code: 'PGRST301', message: 'JWT expired' })).toBe(false);
    expect(isProductGoneError(new Error('PGRST116'))).toBe(false);
    expect(isProductGoneError('PGRST116')).toBe(false);
    expect(isProductGoneError(null)).toBe(false);
    expect(isProductGoneError(undefined)).toBe(false);
  });
});
