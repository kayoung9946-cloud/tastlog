import {
  collection, addDoc, updateDoc, deleteDoc, doc,
  onSnapshot, query, orderBy, type Unsubscribe
} from 'firebase/firestore';
import { FirebaseManager } from '../core/FirebaseManager';
import type { Place } from '../types/place';

export type PlaceObserver = (places: Place[], error?: Error) => void;

export interface IPlaceRepository {
  add(place: Omit<Place, 'id'>): Promise<string>;
  update(id: string, data: Partial<Place>): Promise<void>;
  delete(id: string): Promise<void>;
  subscribe(observer: PlaceObserver): Unsubscribe;
}

export class FirestorePlaceRepository implements IPlaceRepository {
  private readonly collectionRef = collection(FirebaseManager.getInstance().db, 'places');

  async add(place: Omit<Place, 'id'>): Promise<string> {
    const docRef = await addDoc(this.collectionRef, place);
    return docRef.id;
  }

  async update(id: string, data: Partial<Place>): Promise<void> {
    const docRef = doc(FirebaseManager.getInstance().db, 'places', id);
    await updateDoc(docRef, data);
  }

  async delete(id: string): Promise<void> {
    const docRef = doc(FirebaseManager.getInstance().db, 'places', id);
    await deleteDoc(docRef);
  }

  subscribe(observer: PlaceObserver): Unsubscribe {
    const q = query(this.collectionRef, orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (snapshot) => {
        const places: Place[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Place, 'id'>),
        }));
        observer(places);
      },
      (error) => {
        observer([], error);
      }
    );
  }
}
