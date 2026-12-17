import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';

import type { Fullness } from '@/features/products/constants';
import type { ProductInput } from '@/features/products/schemas/productSchema';
import {
  readProductLabel,
  removeProductPhoto,
  uploadProductPhoto,
} from '@/features/products/services/productPhotoService';
import {
  addToWishlist,
  adjustAmount,
  createProduct,
  deleteProduct,
  isProductGoneError,
  moveProductToShelf,
  setProductFavorite,
  updateProduct,
} from '@/features/products/services/productService';
import type { Product } from '@/features/products/types';
import type { Profile } from '@/features/profile/types';
import { messages } from '@/i18n/messages';
import type { LocalDate } from '@/utils/localDate';

type CreateVariables = {
  id: string;
  input: ProductInput;
  photoPath: string | null;
  trackedFrom: LocalDate;
};

// A logout or an account switch clears the cache, so a save still running checks this before writing to it.
function cachedAccountId(queryClient: QueryClient) {
  return queryClient.getQueryData<Profile>(['profile'])?.id;
}

export function useCreateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input, photoPath, trackedFrom }: CreateVariables) =>
      createProduct(id, input, photoPath, trackedFrom),
    onMutate: () => ({ accountId: cachedAccountId(queryClient) }),
    // The Shelf lists the newest first, so the saved row goes on top and Save doesn't wait for a refetch.
    onSuccess: (product, _variables, { accountId }) => {
      if (!accountId || cachedAccountId(queryClient) !== accountId) {
        return;
      }
      queryClient.setQueryData<Product[]>(
        ['products'],
        (old) => old && [product, ...old.filter((item) => item.id !== product.id)],
      );
    },
    // Not awaited; after a failure it shows a product that was saved but whose answer never arrived.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

export function useUploadProductPhoto() {
  return useMutation({ mutationFn: uploadProductPhoto });
}

// The form passes its callbacks to each mutate() call, so only the latest photo's answer is used.
export function useReadProductLabel() {
  return useMutation({ mutationFn: readProductLabel });
}

// The saved row the server sends back goes straight into Details and the Shelf list.
function storeProduct(queryClient: QueryClient, product: Product) {
  queryClient.setQueryData(['products', product.id], product);
  queryClient.setQueryData<Product[]>(['products'], (old) =>
    old?.map((item) => (item.id === product.id ? product : item)),
  );
}

// A restart counts only ticks made after it, so Details shows the new amount before the counts refetch.
function restartUses(queryClient: QueryClient, id: string) {
  queryClient.setQueryData<Record<string, number>>(
    ['completions', 'productUses'],
    (old) => old && { ...old, [id]: 0 },
  );
}

type UpdateVariables = {
  id: string;
  input: ProductInput;
  photoPath: string | null;
  previousPhotoPath: string | null;
  // The ritual day of a restart of the count, or null to keep the count.
  trackedFrom: LocalDate | null;
};

export function useUpdateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input, photoPath, trackedFrom }: UpdateVariables) =>
      updateProduct(id, input, photoPath, trackedFrom),
    // The replaced or removed photo goes only once the product no longer points to it.
    onSuccess: (product, { photoPath, previousPhotoPath, trackedFrom }) => {
      storeProduct(queryClient, product);
      if (trackedFrom) {
        restartUses(queryClient, product.id);
      }
      if (previousPhotoPath && previousPhotoPath !== photoPath) {
        removeProductPhoto(previousPhotoPath);
      }
    },
    // Not awaited, so a failed save reports at once instead of after the refetch's retries.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['routineSteps'] });
      queryClient.invalidateQueries({ queryKey: ['completions', 'productUses'] });
    },
  });
}

type AdjustVariables = { id: string; startFraction: Fullness; trackedFrom: LocalDate };

// A product deleted elsewhere turns Details into its not-found state.
export function useAdjustAmount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, startFraction, trackedFrom }: AdjustVariables) =>
      adjustAmount(id, startFraction, trackedFrom),
    onSuccess: (product) => {
      storeProduct(queryClient, product);
      restartUses(queryClient, product.id);
    },
    onError: (error, { id }) => {
      if (isProductGoneError(error)) {
        queryClient.setQueryData(['products', id], null);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['products'], exact: true });
      queryClient.invalidateQueries({ queryKey: ['completions', 'productUses'] });
    },
  });
}

