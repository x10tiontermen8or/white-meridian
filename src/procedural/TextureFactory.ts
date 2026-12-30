import * as THREE from 'three';
import { SectorTheme } from './SectorThemes';

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  colorSpace: THREE.ColorSpace = THREE.SRGBColorSpace
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = colorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export class TextureFactory {
  private created: THREE.Texture[] = [];

  private track(tex: THREE.CanvasTexture): THREE.CanvasTexture {
    this.created.push(tex);
    return tex;
  }

  dispose(): void {
    for (const tex of this.created) {
      tex.dispose();
    }
    this.created.length = 0;
  }

  createFloorTexture(theme: SectorTheme, repeatX = 4, repeatY = 3): THREE.CanvasTexture {
    const [canvas, ctx] = makeCanvas(256);
    ctx.fillStyle = theme.floorBase;
    ctx.fillRect(0, 0, 256, 256);

    if (theme.floorKind === 'snow') {
      // Seamless powder-blue snowdrifts + delicate wind ripples (no harsh tile seams!)
      const patches = [
        [64, 64, 52],
        [185, 82, 58],
        [118, 194, 62],
        [40, 210, 44],
        [220, 195, 48],
      ];
      for (const [x, y, r] of patches) {
        const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
        grad.addColorStop(0, theme.floorAccent);
        grad.addColorStop(1, 'rgba(232,240,247,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle swept wind lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const y = 26 + i * 38;
        ctx.beginPath();
        ctx.moveTo(16 + (i % 3) * 20, y);
        ctx.quadraticCurveTo(128, y + 7, 232 - (i % 2) * 24, y - 3);
        ctx.stroke();
      }
      for (let i = 0; i < 320; i++) {
        const sx = (i * 97 + 13) % 256;
        const sy = (i * 53 + 29) % 256;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.72)' : 'rgba(145,175,205,0.22)';
        ctx.fillRect(sx, sy, 2, 2);
      }
    } else if (theme.floorKind === 'tile') {
      // Crisp retro mint ceramic grid tiles
      const step = 64;
      for (let gx = 0; gx < 256; gx += step) {
        for (let gy = 0; gy < 256; gy += step) {
          const alt = ((gx / step) + (gy / step)) % 2 === 0;
          ctx.fillStyle = alt ? theme.floorBase : theme.floorAccent;
          ctx.fillRect(gx + 2, gy + 2, step - 4, step - 4);
        }
      }
      ctx.strokeStyle = 'rgba(65, 98, 86, 0.25)';
      ctx.lineWidth = 2;
      for (let g = 0; g <= 256; g += step) {
        ctx.beginPath();
        ctx.moveTo(g, 0);
        ctx.lineTo(g, 256);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, g);
        ctx.lineTo(256, g);
        ctx.stroke();
      }
      for (let i = 0; i < 160; i++) {
        const sx = (i * 89) % 256;
        const sy = (i * 61) % 256;
        ctx.fillStyle = i % 5 === 0 ? 'rgba(232,131,111,0.16)' : 'rgba(255,255,255,0.2)';
        ctx.fillRect(sx, sy, 2, 2);
      }
    } else if (theme.floorKind === 'concrete') {
      // Slatted brutalist concrete panels with expansion seams
      ctx.strokeStyle = 'rgba(35, 45, 58, 0.28)';
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, 128, 128);
      ctx.strokeRect(128, 0, 128, 128);
      ctx.strokeRect(0, 128, 128, 128);
      ctx.strokeRect(128, 128, 128, 128);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(4, 4, 120, 6);
      ctx.fillRect(132, 132, 120, 6);
      for (let i = 0; i < 380; i++) {
        const sx = (i * 43 + 7) % 256;
        const sy = (i * 113 + 17) % 256;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(30,40,55,0.14)' : 'rgba(255,240,225,0.1)';
        ctx.fillRect(sx, sy, 2, 2);
      }
    } else if (theme.floorKind === 'cavern') {
      // Industrial grate + charcoal basalt slate
      ctx.fillStyle = theme.floorAccent;
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = theme.floorBase;
      ctx.fillRect(6, 6, 116, 116);
      ctx.fillRect(134, 6, 116, 116);
      ctx.fillRect(6, 134, 116, 116);
      ctx.fillRect(134, 134, 116, 116);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.12)';
      ctx.lineWidth = 2;
      ctx.strokeRect(12, 12, 104, 104);
      ctx.strokeRect(140, 140, 104, 104);
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = i % 4 === 0 ? 'rgba(130, 165, 210, 0.12)' : 'rgba(10, 12, 18, 0.25)';
        ctx.fillRect((i * 71) % 256, (i * 37) % 256, 3, 2);
      }
    } else {
      // Obsidian monolith plates with subtle inlaid brass/gold hairlines
      ctx.fillStyle = theme.floorBase;
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(245, 185, 66, 0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, 248, 248);
      ctx.beginPath();
      ctx.moveTo(128, 0);
      ctx.lineTo(128, 256);
      ctx.moveTo(0, 128);
      ctx.lineTo(256, 128);
      ctx.stroke();
      ctx.fillStyle = theme.floorAccent;
      ctx.fillRect(20, 20, 88, 88);
      ctx.fillRect(148, 148, 88, 88);
      for (let i = 0; i < 200; i++) {
        ctx.fillStyle = i % 7 === 0 ? 'rgba(245, 185, 66, 0.1)' : 'rgba(255,255,255,0.04)';
        ctx.fillRect((i * 67) % 256, (i * 107) % 256, 2, 2);
      }
    }

    return this.track(finalizeTexture(canvas, repeatX, repeatY));
  }

  createWoodTexture(baseColor = '#be926a'): THREE.CanvasTexture {
    const [canvas, ctx] = makeCanvas(128);
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? 'rgba(65,35,15,0.12)' : 'rgba(255,235,210,0.08)';
      ctx.fillRect(0, y, 128, 3);
    }
    ctx.strokeStyle = 'rgba(55,30,14,0.22)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 128; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(128, y);
      ctx.stroke();
    }
    return this.track(finalizeTexture(canvas, 1, 1));
  }

  createHazardStripeTexture(primary = '#f59e0b', dark = '#242936'): THREE.CanvasTexture {
    const [canvas, ctx] = makeCanvas(128);
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = primary;
    for (let i = -128; i < 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 16, 0);
      ctx.lineTo(i + 144, 128);
      ctx.lineTo(i + 128, 128);
      ctx.closePath();
      ctx.fill();
    }
    return this.track(finalizeTexture(canvas, 2, 1));
  }

  createBrushedMetalTexture(base = '#c2cdd8'): THREE.CanvasTexture {
    const [canvas, ctx] = makeCanvas(128);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 2) {
      const alpha = 0.03 + ((y * 19) % 7) * 0.012;
      ctx.fillStyle = y % 4 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(20,30,45,${alpha})`;
      ctx.fillRect(0, y, 128, 1);
    }
    return this.track(finalizeTexture(canvas, 1, 1));
  }

  createSoftShadowTexture(): THREE.CanvasTexture {
    const [canvas, ctx] = makeCanvas(128);
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0, 'rgba(12, 18, 28, 0.55)');
    grad.addColorStop(0.6, 'rgba(12, 18, 28, 0.22)');
    grad.addColorStop(1, 'rgba(12, 18, 28, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return this.track(finalizeTexture(canvas, 1, 1));
  }

  createGlowTexture(colorHex = '#ffffff'): THREE.CanvasTexture {
    const [canvas, ctx] = makeCanvas(128);
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
    grad.addColorStop(0, colorHex);
    grad.addColorStop(0.45, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return this.track(finalizeTexture(canvas, 1, 1));
  }

  createMagmaTexture(colorA = '#2e1612', colorB = '#ea580c'): THREE.CanvasTexture {
    const [canvas, ctx] = makeCanvas(256);
    ctx.fillStyle = colorA;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 14; i++) {
      const x = (i * 59 + 17) % 256;
      const y = (i * 97 + 11) % 256;
      const r = 20 + (i % 4) * 16;
      const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(0, '#fbbf24');
      grad.addColorStop(0.45, colorB);
      grad.addColorStop(1, 'rgba(46,22,18,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return this.track(finalizeTexture(canvas, 3, 3));
  }
}
