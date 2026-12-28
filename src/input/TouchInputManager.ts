export interface FirstPersonInputSnapshot {
  moveX: number;
  moveY: number;
  lookDeltaX: number;
  lookDeltaY: number;
  sprint: boolean;
  crouch: boolean;
  jumpPressed: boolean;
  interactPressed: boolean;
}

export interface InputCallbacks {
  onToggleDossier?: () => void;
  onPause?: () => void;
  onAnyGesture?: () => void;
}

export class TouchInputManager {
  private container: HTMLElement;
  private joystickBase: HTMLElement;
  private joystickKnob: HTMLElement;
  private btnInteract: HTMLElement;
  private btnJump: HTMLElement;
  private btnCrouch: HTMLElement;
  private btnSprint: HTMLElement;

  private joystickPointerId: number | null = null;
  private joystickOriginX = 0;
  private joystickOriginY = 0;
  private joystickMaxRadius = 48;
  private joystickDeadzone = 0.14;
  private joystickSensitivity = 1.0;

  private lookPointerId: number | null = null;
  private lookLastX = 0;
  private lookLastY = 0;
  private lookDeltaX = 0;
  private lookDeltaY = 0;

  private joyX = 0;
  private joyY = 0;

  private crouchToggled = false;
  private sprintToggled = false;
  private jumpQueued = false;
  private interactQueued = false;

  private keys = new Set<string>();
  private enabled = true;
  private callbacks: InputCallbacks;
  private cleanups: Array<() => void> = [];

  constructor(
    container: HTMLElement,
    elements: {
      joystickBase: HTMLElement;
      joystickKnob: HTMLElement;
      btnInteract: HTMLElement;
      btnJump: HTMLElement;
      btnCrouch: HTMLElement;
      btnSprint: HTMLElement;
    },
    callbacks: InputCallbacks
  ) {
    this.container = container;
    this.joystickBase = elements.joystickBase;
    this.joystickKnob = elements.joystickKnob;
    this.btnInteract = elements.btnInteract;
    this.btnJump = elements.btnJump;
    this.btnCrouch = elements.btnCrouch;
    this.btnSprint = elements.btnSprint;
    this.callbacks = callbacks;

    this.bindEvents();
  }

