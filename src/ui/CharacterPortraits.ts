import type { MoodId, SpeakerId } from '../gameplay/StoryEngine';

const MOOD_COLORS: Record<MoodId, string> = {
  calm: '#38bdf8',
  alert: '#f59e0b',
  strained: '#fb7185',
  resolute: '#34d399',
  corrupted: '#f97316',
};

/**
 * Procedural minimalist Cold-War graphic-novel SVG bust portraits (zero external assets).
 */
export function renderCharacterPortraitSvg(speaker: SpeakerId, mood: MoodId): string {
  const glow = MOOD_COLORS[mood];
  const glitch = mood === 'corrupted' ? `<line x1="6" y1="22" x2="58" y2="22" stroke="${glow}" stroke-width="1.4" opacity="0.7"/><line x1="10" y1="40" x2="54" y2="40" stroke="#fef08a" stroke-width="1" opacity="0.55"/>` : '';

  if (speaker === 'vera') {
    return `<svg viewBox="0 0 64 64" class="cp-svg" aria-hidden="true">
      <rect width="64" height="64" rx="10" fill="#0f1f33"/>
      <circle cx="32" cy="30" r="24" fill="${glow}" opacity="0.14"/>
      <path d="M12 62 C14 46 22 42 32 42 C42 42 50 46 52 62 Z" fill="#e2e8f0"/>
      <path d="M18 46 L32 54 L46 46 L48 62 L16 62 Z" fill="#2563eb"/>
      <path d="M22 42 C24 38 40 38 42 42 L44 48 C38 51 26 51 20 48 Z" fill="#1d4ed8"/>
      <rect x="20" y="16" width="24" height="24" rx="9" fill="#1e293b"/>
      <rect x="23" y="24" width="18" height="8" rx="3" fill="${glow}"/>
      <rect x="25" y="26" width="8" height="2" rx="1" fill="#f8fafc" opacity="0.75"/>
      <circle cx="17" cy="28" r="3.5" fill="#334155"/><circle cx="47" cy="28" r="3.5" fill="#334155"/>
      <circle cx="17" cy="28" r="1.4" fill="${glow}"/><circle cx="47" cy="28" r="1.4" fill="${glow}"/>
      <path d="M24 14 L40 14 L38 18 L26 18 Z" fill="#2563eb"/>
      ${glitch}
    </svg>`;
  }

  if (speaker === 'kova') {
    return `<svg viewBox="0 0 64 64" class="cp-svg" aria-hidden="true">
      <rect width="64" height="64" rx="10" fill="#23141c"/>
      <circle cx="32" cy="30" r="24" fill="${glow}" opacity="0.16"/>
      <path d="M10 62 C12 45 21 41 32 41 C43 41 52 45 54 62 Z" fill="#f8fafc"/>
      <path d="M16 45 L32 54 L48 45 L50 62 L14 62 Z" fill="#be123c"/>
      <rect x="19" y="15" width="26" height="25" rx="8" fill="#1f2937"/>
      <path d="M18 22 L46 22 L44 26 L20 26 Z" fill="#0f172a"/>
      <rect x="23" y="26" width="18" height="7" rx="2.5" fill="${glow}"/>
      <rect x="26" y="27.5" width="12" height="1.8" rx="0.9" fill="#fff1f2" opacity="0.7"/>
      <path d="M14 48 L22 43 L25 46 L17 53 Z" fill="#f4685b"/>
      <rect x="29" y="12" width="6" height="6" rx="1.5" fill="#f4685b"/>
      ${glitch}
    </svg>`;
  }

  if (speaker === 'kestrel') {
    return `<svg viewBox="0 0 64 64" class="cp-svg" aria-hidden="true">
      <rect width="64" height="64" rx="10" fill="#0b1f22"/>
      <circle cx="32" cy="32" r="24" fill="${glow}" opacity="0.16"/>
      <line x1="32" y1="8" x2="32" y2="18" stroke="#64748b" stroke-width="2.5"/>
      <circle cx="32" cy="8" r="3" fill="${glow}"/>
      <rect x="8" y="29" width="10" height="6" rx="2" fill="#334155"/>
      <rect x="46" y="29" width="10" height="6" rx="2" fill="#334155"/>
      <rect x="16" y="18" width="32" height="28" rx="7" fill="#e2e8f0"/>
      <rect x="16" y="28" width="32" height="5" fill="#1e293b"/>
      <circle cx="32" cy="32" r="10.5" fill="#0f172a"/>
      <circle cx="32" cy="32" r="6.8" fill="${glow}"/>
      <circle cx="29.5" cy="29.5" r="2.2" fill="#f8fafc" opacity="0.85"/>
      <path d="M22 52 Q32 47 42 52" stroke="${glow}" stroke-width="2" fill="none" opacity="0.7"/>
      ${glitch}
    </svg>`;
  }

  // Director Volkov
  return `<svg viewBox="0 0 64 64" class="cp-svg" aria-hidden="true">
    <rect width="64" height="64" rx="10" fill="#1b1422"/>
    <circle cx="32" cy="30" r="25" fill="none" stroke="#f5b942" stroke-width="2" opacity="0.55"/>
    <circle cx="32" cy="30" r="19" fill="none" stroke="${glow}" stroke-width="1.3" stroke-dasharray="5 3" opacity="0.7"/>
    <path d="M10 62 C12 44 21 40 32 40 C43 40 52 44 54 62 Z" fill="#2e2638"/>
    <path d="M14 44 L24 41 L32 47 L40 41 L50 44 L52 50 L12 50 Z" fill="#f5b942"/>
    <polygon points="32,12 43,19 41,38 23,38 21,19" fill="#18121f" stroke="#f5b942" stroke-width="1.4"/>
    <rect x="24" y="25" width="16" height="4.5" rx="1.5" fill="${glow}"/>
    <polygon points="32,48 37,54 32,60 27,54" fill="${glow}"/>
    ${glitch}
  </svg>`;
}
