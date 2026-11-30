import type { BottleShape } from '@/components/BottleIllustration';
import type { Active, Category, Fullness, productStatuses } from '@/features/products/constants';
import type { LocalDate } from '@/utils/localDate';

export type ProductStatus = (typeof productStatuses)[number];

// The form's photo: the one already saved, or a new local JPEG that uploads on Save.
export type ProductPhotoValue = { kind: 'stored'; path: string } | { kind: 'new'; uri: string };

export type Product = {
  id: string;
  status: ProductStatus;
  name: string;
  brand: string | null;
  category: Category;
  // The bottle drawn when there's no photo.
  packaging: BottleShape;
  photoPath: string | null;
  openedOn: string | null;
  paoMonths: number | null;
  actives: Active[];
  sizeMl: number | null;
  // How full the bottle was when the uses-left count last restarted, on the ritual day trackedFrom.
  startFraction: Fullness;
  trackedFrom: LocalDate;
  notes: string | null;
  isFavorite: boolean;
  // When Running low was shown for this bottle; null again after each restart of the count.
  lowNotifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
};
