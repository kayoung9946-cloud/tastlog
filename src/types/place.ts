export type PlaceCategory = 'RESTAURANT' | 'CAFE' | 'DESSERT';
export type PlaceStatus = 'WISH' | 'VISITED';

export interface Place {
  id?: string;
  ownerId: string;
  ownerName: string;
  name: string;
  category: PlaceCategory;
  status: PlaceStatus;
  rating: number | null;
  signatureMenu: string;
  review: string;
  willRevisit: boolean;
  isPublic: boolean;
  createdAt: number;
}
