import {
  MutationObserver,
  QueryClient,
  type MutationObserverOptions,
  type UseMutationResult,
} from '@tanstack/react-query';
import { Alert } from 'react-native';

import {
  useAddToWishlist,
  useAdjustAmount,
  useCreateProduct,
  useDeleteProduct,
  useSetFavorite,
  useUpdateProduct,
} from '@/features/products/hooks/useProductMutations';
import type { ProductInput } from '@/features/products/schemas/productSchema';
import {
  addToWishlist,
  adjustAmount,
  createProduct,
  deleteProduct,
  setProductFavorite,
  updateProduct,
  type WishlistCopyResult,
} from '@/features/products/services/productService';
import type { Product } from '@/features/products/types';

let mockQueryClient: QueryClient;

// The hooks run outside React: useMutation hands back its options, and a real observer runs them.
jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual<object>('@tanstack/react-query'),
  useQueryClient: () => mockQueryClient,
  useMutation: (options: unknown) => options,
}));
jest.mock('@/features/products/services/productService', () => ({
  addToWishlist: jest.fn(),
  adjustAmount: jest.fn(),
  createProduct: jest.fn(),
  deleteProduct: jest.fn(),
  isProductGoneError: jest.fn(),
  moveProductToShelf: jest.fn(),
  setProductFavorite: jest.fn(),
  updateProduct: jest.fn(),
}));
jest.mock('@/features/products/services/productPhotoService', () => ({}));

const mockCreateProduct = jest.mocked(createProduct);
const mockAddToWishlist = jest.mocked(addToWishlist);
const mockDeleteProduct = jest.mocked(deleteProduct);
const mockSetProductFavorite = jest.mocked(setProductFavorite);
const mockAdjustAmount = jest.mocked(adjustAmount);
const mockUpdateProduct = jest.mocked(updateProduct);
const createOptions = useCreateProduct;
const wishlistOptions = useAddToWishlist;
const deleteOptions = useDeleteProduct;
const favoriteOptions = useSetFavorite;
const adjustOptions = useAdjustAmount;
const updateOptions = useUpdateProduct;

function product(id: string, name: string): Product {
  return {
    id,
    status: 'owned',
    name,
    brand: null,
    category: 'moisturizer',
    packaging: 'jar',
    photoPath: null,
    openedOn: null,
    paoMonths: null,
    actives: [],
    sizeMl: null,
    startFraction: 1,
    trackedFrom: '2026-11-01',
    notes: null,
    isFavorite: false,
    lowNotifiedAt: null,
    createdAt: '2026-11-01T09:00:00+00:00',
    updatedAt: '2026-11-01T09:00:00+00:00',
  };
}

const shelfA = [product('a1', 'Barrier Cream'), product('a2', 'Night Balm')];
const shelfB = [product('b1', 'Gel Cleanser')];
const newA = product('aNew', 'Glow Serum');
const input: ProductInput = {
  status: 'owned',
  name: 'Glow Serum',
  brand: null,
  category: 'moisturizer',
  packaging: 'jar',
  openedOn: null,
  paoMonths: null,
  sizeMl: null,
  startFraction: 1,
  actives: [],
  notes: null,
};
const createVariables = { id: 'aNew', input, photoPath: null, trackedFrom: '2026-11-29' };
const wishlistVariables = { id: 'aCopy', product: shelfA[0], trackedFrom: '2026-11-29' };
const copyA: WishlistCopyResult = {
  added: true,
  product: { ...shelfA[0], id: 'aCopy', status: 'wishlist' },
};

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: Error) => void = () => undefined;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function start<TData, TVariables, TContext>(
  mutation: UseMutationResult<TData, Error, TVariables, TContext>,
  variables: TVariables,
) {
  const options = mutation as unknown as MutationObserverOptions<
    TData,
    Error,
    TVariables,
    TContext
  >;
  return new MutationObserver(mockQueryClient, options).mutate(variables);
}

