import type { Place } from '../types/place';

export interface ISortStrategy {
  readonly name: string;
  sort(places: Place[]): Place[];
}

export class LatestSortStrategy implements ISortStrategy {
  readonly name = '최신 등록순';
  sort(places: Place[]): Place[] {
    return [...places].sort((a, b) => b.createdAt - a.createdAt);
  }
}

export class HighestRatingSortStrategy implements ISortStrategy {
  readonly name = '평점 높은순';
  sort(places: Place[]): Place[] {
    return [...places].sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
  }
}

export class RevisitPrioritySortStrategy implements ISortStrategy {
  readonly name = '재방문 의사 우선';
  sort(places: Place[]): Place[] {
    return [...places].sort((a, b) => {
      if (a.willRevisit === b.willRevisit) return (b.rating ?? 0) - (a.rating ?? 0);
      return a.willRevisit ? -1 : 1;
    });
  }
}

export interface PlaceStats {
  totalCount: number;
  visitedCount: number;
  visitRate: number;
  averageRating: number;
  revisitRate: number;
}

export class PlaceStatsCalculator {
  static calculate(places: Place[]): PlaceStats {
    const totalCount = places.length;
    const visitedPlaces = places.filter((p) => p.status === 'VISITED');
    const visitedCount = visitedPlaces.length;
    const visitRate = totalCount === 0 ? 0 : Math.round((visitedCount / totalCount) * 100);
    const ratedPlaces = visitedPlaces.filter((p) => p.rating !== null);
    const averageRating =
      ratedPlaces.length === 0
        ? 0
        : Number((ratedPlaces.reduce((sum, p) => sum + (p.rating || 0), 0) / ratedPlaces.length).toFixed(1));
    const revisitCount = visitedPlaces.filter((p) => p.willRevisit).length;
    const revisitRate = visitedCount === 0 ? 0 : Math.round((revisitCount / visitedCount) * 100);

    return { totalCount, visitedCount, visitRate, averageRating, revisitRate };
  }
}
