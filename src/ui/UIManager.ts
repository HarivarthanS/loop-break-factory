import {
  BREAKER_VALUES,
  TARGET_MEGAWATTS,
} from '../gameplay/FactoryPuzzleLogic';
import { FactorySession, HudState } from '../gameplay/FactorySession';
import { SECTOR_INFO } from '../gameplay/factoryWorldData';
import { CLUE_DATABASE, getAllCluesList } from '../gameplay/narrativeData';
import { StorageManager } from '../platform/StorageManager';
import { AppScreen, ClueDef, QualityPreset, SectorId } from '../types/factory';

export class UIManager {
  private root: HTMLElement;
  private storage: StorageManager;
  private session: FactorySession | null = null;

  private screenLoading!: HTMLElement;
  private screenMenu!: HTMLElement;
  private screenSettings!: HTMLElement;
  private screenCredits!: HTMLElement;
  private hudLayer!: HTMLElement;
  private touchControlsWrap!: HTMLElement;

  private modalPause!: HTMLElement;
  private modalClue!: HTMLElement;
  private modalDossier!: HTMLElement;
  private modalKeypad!: HTMLElement;
  private modalCircuit!: HTMLElement;
  private modalFinale!: HTMLElement;

  private loadingFill!: HTMLElement;
  private loadingStatus!: HTMLElement;

  private reticle!: HTMLElement;
  private hudSectorCode!: HTMLElement;
  private hudSectorName!: HTMLElement;
  private hudObjective!: HTMLElement;
  private hudLogCount!: HTMLElement;
  private hudPrompt!: HTMLElement;
  private hudToast!: HTMLElement;

  public joystickBase!: HTMLElement;
  public joystickKnob!: HTMLElement;
  public btnInteract!: HTMLElement;
  public btnJump!: HTMLElement;
  public btnCrouch!: HTMLElement;
  public btnSprint!: HTMLElement;

  private activeKeypadId: 's1_bay_keypad' | 's4_director_keypad' = 's1_bay_keypad';
  private keypadBuffer = '';
  private btnContinue!: HTMLButtonElement;

  constructor(root: HTMLElement, storage: StorageManager) {
    this.root = root;
    this.storage = storage;
    this.renderDOM();
    this.bindEvents();
    this.syncTouchVisibility();
  }

  public attachSession(session: FactorySession): void {
    this.session = session;
  }