const ids = (key: string[]) => mockQueryClient.getQueryData<Product[]>(key)?.map((item) => item.id);

// What AuthProvider does when the user id changes, then the next account's profile and list.
function switchToAccountB() {
  mockQueryClient.clear();
  mockQueryClient.setQueryData(['profile'], { id: 'B' });
  mockQueryClient.setQueryData(['products'], shelfB);
}

beforeEach(() => {
  mockQueryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  jest.clearAllMocks();
});

afterEach(() => {
  mockQueryClient.clear();
});

describe('useCreateProduct', () => {
  it('puts the saved product on top of the Shelf for the same account', async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['products'], shelfA);
    const save = deferred<Product>();
    mockCreateProduct.mockReturnValue(save.promise);
    const saving = start(createOptions(), createVariables);
    await flush();
    save.resolve(newA);
    await saving;
    expect(ids(['products'])).toEqual(['aNew', 'a1', 'a2']);
  });

  it("leaves the next account's Shelf alone after an account switch", async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['products'], shelfA);
    const save = deferred<Product>();
    mockCreateProduct.mockReturnValue(save.promise);
    const saving = start(createOptions(), createVariables);
    await flush();
    switchToAccountB();
    save.resolve(newA);
    await saving;
    expect(ids(['products'])).toEqual(['b1']);
  });

  it('writes nothing while no profile is cached', async () => {
    const save = deferred<Product>();
    mockCreateProduct.mockReturnValue(save.promise);
    const saving = start(createOptions(), createVariables);
    await flush();
    mockQueryClient.setQueryData(['products'], shelfB);
    save.resolve(newA);
    await saving;
    expect(ids(['products'])).toEqual(['b1']);
  });
});

describe('useAddToWishlist', () => {
  it('puts the copy on top of the Shelf and into its own Details for the same account', async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['products'], shelfA);
    const save = deferred<WishlistCopyResult>();
    mockAddToWishlist.mockReturnValue(save.promise);
    const saving = start(wishlistOptions(), wishlistVariables);
    await flush();
    save.resolve(copyA);
    await saving;
    expect(ids(['products'])).toEqual(['aCopy', 'a1', 'a2']);
    expect(mockQueryClient.getQueryData(['products', 'aCopy'])).toEqual(copyA.product);
  });

  it("leaves the next account's Shelf alone after an account switch", async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['products'], shelfA);
    const save = deferred<WishlistCopyResult>();
    mockAddToWishlist.mockReturnValue(save.promise);
    const saving = start(wishlistOptions(), wishlistVariables);
    await flush();
    switchToAccountB();
    save.resolve(copyA);
    await saving;
    expect(ids(['products'])).toEqual(['b1']);
    expect(mockQueryClient.getQueryData(['products', 'aCopy'])).toBeUndefined();
  });

  it('writes nothing while no profile is cached', async () => {
    const save = deferred<WishlistCopyResult>();
    mockAddToWishlist.mockReturnValue(save.promise);
    const saving = start(wishlistOptions(), wishlistVariables);
    await flush();
    mockQueryClient.setQueryData(['products'], shelfB);
    save.resolve(copyA);
    await saving;
    expect(ids(['products'])).toEqual(['b1']);
  });
});

