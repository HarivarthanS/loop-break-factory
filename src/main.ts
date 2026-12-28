import './ui/styles.css';
import { AssetManager } from './engine/AssetManager';
import { AudioEngine } from './engine/AudioEngine';
import { RendererPipeline } from './engine/RendererPipeline';
import { FactorySession } from './gameplay/FactorySession';
import { TouchInputManager } from './input/TouchInputManager';
import { createPlatformAdapter } from './platform/PlatformAdapter';
import { StorageManager } from './platform/StorageManager';
import { UIManager } from './ui/UIManager';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const uiRoot = document.getElementById('ui-root') as HTMLElement;
  const appRoot = document.getElementById('app') as HTMLElement;

  const storage = new StorageManager();
  const audio = new AudioEngine();
  audio.bindMobileUnlock();

  const platform = createPlatformAdapter();
  const pipeline = new RendererPipeline(canvas, storage.getSettings().quality);
  const assets = new AssetManager();
  const ui = new UIManager(uiRoot, storage);

  const handleResize = () => {
    pipeline.setSize(window.innerWidth, window.innerHeight);
    ui.syncTouchVisibility();
  };
  handleResize();
  window.addEventListener('resize', handleResize);
  window.addEventListener('orientationchange', () => setTimeout(handleResize, 80));

  let session!: FactorySession;
  const input = new TouchInputManager(
    appRoot,
    {
      joystickBase: ui.joystickBase,
      joystickKnob: ui.joystickKnob,
      btnInteract: ui.btnInteract,
      btnJump: ui.btnJump,
      btnCrouch: ui.btnCrouch,
      btnSprint: ui.btnSprint,
    },
    {
      onToggleDossier: () => ui.openDossierModal(),
      onPause: () => session?.setPaused(!session.isPaused()),
      onAnyGesture: () => audio.unlockFromGesture(),
    }
  );

  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  ui.setLoadingProgress(0.2, 'INITIALIZING SYSTEM...');
  await platform.init((muted) => audio.setPlatformMuted(muted));
  platform.loadingStart();

  ui.setLoadingProgress(0.4, 'LOADING INDUSTRIAL FACILITY...');
  await assets.loadAll((pct) => {
    ui.setLoadingProgress(0.4 + pct * 0.58, 'BUILDING SUB-LEVEL 09...');
  });

  session = new FactorySession(pipeline, assets, audio, storage, platform, input, {
    onHud: (hud) => ui.updateHud(hud),
    onClueModal: (clue) => ui.openClueModal(clue),
    onKeypadModal: (id, title, sub) => ui.openKeypadModal(id, title, sub),
    onCircuitModal: () => ui.openCircuitModal(),
    onFinaleModal: (cluesCount, secretsCount) => ui.openFinaleModal(cluesCount, secretsCount),
    onPausedChanged: (paused) => ui.showPaused(paused),
  });
  ui.attachSession(session);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pipeline.setHiddenPaused(true);
      audio.suspendForBackground();
      input.resetTouches();
      if (session.isRunning() && !session.isPaused()) {
        session.setPaused(true);
      }
    } else {
      pipeline.setHiddenPaused(false);
      audio.resumeFromForeground();
    }
  });
  window.addEventListener('blur', () => input.resetTouches());

  platform.loadingStop();
  ui.setLoadingProgress(1, 'READY');
  session.startMenuPreview();
  audio.preloadInBackground();
  ui.showScreen('menu');
}

bootstrap().catch((err) => {
  console.error('LOOP//BREAK: THE FACTORY startup failed:', err);
});
