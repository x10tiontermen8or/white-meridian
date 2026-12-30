import { WORLD_CONSTANTS } from './types';

export interface PlayerInputSnapshot {
  moveX: number;
  moveZ: number;
  aimActive: boolean;
  aimWorldX: number;
  aimWorldZ: number;
  aimDirX: number;
  aimDirZ: number;
  hasPointerAim: boolean;
  dashPressed: boolean;
  strikePressed: boolean;
  strikeHeld: boolean;
  deflectPressed: boolean;
  deflectHeld: boolean;
}

export interface TouchInputState {
  active: boolean;
  moveX: number;
  moveZ: number;
  dashBuffered: number;
  strikeBuffered: number;
  strikeHeld: boolean;
  deflectBuffered: number;
  deflectHeld: boolean;
  overdriveBuffered?: number;
}

export class InputManager {
  private keys = new Set<string>();
  private mouseLeft = false;
  private mouseRight = false;
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private pointerActive = false;

  private p1DashBuf = 0;
  private p1StrikeBuf = 0;
  private p1DeflectBuf = 0;
  private p1OverdriveBuf = 0;
  private p1EmoteBuf = 0;

  private p2DashBuf = 0;
  private p2StrikeBuf = 0;
  private p2DeflectBuf = 0;

  private pauseRequested = false;
  private restartRequested = false;
  private mapToggleRequested = false;

  private padPrevButtons: Map<number, boolean[]> = new Map();
  private canvas: HTMLCanvasElement;

  public touch: TouchInputState = {
    active: false,
    moveX: 0,
    moveZ: 0,
    dashBuffered: 0,
    strikeBuffered: 0,
    strikeHeld: false,
    deflectBuffered: 0,
    deflectHeld: false,
  };