describe('useDeleteProduct', () => {
  it('drops the row at once and puts the Shelf back after a failure for the same account', async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['products'], shelfA);
    const save = deferred<void>();
    mockDeleteProduct.mockReturnValue(save.promise);
    const saving = start(deleteOptions(), 'a1').catch(() => undefined);
    await flush();
    expect(ids(['products'])).toEqual(['a2']);
    save.reject(new Error('The request timed out.'));
    await saving;
    expect(ids(['products'])).toEqual(['a1', 'a2']);
  });

  it("doesn't put the old account's Shelf into the next account after a failure", async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['products'], shelfA);
    const save = deferred<void>();
    mockDeleteProduct.mockReturnValue(save.promise);
    const saving = start(deleteOptions(), 'a1').catch(() => undefined);
    await flush();
    switchToAccountB();
    save.reject(new Error('The request timed out.'));
    await saving;
    expect(ids(['products'])).toEqual(['b1']);
  });

  it("doesn't create a Shelf the next account hasn't opened yet", async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['products'], shelfA);
    const save = deferred<void>();
    mockDeleteProduct.mockReturnValue(save.promise);
    const saving = start(deleteOptions(), 'a1').catch(() => undefined);
    await flush();
    mockQueryClient.clear();
    mockQueryClient.setQueryData(['profile'], { id: 'B' });
    save.reject(new Error('The request timed out.'));
    await saving;
    expect(mockQueryClient.getQueryData(['products'])).toBeUndefined();
  });

  it('rolls nothing back while no profile is cached, leaving it to the refetch', async () => {
    mockQueryClient.setQueryData(['products'], shelfA);
    const save = deferred<void>();
    mockDeleteProduct.mockReturnValue(save.promise);
    const saving = start(deleteOptions(), 'a1').catch(() => undefined);
    await flush();
    save.reject(new Error('The request timed out.'));
    await saving;
    expect(ids(['products'])).toEqual(['a2']);
  });

  describe('with two deletes running at once', () => {
    const shelf = [product('a1', 'Barrier Cream'), product('a2', 'Night Balm'), newA];
    const failed = () => new Error('Network request failed');

    function startTwo(first: string, second: string) {
      mockQueryClient.setQueryData(['profile'], { id: 'A' });
      mockQueryClient.setQueryData(['products'], shelf);
      const deleteFirst = deferred<void>();
      const deleteSecond = deferred<void>();
      mockDeleteProduct
        .mockReturnValueOnce(deleteFirst.promise)
        .mockReturnValueOnce(deleteSecond.promise);
      const deletingFirst = start(deleteOptions(), first).catch(() => undefined);
      const deletingSecond = start(deleteOptions(), second).catch(() => undefined);
      return { deleteFirst, deleteSecond, deletingFirst, deletingSecond };
    }

    it.each([
      ['the first', 'deleteFirst', 'deleteSecond'],
      ['the second', 'deleteSecond', 'deleteFirst'],
    ] as const)(
      'puts both back in their places when both fail and %s fails first',
      async (_label, early, late) => {
        const two = startTwo('a1', 'aNew');
        await flush();
        expect(ids(['products'])).toEqual(['a2']);

        two[early].reject(failed());
        await flush();
        two[late].reject(failed());
        await Promise.all([two.deletingFirst, two.deletingSecond]);
        expect(ids(['products'])).toEqual(['a1', 'a2', 'aNew']);
      },
    );

    it('keeps the other product gone when one delete fails after the other saved', async () => {
      const two = startTwo('a1', 'a2');
      await flush();
      two.deleteSecond.resolve();
      await two.deletingSecond;

      two.deleteFirst.reject(failed());
      await two.deletingFirst;
      expect(ids(['products'])).toEqual(['a1', 'aNew']);
    });
  });

  it('never lists a product twice when the list reloaded before the delete failed', async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['products'], shelfA);
    const save = deferred<void>();
    mockDeleteProduct.mockReturnValue(save.promise);
    const saving = start(deleteOptions(), 'a1').catch(() => undefined);
    await flush();
    // A refetch from the server, which still has the product.
    mockQueryClient.setQueryData(['products'], shelfA);

    save.reject(new Error('Network request failed'));
    await saving;
    expect(ids(['products'])).toEqual(['a1', 'a2']);
  });

  it('puts a product back by date, below one added in the meantime', async () => {
    const older = { ...product('old', 'Clay Mask'), createdAt: '2026-10-01T08:00:00+00:00' };
    const newer = { ...product('new', 'Lip Balm'), createdAt: '2026-11-20T08:00:00+00:00' };
    const added = { ...product('added', 'Eye Gel'), createdAt: '2026-12-05T08:00:00+00:00' };
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['products'], [newer, shelfA[0], older]);
    const save = deferred<void>();
    mockDeleteProduct.mockReturnValue(save.promise);
    const saving = start(deleteOptions(), 'a1').catch(() => undefined);
    await flush();
    mockQueryClient.setQueryData<Product[]>(['products'], (old) => old && [added, ...old]);

    save.reject(new Error('Network request failed'));
    await saving;
    expect(ids(['products'])).toEqual(['added', 'new', 'a1', 'old']);
  });
});

