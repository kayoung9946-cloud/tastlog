import type { Place, PlaceCategory, PlaceStatus } from '../types/place';

export class PlaceBuilder {
  private place: Partial<Place> = {
    status: 'WISH',
    rating: null,
    signatureMenu: '',
    review: '',
    willRevisit: false,
    isPublic: true,
  };

  setOwner(ownerId: string, ownerName: string): this {
    this.place.ownerId = ownerId;
    this.place.ownerName = ownerName;
    return this;
  }

  setBasicInfo(name: string, category: PlaceCategory): this {
    this.place.name = name.trim();
    this.place.category = category;
    return this;
  }

  setStatus(status: PlaceStatus): this {
    this.place.status = status;
    if (status === 'WISH') {
      this.place.rating = null;
      this.place.review = '';
      this.place.willRevisit = false;
    }
    return this;
  }

  setVisitDetails(rating: number, signatureMenu: string, review: string, willRevisit: boolean): this {
    if (this.place.status !== 'VISITED') {
      throw new Error('방문 완료(VISITED) 상태에서만 평점과 후기를 설정할 수 있습니다.');
    }
    this.place.rating = rating;
    this.place.signatureMenu = signatureMenu.trim();
    this.place.review = review.trim();
    this.place.willRevisit = willRevisit;
    return this;
  }

  setPublic(isPublic: boolean): this {
    this.place.isPublic = isPublic;
    return this;
  }

  build(): Omit<Place, 'id'> {
    if (!this.place.ownerId || !this.place.name || !this.place.category) {
      throw new Error('필수 필드(작성자, 가게명, 카테고리)가 누락되었습니다.');
    }
    return {
      ownerId: this.place.ownerId,
      ownerName: this.place.ownerName || '익명 미식가',
      name: this.place.name,
      category: this.place.category,
      status: this.place.status || 'WISH',
      rating: this.place.rating ?? null,
      signatureMenu: this.place.signatureMenu || '',
      review: this.place.review || '',
      willRevisit: this.place.willRevisit ?? false,
      isPublic: this.place.isPublic ?? true,
      createdAt: Date.now(),
    };
  }
}
