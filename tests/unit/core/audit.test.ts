import { describe, expect, it } from 'vitest';
import { auditImage } from '../../../src/core/audit';
import { createImage } from '../../../src/core/image';
import { addNoise, blur, rng, scaleNearest } from '../../helpers/images';
import { creatureSprite } from '../../helpers/sprites';

const sprite = creatureSprite(24, 1234, 6);

describe('auditImage', () => {
  it.each([1, 2, 3, 4, 8])('accepts clean pixel art at x%i', (scale) => {
    expect(auditImage(scaleNearest(sprite, scale))).toEqual({ status: 'ok', issues: [] });
  });

  it('accepts a single-color image', () => {
    const data = new Uint8ClampedArray(16 * 16 * 4).fill(255);
    expect(auditImage(createImage(16, 16, data)).status).toBe('ok');
  });

  it('flags cells of unequal size from a non-integer upscale', () => {
    const audit = auditImage(scaleNearest(sprite, 4.5));
    expect(audit).toEqual({ status: 'repair', issues: ['uneven-cells'] });
  });

  it('flags blurred, noisy cells', () => {
    const audit = auditImage(addNoise(blur(scaleNearest(sprite, 8)), 5, 1));
    expect(audit.status).toBe('repair');
    expect(audit.issues).toContain('mixed-cells');
  });

  it('flags semi-transparent pixels', () => {
    const data = new Uint8ClampedArray(sprite.data);
    data[3] = 120;
    const audit = auditImage(createImage(sprite.width, sprite.height, data));
    expect(audit).toEqual({ status: 'repair', issues: ['semi-transparent'] });
  });

  it('does not judge an image without a reliable pixel grid', () => {
    const random = rng(7);
    const noise = createImage(96, 96);
    for (let i = 0; i < noise.data.length; i++)
      noise.data[i] = i % 4 === 3 ? 255 : Math.floor(random() * 256);
    expect(auditImage(noise)).toEqual({ status: 'uncertain', issues: [] });
  });
});
