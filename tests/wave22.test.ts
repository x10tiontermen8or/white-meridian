import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatEmojiRunGrid } from '../src/ui/RunCardExporter';

describe('Wave 22 Shareable Run Grid', () => {
  it('formats victory and mid-run share grids cleanly with zero external URLs', () => {
    const win = formatEmojiRunGrid({
      seedCode: 'M8Y8JX',
      seedNumber: 123,
      score: 14820,
      sectorReached: 5,
      elapsedSeconds: 312,
      kills: 42,
      perfectDeflects: 12,
      maxDeflectChain: 5,
      damageTaken: 40,
      bleedPurged: 30,
      coopMode: '1P_BOT',
      runMode: 'PURE_SKILL',
      peakStyleRank: 'S+',
      victory: true,
    });
    assert.ok(win.includes('CLEAR'));
    assert.ok(win.includes('🟩🟩🟩🟩🟩'));
    assert.ok(win.includes('PURE'));
    assert.ok(win.includes('M8Y8JX'));
    assert.ok(!win.includes('http'));

    const loss = formatEmojiRunGrid({
      seedCode: 'AB12CD',
      seedNumber: 456,
      score: 2100,
      sectorReached: 3,
      elapsedSeconds: 125,
      kills: 10,
      perfectDeflects: 3,
      maxDeflectChain: 2,
      damageTaken: 100,
      bleedPurged: 10,
      coopMode: '1P_SOLO',
      runMode: 'STANDARD',
      peakStyleRank: 'B',
      victory: false,
    });
    assert.ok(loss.includes('S03'));
    assert.ok(loss.includes('🟩🟩🟨⬛⬛'));
  });
});