  public setSensitivity(joystickSensitivity: number): void {
    this.joystickSensitivity = Math.max(0.4, Math.min(2.2, joystickSensitivity));
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.resetTouches();
      if (document.pointerLockElement) {
        try {
          document.exitPointerLock();
        } catch {}
      }
    }
  }

  public resetTouches(): void {
    this.joystickPointerId = null;
    this.lookPointerId = null;
    this.joyX = 0;
    this.joyY = 0;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.joystickBase.classList.remove('active');
    this.joystickKnob.style.transform = 'translate3d(0px, 0px, 0)';
    this.btnInteract.classList.remove('pressed');
    this.btnJump.classList.remove('pressed');
  }

  private bindEvents(): void {
    const bindBtn = (el: HTMLElement, onDown: () => void) => {
      const down = (e: PointerEvent) => {
        e.preventDefault();
        e.stopPropagation();
        this.callbacks.onAnyGesture?.();
        if (!this.enabled) return;
        el.classList.add('pressed');
        try {
          el.setPointerCapture(e.pointerId);
        } catch {}
        onDown();
      };
      const up = (e: PointerEvent) => {
        e.preventDefault();
        e.stopPropagation();
        el.classList.remove('pressed');
      };
      el.addEventListener('pointerdown', down, { passive: false });
      el.addEventListener('pointerup', up, { passive: false });
      el.addEventListener('pointercancel', up, { passive: false });
      this.cleanups.push(() => {
        el.removeEventListener('pointerdown', down);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
      });
    };

    bindBtn(this.btnInteract, () => {
      this.interactQueued = true;
    });

    bindBtn(this.btnJump, () => {
      this.jumpQueued = true;
    });

    bindBtn(this.btnCrouch, () => {
      this.crouchToggled = !this.crouchToggled;
      this.btnCrouch.classList.toggle('active-toggle', this.crouchToggled);
    });

    bindBtn(this.btnSprint, () => {
      this.sprintToggled = !this.sprintToggled;
      this.btnSprint.classList.toggle('active-toggle', this.sprintToggled);
    });

    const onPointerDown = (e: PointerEvent) => {
      this.callbacks.onAnyGesture?.();
      if (!this.enabled) return;
      if ((e.target as HTMLElement)?.closest('[data-ui-interactive="true"]')) {
        return;
      }

      // Desktop mouse pointer-lock support (while keeping touch drag primary on mobile)
      if (e.pointerType === 'mouse' && e.button === 0) {
        if (!document.pointerLockElement && this.container.requestPointerLock) {
          try {
            this.container.requestPointerLock();
          } catch {}
        } else if (document.pointerLockElement) {
          this.interactQueued = true;
        }
        return;
      }

      e.preventDefault();
      const rect = this.container.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const isLeftSide = relX < rect.width * 0.45;

      if (isLeftSide && this.joystickPointerId === null) {
        this.joystickPointerId = e.pointerId;
        const pad = 54;
        this.joystickOriginX = Math.max(pad, Math.min(rect.width * 0.44, relX));
        this.joystickOriginY = Math.max(pad, Math.min(rect.height - pad, e.clientY - rect.top));
        this.joystickBase.style.left = `${this.joystickOriginX}px`;
        this.joystickBase.style.top = `${this.joystickOriginY}px`;
        this.joystickBase.classList.add('active');
        this.updateJoystick(relX, e.clientY - rect.top);
      } else if (!isLeftSide && this.lookPointerId === null) {
        this.lookPointerId = e.pointerId;
        this.lookLastX = e.clientX;
        this.lookLastY = e.clientY;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!this.enabled) return;

      if (document.pointerLockElement) {
        this.lookDeltaX += e.movementX;
        this.lookDeltaY += e.movementY;
        return;
      }

      if (e.pointerId === this.joystickPointerId) {
        e.preventDefault();
        const rect = this.container.getBoundingClientRect();
        this.updateJoystick(e.clientX - rect.left, e.clientY - rect.top);
      } else if (e.pointerId === this.lookPointerId) {
        e.preventDefault();
        const dx = e.clientX - this.lookLastX;
        const dy = e.clientY - this.lookLastY;
        this.lookLastX = e.clientX;
        this.lookLastY = e.clientY;
        this.lookDeltaX += dx;
        this.lookDeltaY += dy;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId === this.joystickPointerId) {
        this.joystickPointerId = null;
        this.joyX = 0;
        this.joyY = 0;
        this.joystickBase.classList.remove('active');
        this.joystickKnob.style.transform = 'translate3d(0px, 0px, 0)';
      }
      if (e.pointerId === this.lookPointerId) {
        this.lookPointerId = null;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (!this.enabled) {
        if (e.code === 'Tab' || e.code === 'KeyJ') {
          e.preventDefault();
          this.callbacks.onToggleDossier?.();
        }
        return;
      }
      if (e.code === 'Space') this.jumpQueued = true;
      if (e.code === 'KeyE' || e.code === 'KeyF') this.interactQueued = true;
      if (e.code === 'KeyC' || e.code === 'ControlLeft') {
        this.crouchToggled = !this.crouchToggled;
        this.btnCrouch.classList.toggle('active-toggle', this.crouchToggled);
      }
      if (e.code === 'Tab' || e.code === 'KeyJ') {
        e.preventDefault();
        this.callbacks.onToggleDossier?.();
      }
      if (e.code === 'Escape') {
        this.callbacks.onPause?.();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    this.container.addEventListener('pointerdown', onPointerDown, { passive: false });
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp, { passive: false });
    window.addEventListener('pointercancel', onPointerUp, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    this.cleanups.push(() => {
      this.container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    });
  }

  private updateJoystick(localX: number, localY: number): void {
    const dx = localX - this.joystickOriginX;
    const dy = localY - this.joystickOriginY;
    const dist = Math.hypot(dx, dy);
    const maxR = this.joystickMaxRadius;

    const clamped = Math.min(dist, maxR);
    const angle = dist > 0.0001 ? Math.atan2(dy, dx) : 0;
    this.joystickKnob.style.transform = `translate3d(${(Math.cos(angle) * clamped).toFixed(1)}px, ${(Math.sin(angle) * clamped).toFixed(1)}px, 0)`;

    const norm = Math.min(1, (dist / maxR) * this.joystickSensitivity);
    if (norm < this.joystickDeadzone) {
      this.joyX = 0;
      this.joyY = 0;
      return;
    }
    const scaled = (norm - this.joystickDeadzone) / (1 - this.joystickDeadzone);
    this.joyX = Math.cos(angle) * scaled;
    this.joyY = -Math.sin(angle) * scaled;
  }

  public consumeSnapshot(): FirstPersonInputSnapshot {
    let moveX = this.joyX;
    let moveY = this.joyY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY -= 1;

    const mag = Math.hypot(moveX, moveY);
    if (mag > 1) {
      moveX /= mag;
      moveY /= mag;
    }

    const snap: FirstPersonInputSnapshot = {
      moveX,
      moveY,
      lookDeltaX: this.lookDeltaX,
      lookDeltaY: this.lookDeltaY,
      sprint: this.sprintToggled || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      crouch: this.crouchToggled,
      jumpPressed: this.jumpQueued,
      interactPressed: this.interactQueued,
    };

    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.jumpQueued = false;
    this.interactQueued = false;
    return snap;
  }

  public dispose(): void {
    this.cleanups.forEach((fn) => fn());
    this.cleanups = [];
  }
}