  private renderDOM(): void {
    this.root.innerHTML = `
      <!-- LOADING -->
      <div id="screen-loading" class="screen screen-backdrop active" data-ui-interactive="true">
        <h1 class="brand-title">LOOP<span>//</span>BREAK</h1>
        <p class="brand-sub">THE FACTORY // SUB-LEVEL 09</p>
        <div class="progress-track"><div id="loading-fill" class="progress-fill"></div></div>
        <div id="loading-status" style="margin-top:10px;font-size:11px;color:#94a6bd;letter-spacing:0.12em;">INITIALIZING FACILITY...</div>
      </div>

      <!-- MAIN MENU -->
      <div id="screen-menu" class="screen screen-backdrop" data-ui-interactive="true">
        <div class="card" style="text-align:center;">
          <h1 class="brand-title">LOOP<span>//</span>BREAK</h1>
          <p class="brand-sub">THE FACTORY // EXPLORATION MYSTERY</p>
          <p style="font-size:12px;color:#b8c7da;line-height:1.55;margin:0 0 18px;">
            You awaken inside an automated industrial complex with no memory of how you arrived.
            Explore five interconnected departments, uncover hidden records, and discover what the factory truly produces.
          </p>
          <div class="btn-stack">
            <button id="btn-menu-continue" class="btn btn-primary">ENTER FACTORY</button>
            <button id="btn-menu-new" class="btn">NEW INVESTIGATION</button>
            <button id="btn-menu-settings" class="btn">SETTINGS</button>
            <button id="btn-menu-credits" class="btn">CREDITS</button>
          </div>
          <p style="margin:16px 0 0;font-size:11px;color:#94a6bd;">
            Mobile: Touch Left Move / Right Look &nbsp;|&nbsp; Desktop: Click View + WASD + E
          </p>
        </div>
      </div>

      <!-- SETTINGS -->
      <div id="screen-settings" class="screen screen-backdrop" data-ui-interactive="true">
        <div class="card">
          <div class="section-header">
            <h2>SYSTEM SETTINGS</h2>
            <button id="btn-settings-back" class="btn btn-sm">BACK</button>
          </div>
          <div class="setting-row">
            <div class="setting-label"><span>GRAPHICS QUALITY</span><strong id="val-quality">MEDIUM</strong></div>
            <div class="segmented" id="quality-seg">
              <button class="seg-btn" data-q="low">LOW</button>
              <button class="seg-btn" data-q="medium">MEDIUM</button>
              <button class="seg-btn" data-q="high">HIGH</button>
            </div>
          </div>
          <div class="setting-row">
            <div class="setting-label"><span>TOUCH CONTROLS</span><strong id="val-touch">AUTO</strong></div>
            <div class="segmented" id="touch-seg">
              <button class="seg-btn" data-t="auto">AUTO</button>
              <button class="seg-btn" data-t="always">ON</button>
              <button class="seg-btn" data-t="off">OFF</button>
            </div>
          </div>
          <div class="setting-row">
            <div class="setting-label"><span>AMBIENCE VOLUME</span><strong id="val-music">50%</strong></div>
            <input id="rng-music" type="range" min="0" max="100" value="50" />
          </div>
          <div class="setting-row">
            <div class="setting-label"><span>SFX VOLUME</span><strong id="val-sfx">85%</strong></div>
            <input id="rng-sfx" type="range" min="0" max="100" value="85" />
          </div>
          <div class="setting-row">
            <div class="setting-label"><span>LOOK SENSITIVITY</span><strong id="val-cam">1.0x</strong></div>
            <input id="rng-cam" type="range" min="30" max="220" value="100" />
          </div>
          <div class="setting-row">
            <div class="setting-label"><span>JOYSTICK SENSITIVITY</span><strong id="val-joy">1.0x</strong></div>
            <input id="rng-joy" type="range" min="50" max="200" value="100" />
          </div>
          <div class="row-between">
            <span style="font-size:11px;font-weight:700;color:#94a6bd;">HAPTIC FEEDBACK</span>
            <button id="btn-haptics" class="btn btn-sm">ENABLED</button>
          </div>
        </div>
      </div>

      <!-- CREDITS -->
      <div id="screen-credits" class="screen screen-backdrop" data-ui-interactive="true">
        <div class="card" style="text-align:center;">
          <div class="section-header">
            <h2>CREDITS</h2>
            <button id="btn-credits-back" class="btn btn-sm">BACK</button>
          </div>
          <h3 style="margin:6px 0;letter-spacing:0.14em;">LOOP<span style="color:#38bdf8;">//</span>BREAK: THE FACTORY</h3>
          <p style="font-size:12px;color:#94a6bd;line-height:1.6;">
            First-Person Industrial Exploration Mystery<br/>
            Three.js • TypeScript • WebGL • Procedural Web Audio API<br/>
            Offline-First • Mobile Touch &amp; Desktop Controls
          </p>
        </div>
      </div>

      <!-- GAMEPLAY HUD -->
      <div id="hud-layer">
        <div id="reticle" class="reticle"></div>
        <div class="hud-top">
          <div class="hud-cluster">
            <button id="btn-hud-pause" class="hud-icon-btn" data-ui-interactive="true" aria-label="Pause">II</button>
            <div class="hud-pill" id="btn-dossier" data-ui-interactive="true">
              <div class="hud-sector-tag">
                <small id="hud-sector-code">SECTOR 01</small>
                <span id="hud-sector-name">PRODUCTION</span>
              </div>
            </div>
          </div>
          <div class="hud-cluster">
            <button id="btn-hud-log" class="hud-pill" data-ui-interactive="true">
              <span>DOSSIER</span>
              <span id="hud-log-count" style="color:#38bdf8;">0</span>
            </button>
          </div>
        </div>

        <div id="hud-objective" class="objective-banner"></div>
        <div id="hud-prompt" class="interact-prompt"></div>
        <div id="hud-toast" class="toast-banner"></div>

        <div id="touch-controls-wrap" class="touch-controls">
          <div class="touch-zone-hint">MOVE</div>
          <div id="joystick-base" class="joystick-base"><div id="joystick-knob" class="joystick-knob"></div></div>
          <div class="action-cluster">
            <button id="btn-sprint" class="touch-btn btn-sprint" data-ui-interactive="true">RUN</button>
            <button id="btn-interact" class="touch-btn btn-interact" data-ui-interactive="true">USE</button>
            <button id="btn-crouch" class="touch-btn btn-crouch" data-ui-interactive="true">VENT</button>
            <button id="btn-jump" class="touch-btn btn-jump" data-ui-interactive="true">JUMP</button>
          </div>
        </div>
      </div>

      <!-- PAUSE MODAL -->
      <div id="modal-pause" class="screen screen-backdrop" data-ui-interactive="true">
        <div class="card" style="max-width:360px;text-align:center;">
          <h2 style="margin:0 0 14px;letter-spacing:0.16em;">SIMULATION PAUSED</h2>
          <div class="btn-stack">
            <button id="btn-pause-resume" class="btn btn-primary">RESUME</button>
            <button id="btn-pause-dossier" class="btn">DOSSIER &amp; SECTOR TRANSIT</button>
            <button id="btn-pause-settings" class="btn">SETTINGS</button>
            <button id="btn-pause-menu" class="btn">MAIN MENU</button>
          </div>
        </div>
      </div>

      <!-- CLUE READER MODAL -->
      <div id="modal-clue" class="screen screen-backdrop" data-ui-interactive="true">
        <div class="card" style="max-width:460px;">
          <div class="row-between" style="margin-bottom:8px;">
            <span id="clue-badge" class="badge">DOCUMENT</span>
            <button id="btn-clue-close" class="btn btn-sm">CLOSE</button>
          </div>
          <h2 id="clue-title" style="margin:6px 0 2px;font-size:16px;letter-spacing:0.08em;"></h2>
          <div id="clue-sub" style="font-size:11px;color:#f59e0b;margin-bottom:12px;"></div>
          <p id="clue-body" style="font-size:13px;line-height:1.65;color:#dbe7f5;margin:0;"></p>
        </div>
      </div>

      <!-- DOSSIER & FAST-TRANSIT MODAL -->
      <div id="modal-dossier" class="screen screen-backdrop" data-ui-interactive="true">
        <div class="card">
          <div class="section-header">
            <h2>INVESTIGATION DOSSIER</h2>
            <button id="btn-dossier-close" class="btn btn-sm">CLOSE</button>
          </div>
          <div style="font-size:11px;color:#94a6bd;margin-bottom:6px;letter-spacing:0.1em;">SECTOR TRANSIT (UNLOCKED AREAS)</div>
          <div id="dossier-transit" class="sector-chip-row"></div>
          <div style="font-size:11px;color:#94a6bd;margin-bottom:8px;letter-spacing:0.1em;">COLLECTED EVIDENCE &amp; SECRETS</div>
          <div id="dossier-list" style="max-height:46vh;overflow-y:auto;"></div>
        </div>
      </div>

      <!-- KEYPAD MODAL -->
      <div id="modal-keypad" class="screen screen-backdrop" data-ui-interactive="true">
        <div class="card" style="max-width:340px;">
          <div class="section-header">
            <h2 id="kp-title" style="font-size:13px;">ACCESS KEYPAD</h2>
            <button id="btn-kp-close" class="btn btn-sm">CANCEL</button>
          </div>
          <div id="kp-sub" style="font-size:11px;color:#94a6bd;margin-bottom:10px;"></div>
          <div id="kp-display" class="keypad-display">----</div>
          <div id="kp-msg" style="font-size:11px;color:#f87171;min-height:16px;text-align:center;margin-bottom:8px;"></div>
          <div class="keypad-grid" id="kp-grid">
            <button class="btn" data-k="1">1</button><button class="btn" data-k="2">2</button><button class="btn" data-k="3">3</button>
            <button class="btn" data-k="4">4</button><button class="btn" data-k="5">5</button><button class="btn" data-k="6">6</button>
            <button class="btn" data-k="7">7</button><button class="btn" data-k="8">8</button><button class="btn" data-k="9">9</button>
            <button class="btn" data-k="CLR">CLR</button><button class="btn" data-k="0">0</button><button class="btn btn-primary" data-k="OK">OK</button>
          </div>
        </div>
      </div>

      <!-- CIRCUIT 120 MW LOAD BALANCER MODAL -->
      <div id="modal-circuit" class="screen screen-backdrop" data-ui-interactive="true">
        <div class="card" style="max-width:400px;">
          <div class="section-header">
            <h2>SUBSTATION LOAD BALANCER</h2>
            <button id="btn-circuit-close" class="btn btn-sm">CLOSE</button>
          </div>
          <p style="font-size:12px;color:#94a6bd;margin:0 0 10px;">
            Engage transformer breakers to supply <strong style="color:#38bdf8;">EXACTLY 120 MW</strong> to the Resonator Grid.
          </p>
          <div id="circuit-readout" class="keypad-display">0 MW / 120 MW</div>
          <div class="circuit-grid" id="circuit-breakers"></div>
          <div id="circuit-status" style="font-size:11px;text-align:center;color:#f59e0b;min-height:16px;"></div>
        </div>
      </div>

      <!-- FINALE / THE TRUTH MODAL -->
      <div id="modal-finale" class="screen screen-backdrop" data-ui-interactive="true">
        <div class="card" style="max-width:480px;text-align:center;">
          <span class="badge secret">PROTOCOL COMPLETE // LOOP BROKEN</span>
          <h2 style="margin:10px 0 8px;letter-spacing:0.12em;">SUB-LEVEL 09 UNSEALED</h2>
          <p style="font-size:13px;line-height:1.65;color:#dbe7f5;margin:0 0 14px;">
            As the Resonator Core powers down, the overhead skylight shutters part for the first time in 1,412 days.
            Forty-eight stasis capsules shift to green recovery—Shift 44 awakens intact, and Iteration #418 is finally the last.
          </p>
          <div id="finale-stats" style="font-size:12px;color:#38bdf8;font-weight:700;margin-bottom:16px;"></div>
          <div class="btn-stack">
            <button id="btn-finale-explore" class="btn btn-primary">EXPLORE UNSEALED FACTORY</button>
            <button id="btn-finale-menu" class="btn">RETURN TO TITLE</button>
          </div>
        </div>
      </div>
    `;

    this.screenLoading = this.root.querySelector('#screen-loading')!;
    this.screenMenu = this.root.querySelector('#screen-menu')!;
    this.screenSettings = this.root.querySelector('#screen-settings')!;
    this.screenCredits = this.root.querySelector('#screen-credits')!;
    this.hudLayer = this.root.querySelector('#hud-layer')!;
    this.touchControlsWrap = this.root.querySelector('#touch-controls-wrap')!;

    this.modalPause = this.root.querySelector('#modal-pause')!;
    this.modalClue = this.root.querySelector('#modal-clue')!;
    this.modalDossier = this.root.querySelector('#modal-dossier')!;
    this.modalKeypad = this.root.querySelector('#modal-keypad')!;
    this.modalCircuit = this.root.querySelector('#modal-circuit')!;
    this.modalFinale = this.root.querySelector('#modal-finale')!;

    this.loadingFill = this.root.querySelector('#loading-fill')!;
    this.loadingStatus = this.root.querySelector('#loading-status')!;

    this.reticle = this.root.querySelector('#reticle')!;
    this.hudSectorCode = this.root.querySelector('#hud-sector-code')!;
    this.hudSectorName = this.root.querySelector('#hud-sector-name')!;
    this.hudObjective = this.root.querySelector('#hud-objective')!;
    this.hudLogCount = this.root.querySelector('#hud-log-count')!;
    this.hudPrompt = this.root.querySelector('#hud-prompt')!;
    this.hudToast = this.root.querySelector('#hud-toast')!;

    this.joystickBase = this.root.querySelector('#joystick-base')!;
    this.joystickKnob = this.root.querySelector('#joystick-knob')!;
    this.btnInteract = this.root.querySelector('#btn-interact')!;
    this.btnJump = this.root.querySelector('#btn-jump')!;
    this.btnCrouch = this.root.querySelector('#btn-crouch')!;
    this.btnSprint = this.root.querySelector('#btn-sprint')!;
    this.btnContinue = this.root.querySelector('#btn-menu-continue')!;
  }

