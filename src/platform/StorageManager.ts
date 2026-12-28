import { createInitialFactoryState } from '../gameplay/FactoryPuzzleLogic';
import { DEFAULT_SETTINGS, FactoryMemoryState, GameSettings } from '../types/factory';

const SAVE_KEY = 'loop_break_factory_v1';

interface PersistedBundle {
  factory: FactoryMemoryState;
  settings: GameSettings;
}

export class StorageManager {
  private data: PersistedBundle;

  constructor() {
    this.data = this.load();
  }

  private load(): PersistedBundle {
    const fallback: PersistedBundle = {
      factory: createInitialFactoryState(),
      settings: { ...DEFAULT_SETTINGS },
    };
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SAVE_KEY) : null;
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<PersistedBundle>;
      return {
        factory: {
          ...createInitialFactoryState(),
          ...(parsed.factory ?? {}),
        },
        settings: {
          ...DEFAULT_SETTINGS,
          ...(parsed.settings ?? {}),
        },
      };
    } catch {
      return fallback;
    }
  }

  public save(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
      }
    } catch {}
  }

  public getFactoryState(): FactoryMemoryState {
    return this.data.factory;
  }

  public setFactoryState(state: FactoryMemoryState): void {
    this.data.factory = state;
    this.save();
  }

  public getSettings(): GameSettings {
    return this.data.settings;
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    this.data.settings = { ...this.data.settings, ...partial };
    this.save();
  }

  public resetStory(): void {
    this.data.factory = createInitialFactoryState();
    this.save();
  }
}
