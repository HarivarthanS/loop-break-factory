export interface CrazyGamesGameSettings {
  disableChat: boolean;
  muteAudio: boolean;
}

export interface CrazyGamesSystemInfo {
  countryCode: string;
  device: {
    type: 'desktop' | 'tablet' | 'mobile';
  };
  os: {
    name: string;
    version: string;
  };
  browser: {
    name: string;
    version: string;
  };
}

export interface CrazyGamesAdCallbacks {
  adStarted: () => void;
  adFinished: () => void;
  adError: (error: { code: string; message: string }) => void;
}

export interface CrazyGamesSDKInstance {
  environment: 'crazygames' | 'local' | 'disabled' | 'uninitialized';
  init(): Promise<void>;
  ad: {
    requestAd(type: 'midgame' | 'rewarded', callbacks: CrazyGamesAdCallbacks): void;
    hasAdblock(): Promise<boolean>;
  };
  game: {
    settings: CrazyGamesGameSettings;
    isOfflineMode?: boolean;
    addSettingsChangeListener(listener: (settings: CrazyGamesGameSettings) => void): void;
    removeSettingsChangeListener(listener: (settings: CrazyGamesGameSettings) => void): void;
    gameplayStart(): void;
    gameplayStop(): void;
    loadingStart(): void;
    loadingStop(): void;
    happytime(): void;
    reportGameCompletedPercentage(percentage: number): void;
    setGameContext(context: Record<string, string | number>): void;
    clearGameContext(): void;
  };
  user: {
    isUserAccountAvailable: boolean;
    systemInfo: CrazyGamesSystemInfo;
  };
  data?: {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
    clear(): void;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesSDKInstance;
    };
  }
}

export {};
