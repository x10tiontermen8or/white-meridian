export type SignalSurgePhase = 'idle' | 'warning' | 'active';

export interface SignalSurgeState {
  phase: SignalSurgePhase;
  timer: number;
  count: number;
}

export function createSignalSurgeState(): SignalSurgeState {
  return {
    phase: 'idle',
    timer: 14.0,
    count: 0,
  };
}

export interface SignalSurgeStep {
  enteredWarning: boolean;
  enteredActive: boolean;
  endedActive: boolean;
  perfectWindowBonus: number;
  scoreMult: number;
}

/**
 * Pure headless risk/reward Signal Surge event controller for Sectors 3–5.
 * Brief warning sweep -> 4.2s harmonic resonance window (+0.08s parry window & 1.5× score!).
 */
export function stepSignalSurge(
  st: SignalSurgeState,
  dt: number,
  sectorIndex: number
): SignalSurgeStep {
  const out: SignalSurgeStep = {
    enteredWarning: false,
    enteredActive: false,
    endedActive: false,
    perfectWindowBonus: st.phase === 'active' ? 0.08 : 0,
    scoreMult: st.phase === 'active' ? 1.5 : 1.0,
  };

  if (sectorIndex < 2) return out;

  st.timer -= dt;
  if (st.timer <= 0) {
    if (st.phase === 'idle') {
      st.phase = 'warning';
      st.timer = 1.8;
      out.enteredWarning = true;
    } else if (st.phase === 'warning') {
      st.phase = 'active';
      st.timer = 4.2;
      st.count++;
      out.enteredActive = true;
      out.perfectWindowBonus = 0.08;
      out.scoreMult = 1.5;
    } else {
      st.phase = 'idle';
      st.timer = Math.max(12, 18 - sectorIndex * 1.2);
      out.endedActive = true;
      out.perfectWindowBonus = 0;
      out.scoreMult = 1.0;
    }
  }
  return out;
}
