const SECTOR_COORDS = [
  "27°59'N · 86°55'E · ELV 5,420M",
  "27°58'N · 86°54'E · ELV 4,810M",
  "27°56'N · 86°52'E · ELV 3,920M",
  "27°54'N · 86°50'E · ELV 2,180M",
  "27°52'N · 86°49'E · ELV -420M",
];

/**
 * Cinema Motion Graphics & Kinetic Telemetry Overlay:
 *  - Cold-War viewfinder corner L-brackets that contract during Kinematic Static slow-mo
 *  - Sector Arrival tactical stinger banner with animated coordinates
 *  - Boss Encounter split-bar splash stinger
 *  - Live SVG Kinematic Static time-scale arc dial
 *  - Diagonal architectural curtain wipe for sector transitions & restarts
 */
export class MotionGraphics {
  private root: HTMLDivElement;
  private brackets: HTMLDivElement;
  private sectorStinger: HTMLDivElement;
  private bossStinger: HTMLDivElement;
  private wipeEl: HTMLDivElement;
  private parryStamp: HTMLDivElement;
  private dialWrap: HTMLDivElement;
  private dialArc: SVGCircleElement;
  private dialSweep: SVGLineElement | null;
  private dialText: HTMLSpanElement;
  private hudTelemetry: HTMLDivElement;
  private sweepAngle = 0;

  private stingerTimer = 0;
  private bossTimer = 0;
  private parryTimer = 0;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'mg-layer';

    // Corner Cold-War viewfinder brackets
    this.brackets = document.createElement('div');
    this.brackets.className = 'mg-brackets';
    this.brackets.innerHTML = `
      <span class="mg-brk tl"></span>
      <span class="mg-brk tr"></span>
      <span class="mg-brk bl"></span>
      <span class="mg-brk br"></span>
    `;

    // Live SVG Kinematic Static time-dilation arc dial + sweeping Motion Tracker phosphor needle!
    this.dialWrap = document.createElement('div');
    this.dialWrap.className = 'mg-time-dial hidden';
    this.dialWrap.innerHTML = `
      <svg viewBox="0 0 36 36" class="mg-dial-svg">
        <circle cx="18" cy="18" r="14" class="mg-dial-track"/>
        <circle cx="18" cy="18" r="14" class="mg-dial-arc"/>
        <line x1="18" y1="18" x2="18" y2="6" class="mg-dial-sweep"/>
        <circle cx="18" cy="18" r="2" fill="#38bdf8"/>
      </svg>
      <span class="mg-dial-val">1.0×</span>
    `;
    this.dialArc = this.dialWrap.querySelector('.mg-dial-arc') as SVGCircleElement;
    this.dialSweep = this.dialWrap.querySelector('.mg-dial-sweep') as SVGLineElement | null;
    this.dialText = this.dialWrap.querySelector('.mg-dial-val') as HTMLSpanElement;

    // Live corner azimuth & motion-tracker lock strip (bottom-left clear of Boss bar & Title!)
    this.hudTelemetry = document.createElement('div');
    this.hudTelemetry.className = 'mg-telemetry hidden';
    this.hudTelemetry.textContent = 'HDG 000° · TRK 00';

    // Animated Sector Title Stinger
    this.sectorStinger = document.createElement('div');
    this.sectorStinger.className = 'mg-sector-stinger hidden';

    // Animated Boss Encounter Split-Bar Splash Banner
    this.bossStinger = document.createElement('div');
    this.bossStinger.className = 'mg-boss-stinger hidden';

    // Kinetic Parry Chain Stamp
    this.parryStamp = document.createElement('div');
    this.parryStamp.className = 'mg-parry-stamp hidden';

    // Diagonal Wipe Transition
    this.wipeEl = document.createElement('div');
    this.wipeEl.className = 'mg-wipe';

