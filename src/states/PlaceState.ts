import type { Place, PlaceStatus } from '../types/place';

export interface IPlaceState {
  readonly statusName: PlaceStatus;
  canRate(): boolean;
  canEditReview(): boolean;
  getStatusLabel(): string;
  markAsVisited(place: Place, rating: number, signatureMenu: string, review: string, willRevisit: boolean): Partial<Place>;
  revertToWish(): Partial<Place>;
}

export class WishState implements IPlaceState {
  readonly statusName: PlaceStatus = 'WISH';

  canRate(): boolean { return false; }
  canEditReview(): boolean { return false; }
  getStatusLabel(): string { return '방문 전 (위시리스트)'; }

  markAsVisited(_place: Place, rating: number, signatureMenu: string, review: string, willRevisit: boolean): Partial<Place> {
    if (rating < 1.0 || rating > 5.0) {
      throw new Error('평점은 1.0에서 5.0 사이여야 합니다.');
    }
    return { status: 'VISITED', rating, signatureMenu, review, willRevisit };
  }

  revertToWish(): Partial<Place> {
    throw new Error('이미 방문 전(위시리스트) 상태입니다.');
  }
}

export class VisitedState implements IPlaceState {
  readonly statusName: PlaceStatus = 'VISITED';

  canRate(): boolean { return true; }
  canEditReview(): boolean { return true; }
  getStatusLabel(): string { return '방문 완료'; }

  markAsVisited(): Partial<Place> {
    throw new Error('이미 방문 완료된 장소입니다. 정보 수정 기능을 이용하세요.');
  }

  revertToWish(): Partial<Place> {
    return { status: 'WISH', rating: null, review: '', willRevisit: false };
  }
}

export class PlaceStateFactory {
  static getState(status: PlaceStatus): IPlaceState {
    return status === 'VISITED' ? new VisitedState() : new WishState();
  }
}
