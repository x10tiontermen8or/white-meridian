import type { GameState } from './types';

const ALLOWED_TRANSITIONS: Record<GameState, readonly GameState[]> = {
  TITLE: ['PLAYING'],
  PLAYING: ['PAUSED', 'UPGRADE', 'SECTOR_CLEAR', 'GAMEOVER', 'VICTORY', 'TITLE'],
  UPGRADE: ['PLAYING', 'SECTOR_CLEAR', 'PAUSED', 'TITLE'],
  SECTOR_CLEAR: ['PLAYING', 'UPGRADE', 'VICTORY', 'TITLE'],
  PAUSED: ['PLAYING', 'UPGRADE', 'TITLE'],
  GAMEOVER: ['PLAYING', 'TITLE'],
  VICTORY: ['PLAYING', 'TITLE'],
};

export type StateChangeListener = (next: GameState, prev: GameState) => void;

export class StateMachine {
  private current: GameState = 'TITLE';
  private previousBeforePause: GameState = 'PLAYING';
  private listeners: Set<StateChangeListener> = new Set();

  get state(): GameState {
    return this.current;
  }

  get resumeState(): GameState {
    return this.previousBeforePause;
  }

  canTransition(next: GameState): boolean {
    if (next === this.current) return false;
    return ALLOWED_TRANSITIONS[this.current].includes(next);
  }

  transition(next: GameState): boolean {
    if (!this.canTransition(next)) return false;
    const prev = this.current;
    if (next === 'PAUSED' && (prev === 'PLAYING' || prev === 'UPGRADE')) {
      this.previousBeforePause = prev;
    }
    this.current = next;
    for (const listener of this.listeners) {
      listener(next, prev);
    }
    return true;
  }

  force(next: GameState): void {
    const prev = this.current;
    this.current = next;
    if (next !== prev) {
      for (const listener of this.listeners) {
        listener(next, prev);
      }
    }
  }

  subscribe(listener: StateChangeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
