import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { encodeSeedCode, hashCombine, SeededRng } from '../src/core/Prng';

describe('SeededRng', () => {
  it('produces identical deterministic sequences for the same seed', () => {
    const a = new SeededRng(123456);
    const b = new SeededRng(123456);
    for (let i = 0; i < 20; i++) {
      assert.equal(a.next(), b.next());
    }
  });

  it('produces distinct sequences for different seeds', () => {
    const a = new SeededRng(111);
    const b = new SeededRng(222);
    assert.notEqual(a.next(), b.next());
  });

  it('encodes short readable 6-char seed codes deterministically', () => {
    const code1 = encodeSeedCode(987654321);
    const code2 = encodeSeedCode(987654321);
    assert.equal(code1, code2);
    assert.equal(code1.length, 6);
    assert.match(code1, /^[A-Z2-9]{6}$/);
    assert.notEqual(hashCombine(1, 2), hashCombine(2, 1));
  });
});
