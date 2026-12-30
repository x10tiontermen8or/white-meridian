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

  private stingerTimer = 0;
  private bossTimer = 0;
  private parryTimer = 0;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'mg-layer';

    // Delicate corner viewfinder hairlines (contract gently during Kinematic Static)
    this.brackets = document.createElement('div');
    this.brackets.className = 'mg-brackets';
    this.brackets.innerHTML = `
      <span class="mg-brk tl"></span>
      <span class="mg-brk tr"></span>
      <span class="mg-brk bl"></span>
      <span class="mg-brk br"></span>
    `;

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
    _aimAngle = 0,
    _activeContacts = 0
  ): void {
    this.brackets.classList.toggle('hidden', !isPlaying);
    this.brackets.classList.toggle('dark', isDark);

    const slow = Math.max(0, Math.min(1, 1 - (worldTimeScale - 0.05) / 0.95));
    const insetPx = 10 + slow * 6;
    this.brackets.style.setProperty('--mg-inset', `${insetPx.toFixed(1)}px`);
    this.brackets.style.opacity = (0.14 + slow * 0.36).toFixed(2);
    this.brackets.classList.toggle('static-lock', slow > 0.55);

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