describe('useSetFavorite', () => {
  it('flips the heart back and says so after a failure, with no screen listening', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockQueryClient.setQueryData(['products', 'a1'], shelfA[0]);
    const save = deferred<Product>();
    mockSetProductFavorite.mockReturnValue(save.promise);
    const saving = start(favoriteOptions(), { id: 'a1', isFavorite: true }).catch(() => undefined);
    await flush();
    expect(mockQueryClient.getQueryData<Product>(['products', 'a1'])?.isFavorite).toBe(true);
    save.reject(new Error('The request timed out.'));
    await saving;
    expect(mockQueryClient.getQueryData<Product>(['products', 'a1'])?.isFavorite).toBe(false);
    expect(alert).toHaveBeenCalledWith(
      "Couldn't save your favourite",
      'Check your connection and try again.',
      [{ text: 'OK' }],
    );
    alert.mockRestore();
  });
});

describe('restarting the count', () => {
  const usesKey = ['completions', 'productUses'];
  const adjustVariables = { id: 'a1', startFraction: 0.5, trackedFrom: '2026-11-30' } as const;
  const editVariables = {
    id: 'a1',
    input,
    photoPath: null,
    previousPhotoPath: null,
    trackedFrom: null,
  };

  it('reads 0 uses for the product after an Adjust, before the counts refetch', async () => {
    mockQueryClient.setQueryData(usesKey, { a1: 4, a2: 7 });
    mockAdjustAmount.mockResolvedValue({ ...shelfA[0], startFraction: 0.5 });
    await start(adjustOptions(), adjustVariables);
    expect(mockQueryClient.getQueryData(usesKey)).toEqual({ a1: 0, a2: 7 });
  });

  it('reads 0 uses after an Edit that restarts the count', async () => {
    mockQueryClient.setQueryData(usesKey, { a1: 4, a2: 7 });
    mockUpdateProduct.mockResolvedValue(shelfA[0]);
    await start(updateOptions(), { ...editVariables, trackedFrom: '2026-11-30' });
    expect(mockQueryClient.getQueryData(usesKey)).toEqual({ a1: 0, a2: 7 });
  });

  it('keeps the count after an Edit that keeps it', async () => {
    mockQueryClient.setQueryData(usesKey, { a1: 4, a2: 7 });
    mockUpdateProduct.mockResolvedValue(shelfA[0]);
    await start(updateOptions(), editVariables);
    expect(mockQueryClient.getQueryData(usesKey)).toEqual({ a1: 4, a2: 7 });
  });

  it("doesn't start the counts before they have loaded, so no other product reads 0", async () => {
    mockAdjustAmount.mockResolvedValue({ ...shelfA[0], startFraction: 0.5 });
    await start(adjustOptions(), adjustVariables);
    expect(mockQueryClient.getQueryData(usesKey)).toBeUndefined();
  });

  it('keeps the count after a failed Adjust', async () => {
    mockQueryClient.setQueryData(usesKey, { a1: 4 });
    mockAdjustAmount.mockRejectedValue(new Error('The request timed out.'));
    await start(adjustOptions(), adjustVariables).catch(() => undefined);
    expect(mockQueryClient.getQueryData(usesKey)).toEqual({ a1: 4 });
  });
});
