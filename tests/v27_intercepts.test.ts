import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getSectorInterceptWhisper, SECTOR_INTERCEPT_WHISPERS } from '../src/gameplay/StoryEngine';

describe('v2.7.0 Dead-Band Intercept Whispers', () => {
  it('defines 5 unique atmospheric radio intercept whispers across sectors 1-5', () => {
    assert.equal(SECTOR_INTERCEPT_WHISPERS.length, 5);
    assert.equal(new Set(SECTOR_INTERCEPT_WHISPERS).size, 5);
    for (let i = 0; i < 5; i++) {
      assert.ok(getSectorInterceptWhisper(i).includes('MHz'));
    }
    assert.equal(getSectorInterceptWhisper(-2), SECTOR_INTERCEPT_WHISPERS[0]);
    assert.equal(getSectorInterceptWhisper(99), SECTOR_INTERCEPT_WHISPERS[4]);
  });
});