    this.root.append(
      this.brackets,
      this.dialWrap,
      this.hudTelemetry,
      this.sectorStinger,
      this.bossStinger,
      this.parryStamp,
      this.wipeEl
    );
    parent.appendChild(this.root);
  }

  triggerSectorStinger(sectorIndex: number, code: string, name: string, accentHex: string): void {
    const coord = SECTOR_COORDS[Math.max(0, Math.min(SECTOR_COORDS.length - 1, sectorIndex))];
    this.sectorStinger.style.setProperty('--mg-accent', accentHex);
    this.sectorStinger.innerHTML = `
      <div class="mg-st-scan"></div>
      <div class="mg-st-line"></div>
      <div class="mg-st-code">${code} // ${coord}</div>
      <div class="mg-st-name">${name}</div>
    `;
    this.sectorStinger.classList.remove('hidden', 'out');
    void this.sectorStinger.offsetWidth;
    this.sectorStinger.classList.add('in');
    this.stingerTimer = 3.2;
  }

  triggerBossStinger(bossName: string, subtitle: string, accentHex: string): void {
    this.bossStinger.style.setProperty('--mg-accent', accentHex);
    this.bossStinger.innerHTML = `
      <div class="mg-st-scan"></div>
      <div class="mg-bs-rule"></div>
      <div class="mg-bs-eye">HOSTILE BROADCAST DETECTED</div>
      <div class="mg-bs-name">${bossName}</div>
      <div class="mg-bs-sub">${subtitle}</div>
      <div class="mg-bs-rule"></div>
    `;
    this.bossStinger.classList.remove('hidden', 'out');
    void this.bossStinger.offsetWidth;
    this.bossStinger.classList.add('in');
    this.bossTimer = 2.4;
  }

  triggerParryStamp(chain: number): void {
    this.parryStamp.textContent = chain > 1 ? `PERFECT ×${chain}` : 'PERFECT PARRY';
    this.parryStamp.classList.remove('hidden', 'pop');
    void this.parryStamp.offsetWidth;
    this.parryStamp.classList.add('pop');
    this.parryTimer = 0.85;
    this.brackets.classList.add('gold-flash');
    window.setTimeout(() => this.brackets.classList.remove('gold-flash'), 180);
  }

  triggerWipe(): void {
    this.wipeEl.classList.remove('sweep');
    void this.wipeEl.offsetWidth;
    this.wipeEl.classList.add('sweep');
  }

  update(
    realDt: number,
    worldTimeScale: number,
    isPlaying: boolean,
    isDark: boolean,
    aimAngle = 0,
    activeContacts = 0
  ): void {
    this.dialWrap.classList.toggle('hidden', !isPlaying);
    this.dialWrap.classList.toggle('dark', isDark);
    this.hudTelemetry.classList.toggle('hidden', !isPlaying);
    this.hudTelemetry.classList.toggle('dark', isDark);
    this.brackets.classList.toggle('hidden', !isPlaying);
    this.brackets.classList.toggle('dark', isDark);

    const slow = Math.max(0, Math.min(1, 1 - (worldTimeScale - 0.05) / 0.95));
    // Frame viewport delicately without ever overlapping top-corner HUD badges!
    const insetPx = 6 + slow * 5;
    this.brackets.style.setProperty('--mg-inset', `${insetPx.toFixed(1)}px`);
    this.brackets.style.opacity = (0.28 + slow * 0.48).toFixed(2);
    this.brackets.classList.toggle('static-lock', slow > 0.55);

    if (isPlaying) {
      const circ = 2 * Math.PI * 14;
      this.dialArc.style.strokeDasharray = `${circ.toFixed(1)}`;
      this.dialArc.style.strokeDashoffset = `${(circ * (1 - worldTimeScale)).toFixed(1)}`;
      this.dialArc.style.stroke = slow > 0.55 ? '#38bdf8' : '#f59e0b';
      this.dialText.textContent = `${worldTimeScale.toFixed(2)}×`;
      this.sweepAngle = (this.sweepAngle + realDt * (slow > 0.55 ? 85 : 210)) % 360;
      if (this.dialSweep) {
        this.dialSweep.setAttribute('transform', `rotate(${this.sweepAngle.toFixed(1)} 18 18)`);
      }
      const deg = ((Math.round((aimAngle * 180) / Math.PI) + 90) % 360 + 360) % 360;
      const modeLbl = slow > 0.55 ? 'STATIC' : 'LIVE';
      this.hudTelemetry.textContent = `HDG ${String(deg).padStart(3, '0')}° · ${String(activeContacts).padStart(2, '0')} TGT · ${modeLbl}`;
    }

    if (this.stingerTimer > 0) {
      this.stingerTimer -= realDt;
      if (this.stingerTimer <= 0.45 && !this.sectorStinger.classList.contains('out')) {
        this.sectorStinger.classList.add('out');
      }
      if (this.stingerTimer <= 0) {
        this.sectorStinger.classList.add('hidden');
      }
    }

    if (this.bossTimer > 0) {
      this.bossTimer -= realDt;
      if (this.bossTimer <= 0.35 && !this.bossStinger.classList.contains('out')) {
        this.bossStinger.classList.add('out');
      }
      if (this.bossTimer <= 0) {
        this.bossStinger.classList.add('hidden');
      }
    }

    if (this.parryTimer > 0) {
      this.parryTimer -= realDt;
      if (this.parryTimer <= 0) {
        this.parryStamp.classList.add('hidden');
      }
    }
  }

  dispose(): void {
    this.root.remove();
  }
}
