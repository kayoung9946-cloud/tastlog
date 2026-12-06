import type { IPlaceRepository } from '../repositories/PlaceRepository';
import type { Place } from '../types/place';
import { PlaceStateFactory } from '../states/PlaceState';

export interface ICommand {
  readonly description: string;
  execute(): Promise<void>;
  undo?(): Promise<void>;
}

export class AddPlaceCommand implements ICommand {
  readonly description: string;
  private repo: IPlaceRepository;
  private place: Omit<Place, 'id'>;
  private createdId: string | null = null;

  constructor(repo: IPlaceRepository, place: Omit<Place, 'id'>) {
    this.repo = repo;
    this.place = place;
    this.description = `'${place.name}' 등록`;
  }

  async execute(): Promise<void> {
    this.createdId = await this.repo.add(this.place);
  }

  async undo(): Promise<void> {
    if (this.createdId) {
      await this.repo.delete(this.createdId);
    }
  }
}

export class MarkVisitedCommand implements ICommand {
  readonly description: string;
  private repo: IPlaceRepository;
  private place: Place;
  private details: { rating: number; signatureMenu: string; review: string; willRevisit: boolean };

  constructor(
    repo: IPlaceRepository,
    place: Place,
    details: { rating: number; signatureMenu: string; review: string; willRevisit: boolean }
  ) {
    this.repo = repo;
    this.place = place;
    this.details = details;
    this.description = `'${place.name}' 방문 완료 처리`;
  }

  async execute(): Promise<void> {
    if (!this.place.id) throw new Error('장소 ID가 없습니다.');
    const state = PlaceStateFactory.getState(this.place.status);
    const updatedFields = state.markAsVisited(
      this.place,
      this.details.rating,
      this.details.signatureMenu,
      this.details.review,
      this.details.willRevisit
    );
    await this.repo.update(this.place.id, updatedFields);
  }

  async undo(): Promise<void> {
    if (!this.place.id) return;
    const state = PlaceStateFactory.getState('VISITED');
    await this.repo.update(this.place.id, state.revertToWish());
  }
}

export class DeletePlaceCommand implements ICommand {
  readonly description: string;
  private repo: IPlaceRepository;
  private backupPlace: Place;

  constructor(repo: IPlaceRepository, place: Place) {
    this.repo = repo;
    this.backupPlace = { ...place };
    this.description = `'${place.name}' 삭제`;
  }

  async execute(): Promise<void> {
    if (!this.backupPlace.id) throw new Error('삭제할 장소 ID가 없습니다.');
    await this.repo.delete(this.backupPlace.id);
  }

  async undo(): Promise<void> {
    const { id: _id, ...rest } = this.backupPlace;
    await this.repo.add(rest);
  }
}

export class CommandManager {
  private history: ICommand[] = [];

  async executeCommand(command: ICommand): Promise<void> {
    await command.execute();
    if (command.undo) {
      this.history.push(command);
    }
  }

  canUndo(): boolean {
    return this.history.length > 0;
  }

  getLastCommandDescription(): string | null {
    return this.history.length > 0 ? this.history[this.history.length - 1].description : null;
  }

  async undoLast(): Promise<string | null> {
    const command = this.history.pop();
    if (command && command.undo) {
      await command.undo();
      return command.description;
    }
    return null;
  }
}
