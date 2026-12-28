/**
 * Platform-agnostic boundary so LOOP//BREAK: THE FACTORY runs 100% independently
 * offline/standalone (Basic Launch) and optionally bridges to CrazyGames SDK v3 (Full Launch).
 */
export interface PlatformAdapter {
  readonly name: string;
  init(onMuteChange?: (muted: boolean) => void): Promise<void>;
  loadingStart(): void;
  loadingStop(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  setContext(data: Record<string, string | number>): void;
  clearContext(): void;
  reportCompletion(percentage: number): void;
  happytime(): void;
  dispose(): void;
}

export class StandaloneAdapter implements PlatformAdapter {
  public readonly name = 'standalone';
  public async init(): Promise<void> {}
  public loadingStart(): void {}
  public loadingStop(): void {}
  public gameplayStart(): void {}
  public gameplayStop(): void {}
  public setContext(): void {}
  public clearContext(): void {}
  public reportCompletion(): void {}
  public happytime(): void {}
  public dispose(): void {}
}

export class CrazyGamesOptionalAdapter implements PlatformAdapter {
  public readonly name = 'crazygames';
  private available = false;
  private gameplayActive = false;
  private lastCallMs = 0;
  private pendingTimer: number | null = null;
  private listener: ((s: { muteAudio: boolean }) => void) | null = null;

  public async init(onMuteChange?: (muted: boolean) => void): Promise<void> {
    const sdk = typeof window !== 'undefined' ? window.CrazyGames?.SDK : undefined;
    if (!sdk) {
      this.available = false;
      return;
    }
    try {
      await Promise.race([
        sdk.init(),
        new Promise<void>((resolve) => setTimeout(resolve, 2000)),
      ]);
      this.available = sdk.environment === 'crazygames' || sdk.environment === 'local';
      if (this.available) {
        onMuteChange?.(Boolean(sdk.game.settings?.muteAudio));
        this.listener = (s) => onMuteChange?.(Boolean(s.muteAudio));
        sdk.game.addSettingsChangeListener(this.listener as never);
      }
    } catch {
      this.available = false;
    }
  }

  public loadingStart(): void {
    if (!this.available) return;
    try {
      window.CrazyGames?.SDK?.game.loadingStart();
    } catch {}
  }

  public loadingStop(): void {
    if (!this.available) return;
    try {
      window.CrazyGames?.SDK?.game.loadingStop();
    } catch {}
  }

  private scheduleGameplay(active: boolean): void {
    if (!this.available || this.gameplayActive === active) return;
    if (this.pendingTimer !== null) {
      clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    const now = performance.now();
    const elapsed = now - this.lastCallMs;
    if (elapsed >= 1100) {
      this.gameplayActive = active;
      this.lastCallMs = now;
      try {
        if (active) window.CrazyGames?.SDK?.game.gameplayStart();
        else window.CrazyGames?.SDK?.game.gameplayStop();
      } catch {}
    } else {
      this.pendingTimer = window.setTimeout(() => {
        this.pendingTimer = null;
        this.scheduleGameplay(active);
      }, 1120 - elapsed);
    }
  }

  public gameplayStart(): void {
    this.scheduleGameplay(true);
  }

  public gameplayStop(): void {
    this.scheduleGameplay(false);
  }

  public setContext(data: Record<string, string | number>): void {
    if (!this.available) return;
    try {
      window.CrazyGames?.SDK?.game.setGameContext(data);
    } catch {}
  }

  public clearContext(): void {
    if (!this.available) return;
    try {
      window.CrazyGames?.SDK?.game.clearGameContext();
    } catch {}
  }

  public reportCompletion(percentage: number): void {
    if (!this.available) return;
    try {
      window.CrazyGames?.SDK?.game.reportGameCompletedPercentage(percentage);
    } catch {}
  }

  public happytime(): void {
    if (!this.available) return;
    try {
      window.CrazyGames?.SDK?.game.happytime();
    } catch {}
  }

  public dispose(): void {
    if (this.pendingTimer !== null) clearTimeout(this.pendingTimer);
    if (this.available && this.listener) {
      try {
        window.CrazyGames?.SDK?.game.removeSettingsChangeListener(this.listener as never);
      } catch {}
    }
  }
}

export function createPlatformAdapter(): PlatformAdapter {
  if (typeof window !== 'undefined' && window.CrazyGames?.SDK) {
    return new CrazyGamesOptionalAdapter();
  }
  return new StandaloneAdapter();
}