export function useMoveToShelf() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: moveProductToShelf,
    onSuccess: (product) => storeProduct(queryClient, product),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['routineSteps'] });
    },
  });
}

type AddToWishlistVariables = { id: string; product: Product; trackedFrom: LocalDate };

// The copy goes on top of the Shelf list and into its own Details, so View it opens at once.
export function useAddToWishlist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, product, trackedFrom }: AddToWishlistVariables) =>
      addToWishlist(id, product, trackedFrom),
    onMutate: () => ({ accountId: cachedAccountId(queryClient) }),
    onSuccess: ({ added, product }, _variables, { accountId }) => {
      if (!accountId || cachedAccountId(queryClient) !== accountId) {
        return;
      }
      queryClient.setQueryData(['products', product.id], product);
      if (added) {
        queryClient.setQueryData<Product[]>(
          ['products'],
          (old) => old && [product, ...old.filter((item) => item.id !== product.id)],
        );
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['products'], exact: true });
    },
  });
}

type FavoriteVariables = { id: string; isFavorite: boolean };

// The heart fills before the server answers; Details' copy is never refetched, so a delete can't race it.
export function useSetFavorite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isFavorite }: FavoriteVariables) => setProductFavorite(id, isFavorite),
    onMutate: async ({ id, isFavorite }: FavoriteVariables) => {
      await queryClient.cancelQueries({ queryKey: ['products', id], exact: true });
      queryClient.setQueryData<Product | null>(['products', id], (old) =>
        old ? { ...old, isFavorite } : old,
      );
    },
    // Only the heart flips back, so an edit or move saved in the meantime stays; the dialog shows even after Details has closed.
    onError: (_error, { id, isFavorite }) => {
      queryClient.setQueryData<Product | null>(['products', id], (old) =>
        old ? { ...old, isFavorite: !isFavorite } : old,
      );
      Alert.alert("Couldn't save your favourite", 'Check your connection and try again.', [
        { text: messages().common.ok },
      ]);
    },
    onSuccess: (product) => storeProduct(queryClient, product),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['products'], exact: true });
    },
  });
}

// The server's order: newest first, then by id.
function listedBefore(a: Product, b: Product) {
  const aTime = Date.parse(a.createdAt);
  const bTime = Date.parse(b.createdAt);
  return aTime > bTime || (aTime === bTime && a.id < b.id);
}

// Never refetches or removes ['products', id]: either would make the open Details flash "not found".
export function useDeleteProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteProduct,
    // The Shelf under Details drops the row first, so it is already gone when Details slides away.
    onMutate: async (id: string) => {
      const accountId = cachedAccountId(queryClient);
      await queryClient.cancelQueries({ queryKey: ['products'] });
      const product = queryClient
        .getQueryData<Product[]>(['products'])
        ?.find((item) => item.id === id);
      queryClient.setQueryData<Product[]>(['products'], (old) =>
        old?.filter((item) => item.id !== id),
      );
      return { product, accountId };
    },
    // Only this product comes back, in its place, so another delete or a save made in the meantime stays.
    onError: (_error, id, context) => {
      if (
        !context?.product ||
        !context.accountId ||
        cachedAccountId(queryClient) !== context.accountId
      ) {
        return;
      }
      const { product } = context;
      queryClient.setQueryData<Product[]>(['products'], (old) => {
        if (!old || old.some((item) => item.id === id)) {
          return old;
        }
        const index = old.findIndex((item) => listedBefore(product, item));
        return index === -1
          ? [...old, product]
          : [...old.slice(0, index), product, ...old.slice(index)];
      });
    },
    // Also after a failure, so the list ends on the server's; steps and ticks go with the product, done stamps stay.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['products'], exact: true });
      queryClient.invalidateQueries({ queryKey: ['routineSteps'] });
      queryClient.invalidateQueries({ queryKey: ['completions'] });
    },
  });
}