  private bindEvents(): void {
    this.btnContinue.addEventListener('click', () => {
      this.showScreen('playing');
      this.session?.startCampaign(false);
    });
    this.root.querySelector('#btn-menu-new')!.addEventListener('click', () => {
      this.showScreen('playing');
      this.session?.startCampaign(true);
    });
    this.root.querySelector('#btn-menu-settings')!.addEventListener('click', () => {
      this.syncSettingsUI();
      this.showScreen('settings');
    });
    this.root.querySelector('#btn-menu-credits')!.addEventListener('click', () => {
      this.showScreen('credits');
    });
    this.root.querySelector('#btn-credits-back')!.addEventListener('click', () => this.showScreen('menu'));
    this.root.querySelector('#btn-settings-back')!.addEventListener('click', () => {
      if (this.session?.isRunning()) {
        this.showScreen('playing');
        this.modalPause.classList.add('active');
      } else {
        this.showScreen('menu');
      }
    });

    // Settings
    this.root.querySelectorAll('#quality-seg .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.storage.updateSettings({ quality: (btn as HTMLElement).dataset.q as QualityPreset });
        this.session?.applySettings();
        this.syncSettingsUI();
      });
    });
    this.root.querySelectorAll('#touch-seg .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.storage.updateSettings({ showTouchControls: (btn as HTMLElement).dataset.t as 'auto' | 'always' | 'off' });
        this.syncTouchVisibility();
        this.syncSettingsUI();
      });
    });

    const rngMusic = this.root.querySelector('#rng-music') as HTMLInputElement;
    const rngSfx = this.root.querySelector('#rng-sfx') as HTMLInputElement;
    const rngCam = this.root.querySelector('#rng-cam') as HTMLInputElement;
    const rngJoy = this.root.querySelector('#rng-joy') as HTMLInputElement;

    rngMusic.addEventListener('input', () => {
      this.storage.updateSettings({ musicVolume: Number(rngMusic.value) / 100 });
      this.session?.applySettings();
      this.syncSettingsUI();
    });
    rngSfx.addEventListener('input', () => {
      this.storage.updateSettings({ sfxVolume: Number(rngSfx.value) / 100 });
      this.session?.applySettings();
      this.syncSettingsUI();
    });
    rngCam.addEventListener('input', () => {
      this.storage.updateSettings({ cameraSensitivity: Number(rngCam.value) / 100 });
      this.session?.applySettings();
      this.syncSettingsUI();
    });
    rngJoy.addEventListener('input', () => {
      this.storage.updateSettings({ joystickSensitivity: Number(rngJoy.value) / 100 });
      this.session?.applySettings();
      this.syncSettingsUI();
    });
    this.root.querySelector('#btn-haptics')!.addEventListener('click', () => {
      this.storage.updateSettings({ hapticsEnabled: !this.storage.getSettings().hapticsEnabled });
      this.syncSettingsUI();
    });

    // HUD & Pause
    this.root.querySelector('#btn-hud-pause')!.addEventListener('click', () => this.session?.setPaused(true));
    this.root.querySelector('#btn-hud-log')!.addEventListener('click', () => this.openDossierModal());
    this.root.querySelector('#btn-dossier')!.addEventListener('click', () => this.openDossierModal());

    this.root.querySelector('#btn-pause-resume')!.addEventListener('click', () => this.session?.setPaused(false));
    this.root.querySelector('#btn-pause-dossier')!.addEventListener('click', () => {
      this.modalPause.classList.remove('active');
      this.openDossierModal();
    });
    this.root.querySelector('#btn-pause-settings')!.addEventListener('click', () => {
      this.modalPause.classList.remove('active');
      this.syncSettingsUI();
      this.screenSettings.classList.add('active');
    });
    this.root.querySelector('#btn-pause-menu')!.addEventListener('click', () => {
      this.modalPause.classList.remove('active');
      this.session?.stopToMenu();
      this.showScreen('menu');
    });

    // Clue & Dossier close
    this.root.querySelector('#btn-clue-close')!.addEventListener('click', () => {
      this.modalClue.classList.remove('active');
      this.session?.setModalOpen(false);
    });
    this.root.querySelector('#btn-dossier-close')!.addEventListener('click', () => {
      this.modalDossier.classList.remove('active');
      if (this.session?.isPaused()) this.modalPause.classList.add('active');
      this.session?.setModalOpen(false);
    });

    // Keypad
    this.root.querySelector('#btn-kp-close')!.addEventListener('click', () => {
      this.modalKeypad.classList.remove('active');
      this.session?.setModalOpen(false);
    });
    this.root.querySelectorAll('#kp-grid button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = (btn as HTMLElement).dataset.k!;
        if (k === 'CLR') {
          this.keypadBuffer = '';
        } else if (k === 'OK') {
          if (!this.session) return;
          const res = this.session.logic.submitKeypad(this.activeKeypadId, this.keypadBuffer);
          this.storage.setFactoryState(this.session.logic.state);
          if (res.ok) {
            this.modalKeypad.classList.remove('active');
            this.session.setModalOpen(false);
            this.session.playAudioCue('door');
            this.session.showToast(res.message, 2.8);
          } else {
            this.session.playAudioCue('locked');
            this.root.querySelector('#kp-msg')!.textContent = res.message;
            this.keypadBuffer = '';
          }
        } else if (this.keypadBuffer.length < 4) {
          this.keypadBuffer += k;
          this.root.querySelector('#kp-msg')!.textContent = '';
        }
        this.root.querySelector('#kp-display')!.textContent = this.keypadBuffer || '----';
      });
    });

    // Circuit
    this.root.querySelector('#btn-circuit-close')!.addEventListener('click', () => {
      this.modalCircuit.classList.remove('active');
      this.session?.setModalOpen(false);
    });

    // Finale
    this.root.querySelector('#btn-finale-explore')!.addEventListener('click', () => {
      this.modalFinale.classList.remove('active');
      this.session?.setModalOpen(false);
    });
    this.root.querySelector('#btn-finale-menu')!.addEventListener('click', () => {
      this.modalFinale.classList.remove('active');
      this.session?.stopToMenu();
      this.showScreen('menu');
    });
  }

  public syncTouchVisibility(): void {
    const pref = this.storage.getSettings().showTouchControls;
    const isCoarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    const show = pref === 'always' || (pref === 'auto' && isCoarse);
    this.touchControlsWrap.classList.toggle('hidden', !show);
  }

  public setLoadingProgress(pct: number, status: string): void {
    this.loadingFill.style.width = `${Math.round(pct * 100)}%`;
    this.loadingStatus.textContent = status;
  }

  public showScreen(screen: AppScreen): void {
    this.screenLoading.classList.toggle('active', screen === 'loading');
    this.screenMenu.classList.toggle('active', screen === 'menu');
    this.screenSettings.classList.toggle('active', screen === 'settings');
    this.screenCredits.classList.toggle('active', screen === 'credits');
    this.hudLayer.classList.toggle('active', screen === 'playing');
    if (screen === 'menu') {
      const hasSave = this.storage.getFactoryState().discoveredClues.length > 0;
      this.btnContinue.textContent = hasSave ? 'CONTINUE EXPLORATION' : 'ENTER FACTORY';
    }
  }

  public updateHud(hud: HudState): void {
    this.hudSectorCode.textContent = hud.sectorCode;
    this.hudSectorName.textContent = hud.sectorName;
    this.hudObjective.textContent = hud.objective;
    this.hudLogCount.textContent = String(hud.cluesCount);

    if (hud.interactPrompt) {
      this.hudPrompt.textContent = `USE // ${hud.interactPrompt}`;
      this.hudPrompt.classList.add('visible');
      this.reticle.classList.add('interactive');
      this.btnInteract.classList.add('highlighted');
    } else {
      this.hudPrompt.classList.remove('visible');
      this.reticle.classList.remove('interactive');
      this.btnInteract.classList.remove('highlighted');
    }

    if (hud.toast) {
      this.hudToast.textContent = hud.toast;
      this.hudToast.classList.add('visible');
    } else {
      this.hudToast.classList.remove('visible');
    }
  }

  public showPaused(paused: boolean): void {
    this.modalPause.classList.toggle('active', paused);
  }

  public openClueModal(clue: ClueDef): void {
    const badge = this.root.querySelector('#clue-badge')!;
    badge.textContent = clue.category;
    badge.className = `badge${clue.isSecret ? ' secret' : ''}`;
    this.root.querySelector('#clue-title')!.textContent = clue.title;
    this.root.querySelector('#clue-sub')!.textContent = clue.subtitle;
    this.root.querySelector('#clue-body')!.textContent = clue.body;
    this.modalClue.classList.add('active');
  }

  public openDossierModal(): void {
    if (!this.session) return;
    this.session.setModalOpen(true);

    const transitWrap = this.root.querySelector('#dossier-transit')!;
    transitWrap.innerHTML = '';
    const unlocked = this.session.logic.getUnlockedSectors();
    for (const sec of ['sector1', 'sector2', 'sector3', 'sector4', 'sector5'] as SectorId[]) {
      const btn = document.createElement('button');
      const isUnlocked = unlocked.includes(sec);
      btn.className = `btn btn-sm${isUnlocked ? '' : ' locked'}`;
      btn.disabled = !isUnlocked;
      btn.style.opacity = isUnlocked ? '1' : '0.4';
      btn.textContent = SECTOR_INFO[sec].name;
      if (isUnlocked) {
        btn.addEventListener('click', () => {
          this.modalDossier.classList.remove('active');
          this.modalPause.classList.remove('active');
          this.session?.setPaused(false);
          this.session?.setModalOpen(false);
          this.session?.fastTransitToSector(sec);
        });
      }
      transitWrap.appendChild(btn);
    }

    const listWrap = this.root.querySelector('#dossier-list')!;
    const found = this.session.logic.state.discoveredClues;
    if (found.length === 0) {
      listWrap.innerHTML = `<p style="font-size:12px;color:#94a6bd;">No evidence collected yet. Inspect documents, terminals, and audio tapes in the factory.</p>`;
    } else {
      const allClues = getAllCluesList();
      listWrap.innerHTML = found
        .map((id) => CLUE_DATABASE[id])
        .filter(Boolean)
        .map(
          (c) => `
          <div class="clue-item">
            <div class="row-between" style="margin-bottom:4px;">
              <strong style="font-size:12px;">${c.title}</strong>
              <span class="badge${c.isSecret ? ' secret' : ''}">${c.category}</span>
            </div>
            <div style="font-size:10px;color:#f59e0b;margin-bottom:4px;">${c.subtitle}</div>
            <div style="font-size:12px;color:#cbd5e1;line-height:1.45;">${c.body}</div>
          </div>`
        )
        .join('') + `<div style="font-size:11px;color:#94a6bd;margin-top:6px;">Evidence Uncovered: ${found.length} / ${allClues.length}</div>`;
    }

    this.modalDossier.classList.add('active');
  }

  public openKeypadModal(id: 's1_bay_keypad' | 's4_director_keypad', title: string, subtitle: string): void {
    this.activeKeypadId = id;
    this.keypadBuffer = '';
    this.root.querySelector('#kp-title')!.textContent = title;
    this.root.querySelector('#kp-sub')!.textContent = subtitle;
    this.root.querySelector('#kp-display')!.textContent = '----';
    this.root.querySelector('#kp-msg')!.textContent = '';
    this.modalKeypad.classList.add('active');
  }

  public openCircuitModal(): void {
    if (!this.session) return;
    const render = () => {
      const state = this.session!.logic.state;
      const total = this.session!.logic.getCircuitTotalMw();
      const readout = this.root.querySelector('#circuit-readout')!;
      const status = this.root.querySelector('#circuit-status')!;
      readout.textContent = `${total} MW / ${TARGET_MEGAWATTS} MW`;
      if (total === TARGET_MEGAWATTS) {
        status.textContent = 'GRID BALANCED — POWER RESTORED ACROSS SECTORS';
        status.setAttribute('style', 'font-size:11px;text-align:center;color:#2bffa8;');
      } else if (total > TARGET_MEGAWATTS) {
        status.textContent = 'OVERLOAD — REDUCE TRANSFORMER LOAD';
        status.setAttribute('style', 'font-size:11px;text-align:center;color:#f87171;');
      } else {
        status.textContent = 'UNDERLOAD — ENGAGE MORE BREAKERS';
        status.setAttribute('style', 'font-size:11px;text-align:center;color:#f59e0b;');
      }

      const wrap = this.root.querySelector('#circuit-breakers')!;
      wrap.innerHTML = '';
      BREAKER_VALUES.forEach((mw, idx) => {
        const on = state.circuitBreakers[idx];
        const btn = document.createElement('button');
        btn.className = `breaker-btn${on ? ' on' : ''}`;
        btn.innerHTML = `<span>BUS-0${idx + 1}</span><strong>+${mw} MW</strong><small>${on ? 'ONLINE' : 'OFFLINE'}</small>`;
        btn.addEventListener('click', () => {
          const res = this.session!.logic.toggleCircuitBreaker(idx);
          this.storage.setFactoryState(this.session!.logic.state);
          render();
          this.session!.playAudioCue(res.balanced ? 'power' : 'chime');
          if (res.balanced) {
            this.session!.showToast('120 MW GRID RESTORED — SECTOR 03 UNLOCKED', 2.8);
          }
        });
        wrap.appendChild(btn);
      });
    };
    render();
    this.modalCircuit.classList.add('active');
  }

  public openFinaleModal(cluesCount: number, secretsCount: number): void {
    const total = getAllCluesList().length;
    this.root.querySelector('#finale-stats')!.textContent =
      `Evidence Uncovered: ${cluesCount} / ${total}   |   Hidden Secrets Found: ${secretsCount} / 2`;
    this.modalFinale.classList.add('active');
  }

  private syncSettingsUI(): void {
    const s = this.storage.getSettings();
    this.root.querySelector('#val-quality')!.textContent = s.quality.toUpperCase();
    this.root.querySelector('#val-touch')!.textContent = s.showTouchControls.toUpperCase();
    this.root.querySelectorAll('#quality-seg .seg-btn').forEach((b) =>
      b.classList.toggle('active', (b as HTMLElement).dataset.q === s.quality)
    );
    this.root.querySelectorAll('#touch-seg .seg-btn').forEach((b) =>
      b.classList.toggle('active', (b as HTMLElement).dataset.t === s.showTouchControls)
    );
    (this.root.querySelector('#rng-music') as HTMLInputElement).value = String(Math.round(s.musicVolume * 100));
    (this.root.querySelector('#rng-sfx') as HTMLInputElement).value = String(Math.round(s.sfxVolume * 100));
    (this.root.querySelector('#rng-cam') as HTMLInputElement).value = String(Math.round(s.cameraSensitivity * 100));
    (this.root.querySelector('#rng-joy') as HTMLInputElement).value = String(Math.round(s.joystickSensitivity * 100));
    this.root.querySelector('#val-music')!.textContent = `${Math.round(s.musicVolume * 100)}%`;
    this.root.querySelector('#val-sfx')!.textContent = `${Math.round(s.sfxVolume * 100)}%`;
    this.root.querySelector('#val-cam')!.textContent = `${s.cameraSensitivity.toFixed(1)}x`;
    this.root.querySelector('#val-joy')!.textContent = `${s.joystickSensitivity.toFixed(1)}x`;
    this.root.querySelector('#btn-haptics')!.textContent = s.hapticsEnabled ? 'ENABLED' : 'OFF';
  }
}
