import { describe, it, expect, vi } from 'vitest';
import { PlaceBuilder } from '../models/PlaceBuilder';
import { PlaceStateFactory } from '../states/PlaceState';
import {
  HighestRatingSortStrategy,
  RevisitPrioritySortStrategy,
  PlaceStatsCalculator,
} from '../strategies/PlaceStrategy';
import { ValidatedPlaceRepository } from '../decorators/ValidatedPlaceRepository';
import type { IPlaceRepository } from '../repositories/PlaceRepository';
import { CommandManager, AddPlaceCommand } from '../commands/PlaceCommands';
import type { Place } from '../types/place';

describe('TasteLog 디자인 패턴 및 핵심 서비스 규칙 검증', () => {
  it('[Builder 패턴] 방문 전(WISH) 상태 객체 생성 시 평점과 후기는 null/빈값으로 초기화된다', () => {
    const place = new PlaceBuilder()
      .setOwner('user1', '테스터')
      .setBasicInfo('연남동 파스타', 'RESTAURANT')
      .setStatus('WISH')
      .build();

    expect(place.name).toBe('연남동 파스타');
    expect(place.status).toBe('WISH');
    expect(place.rating).toBeNull();
  });

  it('[State 패턴] 방문 전(WISH) 상태에서는 평점 입력이 불가하며, 방문 완료 전환 시 상태가 변경된다', () => {
    const wishState = PlaceStateFactory.getState('WISH');
    expect(wishState.canRate()).toBe(false);

    const dummyPlace: Place = {
      ownerId: 'u1', ownerName: '테스터', name: '카페', category: 'CAFE',
      status: 'WISH', rating: null, signatureMenu: '', review: '', willRevisit: false,
      isPublic: true, createdAt: Date.now()
    };

    const updated = wishState.markAsVisited(dummyPlace, 4.5, '아인슈페너', '맛있음', true);
    expect(updated.status).toBe('VISITED');
    expect(updated.rating).toBe(4.5);
  });

  it('[Decorator 패턴] 평점이 0.5 단위가 아니거나 범위를 벗어나면 저장을 차단한다', async () => {
    const mockRepo: IPlaceRepository = {
      add: vi.fn().mockResolvedValue('mock-id'),
      update: vi.fn(),
      delete: vi.fn(),
      subscribe: vi.fn(),
    };
    const validatedRepo = new ValidatedPlaceRepository(mockRepo);

    const invalidPlace: Omit<Place, 'id'> = {
      ownerId: 'u1', ownerName: '테스터', name: '테스트식당', category: 'RESTAURANT',
      status: 'VISITED', rating: 4.3, signatureMenu: '김치찌개', review: '굿',
      willRevisit: true, isPublic: true, createdAt: Date.now()
    };

    await expect(validatedRepo.add(invalidPlace)).rejects.toThrow('0.5 단위');
    expect(mockRepo.add).not.toHaveBeenCalled();
  });

  it('[Strategy 패턴] 평점 높은순 정렬 및 미식 통계 계산이 정확히 동작한다', () => {
    const samplePlaces: Place[] = [
      { id: '1', ownerId: 'u1', ownerName: 'A', name: '식당A', category: 'RESTAURANT', status: 'VISITED', rating: 3.5, signatureMenu: '', review: '', willRevisit: false, isPublic: true, createdAt: 100 },
      { id: '2', ownerId: 'u1', ownerName: 'A', name: '식당B', category: 'CAFE', status: 'VISITED', rating: 5.0, signatureMenu: '', review: '', willRevisit: true, isPublic: true, createdAt: 200 },
      { id: '3', ownerId: 'u1', ownerName: 'A', name: '식당C', category: 'DESSERT', status: 'WISH', rating: null, signatureMenu: '', review: '', willRevisit: false, isPublic: true, createdAt: 300 },
    ];

    const sorted = new HighestRatingSortStrategy().sort(samplePlaces);
    expect(sorted[0].name).toBe('식당B');

    const revisitSorted = new RevisitPrioritySortStrategy().sort(samplePlaces);
    expect(revisitSorted[0].name).toBe('식당B');

    const stats = PlaceStatsCalculator.calculate(samplePlaces);
    expect(stats.totalCount).toBe(3);
    expect(stats.visitedCount).toBe(2);
    expect(stats.visitRate).toBe(67);
    expect(stats.averageRating).toBe(4.3);
    expect(stats.revisitRate).toBe(50);
  });

  it('[Command 패턴] 등록 명령 실행 및 Undo(실행 취소) 호출 시 삭제 메서드가 동작한다', async () => {
    const mockRepo: IPlaceRepository = {
      add: vi.fn().mockResolvedValue('new-doc-123'),
      update: vi.fn(),
      delete: vi.fn().mockResolvedValue(undefined),
      subscribe: vi.fn(),
    };
    const manager = new CommandManager();
    const newPlace = new PlaceBuilder()
      .setOwner('u1', '테스터')
      .setBasicInfo('성수 베이커리', 'DESSERT')
      .build();

    await manager.executeCommand(new AddPlaceCommand(mockRepo, newPlace));
    expect(mockRepo.add).toHaveBeenCalledTimes(1);
    expect(manager.canUndo()).toBe(true);

    await manager.undoLast();
    expect(mockRepo.delete).toHaveBeenCalledWith('new-doc-123');
  });
});
