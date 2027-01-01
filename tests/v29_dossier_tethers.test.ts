import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_DOSSIERS, ENEMY_BESTIARY } from '../src/gameplay/CharacterLore';
import {
  getBossThreatTier,
  getEnemyThreatTier,
  renderBossSilhouetteSvg,
  renderEnemySilhouetteSvg,
} from '../src/ui/SvgIcons';

describe('v2.9.0 Tactical Encyclopedia Threat Tiers & SVG Silhouettes', () => {
  it('assigns valid threat tiers and SVG silhouettes to every enemy archetype', () => {
    assert.equal(ENEMY_BESTIARY.length, 8);
    const valid = new Set(['LOW', 'MED', 'HIGH', 'APEX']);
    const uniqueSvgs = new Set<string>();
    for (const e of ENEMY_BESTIARY) {
      const badge = getEnemyThreatTier(e.code);
      assert.ok(valid.has(badge.tier), `invalid tier for ${e.code}`);
      assert.match(badge.accent, /^#[0-9a-f]{6}$/i);
      const svg = renderEnemySilhouetteSvg(e.code, badge.accent);
      assert.ok(svg.startsWith('<svg ') && svg.endsWith('</svg>'));
      uniqueSvgs.add(svg);
    }
    assert.equal(uniqueSvgs.size, 8);
  });

  it('assigns escalating threat tiers and unique SVG silhouettes to all 5 bosses', () => {
    assert.equal(BOSS_DOSSIERS.length, 5);
    const uniqueSvgs = new Set<string>();
    for (const b of BOSS_DOSSIERS) {
      const badge = getBossThreatTier(b.id);
      assert.match(badge.accent, /^#[0-9a-f]{6}$/i);
      const svg = renderBossSilhouetteSvg(b.id, badge.accent);
      assert.ok(svg.startsWith('<svg ') && svg.endsWith('</svg>'));
      uniqueSvgs.add(svg);
    }
    assert.equal(uniqueSvgs.size, 5);
    assert.equal(getBossThreatTier('relay_walker').tier, 'LOW');
    assert.equal(getBossThreatTier('mimic_host').tier, 'MED');
    assert.equal(getBossThreatTier('gatekeeper_twins').tier, 'HIGH');
    assert.equal(getBossThreatTier('director_volkov').tier, 'APEX');
  });
});
