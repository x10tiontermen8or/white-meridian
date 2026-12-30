import type { RunStats } from '../core/types';
import type { CareerStats } from './CharacterLore';

export interface AchievementDef {
  id: string;
  code: string;
  title: string;
  desc: string;
  accent: string;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'first_blood', code: 'M01', title: 'FIRST ECHO', desc: 'Eliminate your first hostile', accent: '#38bdf8' },
  { id: 'parry_3', code: 'M02', title: 'PERFECT RHYTHM', desc: 'Land a 3× Perfect Deflect chain', accent: '#fbbf24' },
  { id: 'parry_10', code: 'M03', title: 'STEEL MIRROR', desc: 'Land 10 Perfect Deflects in one run', accent: '#fde047' },
  { id: 'stealth_kill', code: 'M04', title: 'GHOST SWEEPER', desc: 'Execute an unalerted rear takedown', accent: '#2dd4bf' },
  { id: 'overdrive', code: 'M05', title: 'MERIDIAN PULSE', desc: 'Unleash a 100% Resonance Overdrive', accent: '#0ea5e9' },
  { id: 'emp_used', code: 'M06', title: 'GRID OVERRIDE', desc: 'Trigger an EMP Override console', accent: '#22d3ee' },
  { id: 'crate_5', code: 'M07', title: 'BREACHER', desc: 'Shatter 5 destructible cover crates', accent: '#fb923c' },
  { id: 'elite_hunter', code: 'M08', title: 'OVERCHARGE NULL', desc: 'Eliminate an Elite hostile variant', accent: '#f59e0b' },
  { id: 'archivist', code: 'M09', title: 'ARCHIVIST', desc: 'Recover 5 encrypted Field Logs', accent: '#a78bfa' },
  { id: 'pure_clear', code: 'M10', title: 'PURE ASCETIC', desc: 'Clear Sector 5 in Pure-Skill Mode', accent: '#f43f5e' },
  { id: 'victory', code: 'M11', title: 'WHITE SILENCE', desc: 'Terminate the First Broadcast', accent: '#34d399' },
  { id: 'boss_rush', code: 'M12', title: 'GAUNTLET ACE', desc: 'Complete Boss Rush mode', accent: '#fb7185' },
  { id: 'endless_5', code: 'M13', title: 'ENDURANCE V', desc: 'Survive to Wave 5 in Endless Arena', accent: '#38bdf8' },
  { id: 'ascension_clear', code: 'M14', title: 'ASCENDANT', desc: 'Clear Sector 5 on Threat Ascension A1+', accent: '#f59e0b' },
  { id: 'pact_run', code: 'M15', title: 'OATHKEEPER', desc: 'Finish a run with ×1.50+ multiplier', accent: '#c084fc' },
];

export interface AchievementContext {
  stats?: RunStats;
  career: CareerStats;
  logsCount: number;
  stealthKillJustNow?: boolean;
  overdriveJustNow?: boolean;
  empJustNow?: boolean;
  bossRushBest?: number;
  endlessBestWave?: number;
}

export function evaluateAchievements(
  ctx: AchievementContext,
  existing: ReadonlySet<string>
): AchievementDef[] {
  const newly: AchievementDef[] = [];
  const check = (id: string, ok: boolean) => {
    if (!ok || existing.has(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (def) newly.push(def);
  };

  check('first_blood', ctx.career.totalKills >= 1 || (ctx.stats?.kills ?? 0) >= 1);
  check('parry_3', ctx.career.maxChain >= 3 || (ctx.stats?.maxDeflectChain ?? 0) >= 3);
  check('parry_10', (ctx.stats?.perfectDeflects ?? 0) >= 10);
  check('stealth_kill', Boolean(ctx.stealthKillJustNow));
  check('overdrive', Boolean(ctx.overdriveJustNow));
  check('emp_used', Boolean(ctx.empJustNow) || (ctx.stats?.empOverrides ?? 0) >= 1);
  check('crate_5', ctx.career.totalCratesBroken >= 5 || (ctx.stats?.cratesBroken ?? 0) >= 5);
  check('elite_hunter', (ctx.stats?.elitesSlain ?? 0) >= 1);
  check('archivist', ctx.logsCount >= 5);
  check('pure_clear', Boolean(ctx.stats?.victory && ctx.stats.runMode === 'PURE_SKILL'));
  check('victory', Boolean(ctx.stats?.victory) || ctx.career.victories >= 1);
  check('boss_rush', Boolean(ctx.bossRushBest && ctx.bossRushBest > 0));
  check('endless_5', (ctx.endlessBestWave ?? 0) >= 5);
  check('ascension_clear', Boolean(ctx.stats?.victory && (ctx.stats.ascension ?? 0) >= 1));
  check('pact_run', Boolean(ctx.stats && (ctx.stats.pactMultiplier ?? 1) >= 1.5));

  return newly;
}
