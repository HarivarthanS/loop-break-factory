// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { createPlatformAdapter, StandaloneAdapter } from '../src/platform/PlatformAdapter';
import { StorageManager } from '../src/platform/StorageManager';

describe('StorageManager & Isolated PlatformAdapter', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('persists factory investigation state and settings locally without a server', () => {
    const s1 = new StorageManager();
    const state = s1.getFactoryState();
    state.flags.prodKeycard = true;
    state.discoveredClues.push('s1_wake_note');
    state.currentSector = 'sector2';
    s1.setFactoryState(state);
    s1.updateSettings({ quality: 'high', showTouchControls: 'always' });

    const s2 = new StorageManager();
    expect(s2.getFactoryState().flags.prodKeycard).toBe(true);
    expect(s2.getFactoryState().discoveredClues).toContain('s1_wake_note');
    expect(s2.getFactoryState().currentSector).toBe('sector2');
    expect(s2.getSettings().quality).toBe('high');
    expect(s2.getSettings().showTouchControls).toBe('always');
  });

  it('uses StandaloneAdapter when CrazyGames SDK is absent so core game runs offline', async () => {
    const adapter = createPlatformAdapter();
    expect(adapter).toBeInstanceOf(StandaloneAdapter);
    await expect(adapter.init()).resolves.toBeUndefined();
    expect(() => adapter.gameplayStart()).not.toThrow();
    expect(() => adapter.gameplayStop()).not.toThrow();
    expect(() => adapter.happytime()).not.toThrow();
  });
});
