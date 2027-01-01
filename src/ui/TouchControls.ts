import type { TouchInputState } from '../core/InputManager';
import { WORLD_CONSTANTS } from '../core/types';
import { UI_ICONS } from './SvgIcons';

/**
 * Auto-detected mobile/tablet touch controls. Hidden completely on desktop pointer devices.
 */
export class TouchControls {
  private root: HTMLDivElement;
  private knob: HTMLDivElement;
  private joyZone: HTMLDivElement;
  private pulseBtn: HTMLButtonElement;
  private state: TouchInputState;
  private joyTouchId: number | null = null;
  private originX = 0;
  private originY = 0;
  private enabled = false;

  constructor(parent: HTMLElement, state: TouchInputState, onGesture: () => void) {
    this.state = state;
    this.root = document.createElement('div');
    this.root.className = 'touch-controls hidden';

    this.joyZone = document.createElement('div');
    this.joyZone.className = 'touch-joystick';
    const base = document.createElement('div');
    base.className = 'joy-base';
    this.knob = document.createElement('div');
    this.knob.className = 'joy-knob';
    base.appendChild(this.knob);
    this.joyZone.appendChild(base);

    const cluster = document.createElement('div');
    cluster.className = 'touch-buttons';

    const deflectBtn = this.makeBtn('touch-btn deflect', UI_ICONS.shield, 'DEFLECT');
    const strikeBtn = this.makeBtn('touch-btn strike', UI_ICONS.strike, 'STRIKE');
    const dashBtn = this.makeBtn('touch-btn dash', UI_ICONS.dash, 'DASH');
    this.pulseBtn = this.makeBtn('touch-btn pulse hidden', UI_ICONS.pulse, 'PULSE');

    cluster.append(this.pulseBtn, deflectBtn, dashBtn, strikeBtn);
    this.root.append(this.joyZone, cluster);
    parent.appendChild(this.root);

    this.joyZone.addEventListener('touchstart', (e) => {
      onGesture();
      if (this.joyTouchId !== null) return;
      const t = e.changedTouches[0];
      this.joyTouchId = t.identifier;
      const rect = this.joyZone.getBoundingClientRect();
      this.originX = rect.left + rect.width * 0.5;
      this.originY = rect.top + rect.height * 0.5;
      this.updateKnob(t.clientX, t.clientY);
      e.preventDefault();
    }, { passive: false });

    this.joyZone.addEventListener('touchmove', (e) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.joyTouchId) {
          this.updateKnob(t.clientX, t.clientY);
          e.preventDefault();
          break;
        }
      }
    }, { passive: false });

    const endJoy = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.joyTouchId) {
          this.joyTouchId = null;
          this.state.moveX = 0;
          this.state.moveZ = 0;
          this.knob.style.transform = 'translate(0px, 0px)';
          break;
        }
      }
    };
    this.joyZone.addEventListener('touchend', endJoy);
    this.joyZone.addEventListener('touchcancel', endJoy);

    this.bindActionBtn(dashBtn, () => {
      onGesture();
      this.state.dashBuffered = WORLD_CONSTANTS.INPUT_BUFFER_SECONDS;
    }, () => {});
    this.bindActionBtn(strikeBtn, () => {
      onGesture();
      this.state.strikeBuffered = WORLD_CONSTANTS.INPUT_BUFFER_SECONDS;
      this.state.strikeHeld = true;
    }, () => {
      this.state.strikeHeld = false;
    });
    this.bindActionBtn(deflectBtn, () => {
      onGesture();
      this.state.deflectBuffered = WORLD_CONSTANTS.INPUT_BUFFER_SECONDS;
      this.state.deflectHeld = true;
    }, () => {
      this.state.deflectHeld = false;
    });
    this.bindActionBtn(this.pulseBtn, () => {
      onGesture();
      this.state.overdriveBuffered = WORLD_CONSTANTS.INPUT_BUFFER_SECONDS;
    }, () => {});

    const isCoarse =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches ||
        ('ontouchstart' in window && navigator.maxTouchPoints > 0 && window.innerWidth <= 1024));
    this.setTouchDevice(Boolean(isCoarse));

    window.addEventListener('touchstart', this.detectTouchOnce, { passive: true, once: true });
    window.addEventListener('blur', this.handleWindowReset);
    document.addEventListener('visibilitychange', this.handleVisibilityReset);
  }

  private detectTouchOnce = (): void => {
    this.setTouchDevice(true);
  };

  private handleWindowReset = (): void => {
    this.reset();
  };

  private handleVisibilityReset = (): void => {
    if (document.hidden) this.reset();
  };

  reset(): void {
    this.joyTouchId = null;
    this.state.moveX = 0;
    this.state.moveZ = 0;
    this.state.strikeHeld = false;
    this.state.deflectHeld = false;
    this.state.dashBuffered = 0;
    this.state.strikeBuffered = 0;
    this.state.deflectBuffered = 0;
    this.state.overdriveBuffered = 0;
    this.knob.style.transform = 'translate(0px, 0px)';
    this.root.querySelectorAll('.touch-btn.active').forEach((el) => el.classList.remove('active'));
  }

  setTouchDevice(isTouch: boolean): void {
    this.enabled = isTouch;
    this.state.active = isTouch;
  }

  get isTouchActive(): boolean {
    return this.enabled;
  }

  setVisible(playing: boolean): void {
    if (!playing) this.reset();
    this.root.classList.toggle('hidden', !(this.enabled && playing));
  }

  setPulseReady(ready: boolean): void {
    this.pulseBtn.classList.toggle('hidden', !ready);
  }

  private updateKnob(clientX: number, clientY: number): void {
    const maxR = 42;
    let dx = clientX - this.originX;
    let dy = clientY - this.originY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    this.state.moveX = dx / maxR;
    this.state.moveZ = dy / maxR;
  }

  private makeBtn(cls: string, icon: string, label: string): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `${cls} ui-interactive`;
    btn.setAttribute('aria-label', label);
    btn.innerHTML = `${icon}<span>${label}</span>`;
    return btn;
  }

  private bindActionBtn(btn: HTMLButtonElement, onDown: () => void, onUp: () => void): void {
    btn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      btn.classList.add('active');
      onDown();
    }, { passive: false });
    const up = () => {
      btn.classList.remove('active');
      onUp();
    };
    btn.addEventListener('touchend', up);
    btn.addEventListener('touchcancel', up);
  }

  dispose(): void {
    window.removeEventListener('touchstart', this.detectTouchOnce);
    window.removeEventListener('blur', this.handleWindowReset);
    document.removeEventListener('visibilitychange', this.handleVisibilityReset);
    this.reset();
    this.root.remove();
  }
}