  public onFirstGesture?: () => void;
  public onBlurPause?: () => void;
  private gestureFired = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.bindEvents();
  }

  private fireGesture(): void {
    if (!this.gestureFired) {
      this.gestureFired = true;
      this.onFirstGesture?.();
    }
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('pointercancel', this.handlePointerCancel);
    window.addEventListener('touchcancel', this.handlePointerCancel);
    document.addEventListener('visibilitychange', this.handleVisibility);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('pointercancel', this.handlePointerCancel);
    window.removeEventListener('touchcancel', this.handlePointerCancel);
    document.removeEventListener('visibilitychange', this.handleVisibility);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    this.fireGesture();
    const code = e.code;
    if ((e.ctrlKey && code !== 'ControlRight') || e.altKey || e.metaKey) return;

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    const fresh = !this.keys.has(code);
    this.keys.add(code);

    if (!fresh) return;

    const buf = WORLD_CONSTANTS.INPUT_BUFFER_SECONDS;
    if (code === 'Escape' || code === 'KeyP') {
      this.pauseRequested = true;
    } else if (code === 'Tab') {
      e.preventDefault();
      this.mapToggleRequested = true;
    } else if (code === 'KeyR') {
      this.restartRequested = true;
    } else if (code === 'Space' || code === 'ShiftLeft') {
      this.p1DashBuf = buf;
      if (code === 'Space') {
        this.restartRequested = true;
      }
    } else if (code === 'KeyJ' || code === 'KeyF') {
      this.p1StrikeBuf = buf;
      this.pointerActive = false;
    } else if (code === 'KeyK' || code === 'KeyG') {
      this.p1DeflectBuf = buf;
      this.pointerActive = false;
    } else if (code === 'KeyQ' || code === 'KeyE') {
      this.p1OverdriveBuf = buf;
    } else if (code === 'KeyC' || code === 'KeyV') {
      this.p1EmoteBuf = buf;
    } else if (code === 'Enter' || code === 'Slash') {
      this.p2StrikeBuf = buf;
    } else if (code === 'Period' || code === 'ShiftRight') {
      this.p2DeflectBuf = buf;
    } else if (code === 'ControlRight' || code === 'KeyM') {
      this.p2DashBuf = buf;
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseScreenX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.mouseScreenY = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
    this.pointerActive = true;
  };

  private handleMouseDown = (e: MouseEvent): void => {
    this.fireGesture();
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button, .ui-interactive')) return;

    const rect = this.canvas.getBoundingClientRect();
    this.mouseScreenX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.mouseScreenY = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
    this.pointerActive = true;

    const buf = WORLD_CONSTANTS.INPUT_BUFFER_SECONDS;
    if (e.button === 0) {
      this.mouseLeft = true;
      this.p1StrikeBuf = buf;
    } else if (e.button === 2) {
      this.mouseRight = true;
      this.p1DeflectBuf = buf;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseLeft = false;
    else if (e.button === 2) this.mouseRight = false;
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handlePointerCancel = (): void => {
    this.mouseLeft = false;
    this.mouseRight = false;
    this.touch.moveX = 0;
    this.touch.moveZ = 0;
    this.touch.strikeHeld = false;
    this.touch.deflectHeld = false;
  };

  private handleBlur = (): void => {
    this.clearAll();
    this.onBlurPause?.();
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.clearAll();
      this.onBlurPause?.();
    }
  };

  clearAll(): void {
    this.keys.clear();
    this.mouseLeft = false;
    this.mouseRight = false;
    this.p1DashBuf = 0;
    this.p1StrikeBuf = 0;
    this.p1DeflectBuf = 0;
    this.p1OverdriveBuf = 0;
    this.p1EmoteBuf = 0;
    this.p2DashBuf = 0;
    this.p2StrikeBuf = 0;
    this.p2DeflectBuf = 0;
    this.pauseRequested = false;
    this.restartRequested = false;
    this.mapToggleRequested = false;
    this.touch.moveX = 0;
    this.touch.moveZ = 0;
    this.touch.strikeHeld = false;
    this.touch.deflectHeld = false;
    this.touch.dashBuffered = 0;
    this.touch.strikeBuffered = 0;
    this.touch.deflectBuffered = 0;
    this.touch.overdriveBuffered = 0;
  }

  get mouseNdc(): { x: number; y: number; active: boolean } {
    return { x: this.mouseScreenX, y: this.mouseScreenY, active: this.pointerActive };
  }

  getPointerNdc(): { x: number; y: number } {
    return { x: this.mouseScreenX, y: this.mouseScreenY };
  }

  consumePause(): boolean {
    if (this.pauseRequested) {
      this.pauseRequested = false;
      return true;
    }
    return false;
  }

  consumeRestart(): boolean {
    if (this.restartRequested) {
      this.restartRequested = false;
      return true;
    }
    return false;
  }

  consumeOverdrive(): boolean {
    if (this.p1OverdriveBuf > 0 || (this.touch.overdriveBuffered ?? 0) > 0) {
      this.p1OverdriveBuf = 0;
      this.touch.overdriveBuffered = 0;
      return true;
    }
    return false;
  }

  consumeMapToggle(): boolean {
    if (this.mapToggleRequested) {
      this.mapToggleRequested = false;
      return true;
    }
    return false;
  }

  consumeEmote(): boolean {
    if (this.p1EmoteBuf > 0) {
      this.p1EmoteBuf = 0;
      return true;
    }
    return false;
  }

  clearRestart(): void {
    this.restartRequested = false;
  }

  tickBuffers(realDt: number, isCoop = false): void {
    this.p1DashBuf = Math.max(0, this.p1DashBuf - realDt);
    this.p1StrikeBuf = Math.max(0, this.p1StrikeBuf - realDt);
    this.p1DeflectBuf = Math.max(0, this.p1DeflectBuf - realDt);
    this.p1OverdriveBuf = Math.max(0, this.p1OverdriveBuf - realDt);
    this.p1EmoteBuf = Math.max(0, this.p1EmoteBuf - realDt);
    this.p2DashBuf = Math.max(0, this.p2DashBuf - realDt);
    this.p2StrikeBuf = Math.max(0, this.p2StrikeBuf - realDt);
    this.p2DeflectBuf = Math.max(0, this.p2DeflectBuf - realDt);
    this.touch.dashBuffered = Math.max(0, this.touch.dashBuffered - realDt);
    this.touch.strikeBuffered = Math.max(0, this.touch.strikeBuffered - realDt);
    this.touch.deflectBuffered = Math.max(0, this.touch.deflectBuffered - realDt);
    this.touch.overdriveBuffered = Math.max(0, (this.touch.overdriveBuffered ?? 0) - realDt);
    this.pollGamepads(isCoop);
  }

  private pollGamepads(isCoop: boolean): void {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const activePads = Array.from(pads).filter((p): p is Gamepad => p !== null && p.connected);
    const buf = WORLD_CONSTANTS.INPUT_BUFFER_SECONDS;

    for (let idx = 0; idx < activePads.length; idx++) {
      const pad = activePads[idx];
      const prev = this.padPrevButtons.get(pad.index) ?? [];
      const curr = pad.buttons.map((b) => b.pressed || b.value > 0.45);
      const just = (bIdx: number) => Boolean(curr[bIdx] && !prev[bIdx]);

      if (just(9)) {
        this.pauseRequested = true;
      }
      if (just(0) && idx === 0) {
        this.restartRequested = true;
      }

      // Single gamepad in 2P co-op binds both stick AND buttons cleanly to P2!
      const isP2Pad = isCoop && (activePads.length >= 2 ? idx === 1 : idx === 0);
      if (isP2Pad) {
        if (just(0)) this.p2DashBuf = buf;
        if (just(2) || just(5) || just(7)) this.p2StrikeBuf = buf;
        if (just(1) || just(4) || just(6)) this.p2DeflectBuf = buf;
      } else {
        if (just(0)) this.p1DashBuf = buf;
        if (just(2) || just(5) || just(7)) this.p1StrikeBuf = buf;
        if (just(1) || just(4) || just(6)) this.p1DeflectBuf = buf;
      }

      this.padPrevButtons.set(pad.index, curr);
    }
  }

  private readPadForPlayer(isP2: boolean, isCoop: boolean): Gamepad | null {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const active = Array.from(pads).filter((p): p is Gamepad => p !== null && p.connected);
    if (active.length === 0) return null;
    if (isCoop) {
      if (active.length >= 2) return isP2 ? active[1] : active[0];
      // Single gamepad automatically binds cleanly to P2 in 2P co-op!
      return isP2 ? active[0] : null;
    }
    return isP2 ? null : active[0];
  }

  samplePlayer(
    playerIndex: 0 | 1,
    isCoop: boolean,
    raycastAimWorld: { x: number; z: number } | null
  ): PlayerInputSnapshot {
    const deadzone = 0.16;
    let mx = 0;
    let mz = 0;
    let aimDirX = 0;
    let aimDirZ = 0;
    let aimActive = false;
    let dashPressed = false;
    let strikePressed = false;
    let strikeHeld = false;
    let deflectPressed = false;
    let deflectHeld = false;

    if (playerIndex === 0) {
      if (this.keys.has('KeyW')) mz -= 1;
      if (this.keys.has('KeyS')) mz += 1;
      if (this.keys.has('KeyA')) mx -= 1;
      if (this.keys.has('KeyD')) mx += 1;
      if (!isCoop) {
        // Solo allows Arrow Keys too if user prefers
        if (this.keys.has('ArrowUp')) mz -= 1;
        if (this.keys.has('ArrowDown')) mz += 1;
        if (this.keys.has('ArrowLeft')) mx -= 1;
        if (this.keys.has('ArrowRight')) mx += 1;
      }

      if (this.touch.active) {
        if (Math.hypot(this.touch.moveX, this.touch.moveZ) > 0.08) {
          mx = this.touch.moveX;
          mz = this.touch.moveZ;
        }
        if (this.touch.dashBuffered > 0) {
          dashPressed = true;
          this.touch.dashBuffered = 0;
        }
        if (this.touch.strikeBuffered > 0) {
          strikePressed = true;
          this.touch.strikeBuffered = 0;
        }
        if (this.touch.deflectBuffered > 0) {
          deflectPressed = true;
          this.touch.deflectBuffered = 0;
        }
        strikeHeld = strikeHeld || this.touch.strikeHeld;
        deflectHeld = deflectHeld || this.touch.deflectHeld;
      }

      if (this.p1DashBuf > 0) {
        dashPressed = true;
        this.p1DashBuf = 0;
      }
      if (this.p1StrikeBuf > 0) {
        strikePressed = true;
        this.p1StrikeBuf = 0;
      }
      if (this.p1DeflectBuf > 0) {
        deflectPressed = true;
        this.p1DeflectBuf = 0;
      }
      strikeHeld =
        strikeHeld ||
        this.mouseLeft ||
        this.keys.has('KeyJ') ||
        this.keys.has('KeyF');
      deflectHeld =
        deflectHeld ||
        this.mouseRight ||
        this.keys.has('KeyK') ||
        this.keys.has('KeyG');
    } else {
      if (this.keys.has('ArrowUp')) mz -= 1;
      if (this.keys.has('ArrowDown')) mz += 1;
      if (this.keys.has('ArrowLeft')) mx -= 1;
      if (this.keys.has('ArrowRight')) mx += 1;

      if (this.p2DashBuf > 0) {
        dashPressed = true;
        this.p2DashBuf = 0;
      }
      if (this.p2StrikeBuf > 0) {
        strikePressed = true;
        this.p2StrikeBuf = 0;
      }
      if (this.p2DeflectBuf > 0) {
        deflectPressed = true;
        this.p2DeflectBuf = 0;
      }
      strikeHeld = this.keys.has('Enter') || this.keys.has('Slash');
      deflectHeld = this.keys.has('Period') || this.keys.has('ShiftRight');
    }

    const pad = this.readPadForPlayer(playerIndex === 1, isCoop);
    if (pad) {
      const lx = pad.axes[0] ?? 0;
      const ly = pad.axes[1] ?? 0;
      if (Math.hypot(lx, ly) > deadzone) {
        mx = lx;
        mz = ly;
      }
      const rx = pad.axes[2] ?? 0;
      const ry = pad.axes[3] ?? 0;
      if (Math.hypot(rx, ry) > 0.25) {
        aimDirX = rx;
        aimDirZ = ry;
        aimActive = true;
      }
      const b = (i: number) => Boolean(pad.buttons[i]?.pressed || (pad.buttons[i]?.value ?? 0) > 0.45);
      strikeHeld = strikeHeld || b(2) || b(5) || b(7);
      deflectHeld = deflectHeld || b(1) || b(4) || b(6);
    }

    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }

    return {
      moveX: mx,
      moveZ: mz,
      aimActive,
      aimWorldX: raycastAimWorld?.x ?? 0,
      aimWorldZ: raycastAimWorld?.z ?? 0,
      aimDirX,
      aimDirZ,
      hasPointerAim: playerIndex === 0 && this.pointerActive && Boolean(raycastAimWorld) && !aimActive,
      dashPressed,
      strikePressed,
      strikeHeld,
      deflectPressed,
      deflectHeld,
    };
  }

  rumble(strongMagnitude: number, weakMagnitude: number, durationMs: number): void {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      const actuator = (pad as Gamepad & { vibrationActuator?: { playEffect?: (type: string, opts: object) => Promise<void> } }).vibrationActuator;
      if (actuator && typeof actuator.playEffect === 'function') {
        actuator
          .playEffect('dual-rumble', {
            startDelay: 0,
            duration: durationMs,
            strongMagnitude: Math.min(1, strongMagnitude),
            weakMagnitude: Math.min(1, weakMagnitude),
          })
          .catch(() => {});
      }
    }
  }
}
