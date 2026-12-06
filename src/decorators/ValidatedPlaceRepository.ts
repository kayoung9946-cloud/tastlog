import type { IPlaceRepository, PlaceObserver } from '../repositories/PlaceRepository';
import type { Place } from '../types/place';
import type { Unsubscribe } from 'firebase/firestore';

export class ValidatedPlaceRepository implements IPlaceRepository {
  private wrapped: IPlaceRepository;

  constructor(repository: IPlaceRepository) {
    this.wrapped = repository;
  }

  private validateRating(rating: number | null | undefined) {
    if (rating === null || rating === undefined) return;
    if (rating < 1.0 || rating > 5.0 || (rating * 10) % 5 !== 0) {
      throw new Error('평점은 1.0 ~ 5.0 사이의 0.5 단위만 입력할 수 있습니다.');
    }
  }

  async add(place: Omit<Place, 'id'>): Promise<string> {
    if (!place.name || place.name.trim().length === 0) {
      throw new Error('가게 이름은 필수 입력 항목입니다.');
    }
    if (place.status === 'WISH' && place.rating !== null) {
      throw new Error('방문 전(위시리스트) 상태에서는 평점을 등록할 수 없습니다.');
    }
    if (place.status === 'VISITED') {
      if (place.rating === null) throw new Error('방문 완료 상태에서는 평점이 필수입니다.');
      this.validateRating(place.rating);
    }
    return this.wrapped.add(place);
  }

  async update(id: string, data: Partial<Place>): Promise<void> {
    if (data.name !== undefined && data.name.trim().length === 0) {
      throw new Error('가게 이름은 비워둘 수 없습니다.');
    }
    if (data.status === 'WISH' && data.rating !== undefined && data.rating !== null) {
      throw new Error('방문 전(위시리스트) 상태에서는 평점을 가질 수 없습니다.');
    }
    if (data.rating !== undefined) {
      this.validateRating(data.rating);
    }
    return this.wrapped.update(id, data);
  }

  async delete(id: string): Promise<void> {
    return this.wrapped.delete(id);
  }

  subscribe(observer: PlaceObserver): Unsubscribe {
    return this.wrapped.subscribe(observer);
  }
}
