import * as THREE from 'three';
import { SectorTheme } from './SectorThemes';

export interface PbrMaterialMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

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

/**
 * Generates a real Sobel tangent-space Normal Map directly from a grayscale heightfield canvas.
 */
function buildNormalFromHeight(heightCanvas: HTMLCanvasElement, strength = 2.4): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const [out, oCtx] = makeCanvas(w);
  const dst = oCtx.createImageData(w, h);
  const d = dst.data;

  const sample = (x: number, y: number): number => {
    const cx = ((x % w) + w) % w;
    const cy = ((y % h) + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      d[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  oCtx.putImageData(dst, 0, 0);
  return out;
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

  /**
   * Generates paired Albedo + Sobel Normal + Roughness PBR maps per sector floor.
   */
  createPbrFloorMaps(theme: SectorTheme, repeatX = 4, repeatY = 3): PbrMaterialMaps {
    const [albedoC, a] = makeCanvas(256);
    const [heightC, h] = makeCanvas(256);
    const [roughC, r] = makeCanvas(256);

    a.fillStyle = theme.floorBase;
    a.fillRect(0, 0, 256, 256);
    h.fillStyle = '#808080';
    h.fillRect(0, 0, 256, 256);
    r.fillStyle = theme.floorKind === 'tile' ? '#585858' : '#d8d8d8';
    r.fillRect(0, 0, 256, 256);

    if (theme.floorKind === 'snow') {
      const patches = [
        [64, 64, 52],
        [185, 82, 58],
        [118, 194, 62],
        [40, 210, 44],
        [220, 195, 48],
      ];
      for (const [x, y, rad] of patches) {
        const gA = a.createRadialGradient(x, y, 2, x, y, rad);
        gA.addColorStop(0, theme.floorAccent);
        gA.addColorStop(1, 'rgba(232,240,247,0)');
        a.fillStyle = gA;
        a.beginPath();
        a.arc(x, y, rad, 0, Math.PI * 2);
        a.fill();

        const gH = h.createRadialGradient(x, y, 2, x, y, rad);
        gH.addColorStop(0, 'rgba(215,215,215,0.75)');
        gH.addColorStop(1, 'rgba(128,128,128,0)');
        h.fillStyle = gH;
        h.beginPath();
        h.arc(x, y, rad, 0, Math.PI * 2);
        h.fill();
      }
      // Wind-swept snow ripples in both albedo and heightfield
      a.strokeStyle = 'rgba(255,255,255,0.44)';
      a.lineWidth = 2.2;
      h.strokeStyle = 'rgba(208,208,208,0.55)';
      h.lineWidth = 3.5;
      for (let i = 0; i < 6; i++) {
        const y = 26 + i * 38;
        a.beginPath();
        a.moveTo(16 + (i % 3) * 20, y);
        a.quadraticCurveTo(128, y + 7, 232 - (i % 2) * 24, y - 3);
        a.stroke();
        // Sastrugi soft shadow trough just below each sunlit ridge
        a.strokeStyle = 'rgba(130,158,188,0.16)';
        a.beginPath();
        a.moveTo(18 + (i % 3) * 20, y + 4);
        a.quadraticCurveTo(128, y + 11, 230 - (i % 2) * 24, y + 1);
        a.stroke();
        a.strokeStyle = 'rgba(255,255,255,0.44)';
        h.beginPath();
        h.moveTo(16 + (i % 3) * 20, y);
        h.quadraticCurveTo(128, y + 7, 232 - (i % 2) * 24, y - 3);
        h.stroke();
      }
      // Subtle micro-grain wind-packed frost crust layer
      for (let i = 0; i < 180; i++) {
        const px = (i * 71 + 19) % 256;
        const py = (i * 137 + 31) % 256;
        h.fillStyle = i % 2 === 0 ? 'rgba(148,148,148,0.35)' : 'rgba(104,104,104,0.35)';
        h.fillRect(px, py, 3, 2);
      }
      // Ice crystal micro-glints in roughness map!
      for (let i = 0; i < 420; i++) {
        const sx = (i * 97 + 13) % 256;
        const sy = (i * 53 + 29) % 256;
        a.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.74)' : 'rgba(145,175,205,0.22)';
        a.fillRect(sx, sy, 2, 2);
        if (i % 4 === 0) {
          r.fillStyle = '#383838'; // glistening snow crystal!
          r.fillRect(sx, sy, 2, 2);
          h.fillStyle = '#dcdcdc';
          h.fillRect(sx, sy, 2, 2);
        }
      }
    } else if (theme.floorKind === 'tile') {
      const step = 64;
      r.fillStyle = '#484848'; // glossy ceramic tile faces!
      r.fillRect(0, 0, 256, 256);
      for (let gx = 0; gx < 256; gx += step) {
        for (let gy = 0; gy < 256; gy += step) {
          const alt = ((gx / step) + (gy / step)) % 2 === 0;
          a.fillStyle = alt ? theme.floorBase : theme.floorAccent;
          a.fillRect(gx + 3, gy + 3, step - 6, step - 6);
          // Per-tile subtle tonal variation + inner ceramic bevel highlight
          const tint = (((gx * 7 + gy * 13) % 5) - 2) * 0.02;
          a.fillStyle = tint >= 0 ? `rgba(255,255,255,${tint + 0.03})` : `rgba(30,52,48,${Math.abs(tint)})`;
          a.fillRect(gx + 4, gy + 4, step - 8, step - 8);
          a.strokeStyle = 'rgba(255,255,255,0.28)';
          a.lineWidth = 1.5;
          a.strokeRect(gx + 5, gy + 5, step - 10, step - 10);
          // Baked corner crevice AO inside each tile edge
          a.fillStyle = 'rgba(42,68,62,0.08)';
          a.fillRect(gx + 3, gy + 3, step - 6, 4);
          a.fillRect(gx + 3, gy + 3, 4, step - 6);
          h.fillStyle = alt ? '#e4e4e4' : '#d2d2d2';
          h.fillRect(gx + 3, gy + 3, step - 6, step - 6);
        }
      }
      // Micro-wear scuff speckles on ceramic glaze roughness
      for (let i = 0; i < 160; i++) {
        const sx = (i * 83 + 5) % 256;
        const sy = (i * 47 + 19) % 256;
        r.fillStyle = i % 3 === 0 ? '#747474' : '#323232';
        r.fillRect(sx, sy, 3, 2);
      }
      // Deep matte grout lines
      a.strokeStyle = 'rgba(58, 86, 76, 0.34)';
      a.lineWidth = 4;
      h.strokeStyle = '#303030';
      h.lineWidth = 5;
      r.strokeStyle = '#efefef';
      r.lineWidth = 5;
      for (let g = 0; g <= 256; g += step) {
        a.beginPath(); a.moveTo(g, 0); a.lineTo(g, 256); a.stroke();
        a.beginPath(); a.moveTo(0, g); a.lineTo(256, g); a.stroke();
        h.beginPath(); h.moveTo(g, 0); h.lineTo(g, 256); h.stroke();
        h.beginPath(); h.moveTo(0, g); h.lineTo(256, g); h.stroke();
        r.beginPath(); r.moveTo(g, 0); r.lineTo(g, 256); r.stroke();
        r.beginPath(); r.moveTo(0, g); r.lineTo(256, g); r.stroke();
      }
    } else if (theme.floorKind === 'concrete') {
      a.strokeStyle = 'rgba(30, 40, 52, 0.38)';
      a.lineWidth = 4;
      h.strokeStyle = '#282828';
      h.lineWidth = 5;
      r.fillStyle = '#c8c8c8';
      r.fillRect(0, 0, 256, 256);
      for (const x of [0, 128]) {
        for (const y of [0, 128]) {
          a.strokeRect(x, y, 128, 128);
          h.strokeRect(x, y, 128, 128);
          // Formwork tie bolts + subtle rust drainage streaks
          for (const [bx, by] of [[x + 14, y + 14], [x + 114, y + 14], [x + 14, y + 114], [x + 114, y + 114]]) {
            a.fillStyle = 'rgba(20, 28, 40, 0.44)';
            a.beginPath(); a.arc(bx, by, 3, 0, Math.PI * 2); a.fill();
            a.fillStyle = 'rgba(130, 82, 54, 0.16)';
            a.fillRect(bx - 1, by + 3, 2, 12);
            h.fillStyle = '#404040';
            h.beginPath(); h.arc(bx, by, 3.5, 0, Math.PI * 2); h.fill();
          }
          // Subtle baked corner crevice AO darkening
          const ao = a.createLinearGradient(x, y, x, y + 18);
          ao.addColorStop(0, 'rgba(18,24,34,0.2)');
          ao.addColorStop(1, 'rgba(18,24,34,0)');
          a.fillStyle = ao;
          a.fillRect(x, y, 128, 18);
        }
      }
      // Subtle hairline stress crack layer
      a.strokeStyle = 'rgba(18,26,38,0.24)';
      a.lineWidth = 1;
      h.strokeStyle = '#3c3c3c';
      h.lineWidth = 1.5;
      a.beginPath(); a.moveTo(28, 92); a.lineTo(54, 108); a.lineTo(68, 146); a.stroke();
      h.beginPath(); h.moveTo(28, 92); h.lineTo(54, 108); h.lineTo(68, 146); h.stroke();
      for (let i = 0; i < 480; i++) {
        const sx = (i * 43 + 7) % 256;
        const sy = (i * 113 + 17) % 256;
        a.fillStyle = i % 2 === 0 ? 'rgba(28,36,48,0.16)' : 'rgba(255,240,225,0.08)';
        a.fillRect(sx, sy, 2, 2);
        h.fillStyle = i % 2 === 0 ? '#707070' : '#969696';
        h.fillRect(sx, sy, 2, 2);
        if (i % 5 === 0) {
          r.fillStyle = '#888888'; // damp evening patch
          r.fillRect(sx, sy, 6, 4);
        }
      }
    } else if (theme.floorKind === 'cavern') {
      // Industrial basalt diamond-plate steel deck
      a.fillStyle = theme.floorAccent;
      a.fillRect(0, 0, 256, 256);
      r.fillStyle = '#6c6c6c';
      r.fillRect(0, 0, 256, 256);
      for (const [qx, qy] of [[6, 6], [134, 6], [6, 134], [134, 134]]) {
        a.fillStyle = theme.floorBase;
        a.fillRect(qx, qy, 116, 116);
        // Subtle crevice AO vignette per steel deck plate
        a.strokeStyle = 'rgba(6,10,18,0.42)';
        a.lineWidth = 4;
        a.strokeRect(qx + 2, qy + 2, 112, 112);
        h.fillStyle = '#c4c4c4';
        h.fillRect(qx, qy, 116, 116);
        a.strokeStyle = 'rgba(245, 158, 11, 0.24)';
        a.lineWidth = 2;
        a.strokeRect(qx + 7, qy + 7, 102, 102);
        // Corner anchor bolts
        for (const [bx, by] of [[qx + 12, qy + 12], [qx + 104, qy + 12], [qx + 12, qy + 104], [qx + 104, qy + 104]]) {
          a.fillStyle = 'rgba(203,213,225,0.42)';
          a.beginPath(); a.arc(bx, by, 2.5, 0, Math.PI * 2); a.fill();
          h.fillStyle = '#f2f2f2';
          h.beginPath(); h.arc(bx, by, 3, 0, Math.PI * 2); h.fill();
        }
      }
      // Subtle diamond tread bumps
      h.fillStyle = '#ededed';
      r.fillStyle = '#404040';
      for (let gx = 16; gx < 256; gx += 16) {
        for (let gy = 16; gy < 256; gy += 16) {
          if ((gx + gy) % 32 === 0) {
            h.fillRect(gx, gy, 6, 2);
            r.fillRect(gx, gy, 6, 2);
          } else {
            h.fillRect(gx, gy, 2, 6);
            r.fillRect(gx, gy, 2, 6);
          }
        }
      }
    } else {
      // Obsidian monolith plates with inlaid brushed gold conductors
      a.fillStyle = theme.floorBase;
      a.fillRect(0, 0, 256, 256);
      r.fillStyle = '#4a4a4a';
      r.fillRect(0, 0, 256, 256);
      h.fillStyle = '#d4d4d4';
      h.fillRect(6, 6, 244, 244);
      a.fillStyle = theme.floorAccent;
      a.fillRect(20, 20, 88, 88);
      a.fillRect(148, 148, 88, 88);
      a.strokeStyle = 'rgba(245, 185, 66, 0.42)';
      a.lineWidth = 3;
      a.strokeRect(4, 4, 248, 248);
      a.beginPath();
      a.moveTo(128, 0); a.lineTo(128, 256);
      a.moveTo(0, 128); a.lineTo(256, 128);
      a.stroke();
      // Subtle geometric etched obsidian bus traces & micro gold vias
      a.strokeStyle = 'rgba(245, 185, 66, 0.22)';
      a.lineWidth = 1.5;
      a.beginPath();
      a.moveTo(20, 64); a.lineTo(64, 64); a.lineTo(84, 84);
      a.moveTo(172, 172); a.lineTo(192, 192); a.lineTo(236, 192);
      a.stroke();
      a.fillStyle = 'rgba(251, 191, 36, 0.55)';
      for (const [vx, vy] of [[84, 84], [172, 172], [128, 128]]) {
        a.beginPath(); a.arc(vx, vy, 2.5, 0, Math.PI * 2); a.fill();
      }
      // Subtle specular mineral flecking across obsidian stone
      for (let i = 0; i < 140; i++) {
        const px = (i * 61 + 13) % 256;
        const py = (i * 109 + 7) % 256;
        r.fillStyle = i % 2 === 0 ? '#2e2e2e' : '#6e6e6e';
        r.fillRect(px, py, 3, 2);
      }
      // Gleaming inlaid brass grooves
      h.strokeStyle = '#454545';
      h.lineWidth = 4;
      h.strokeRect(4, 4, 248, 248);
      r.strokeStyle = '#1c1c1c';
      r.lineWidth = 4;
      r.strokeRect(4, 4, 248, 248);
    }

    const normalCanvas = buildNormalFromHeight(heightC, theme.floorKind === 'snow' ? 2.1 : 3.0);
    return {
      map: this.track(finalizeTexture(albedoC, repeatX, repeatY, THREE.SRGBColorSpace)),
      normalMap: this.track(finalizeTexture(normalCanvas, repeatX, repeatY, THREE.NoColorSpace)),
      roughnessMap: this.track(finalizeTexture(roughC, repeatX, repeatY, THREE.NoColorSpace)),
    };
  }

  createFloorTexture(theme: SectorTheme, repeatX = 4, repeatY = 3): THREE.CanvasTexture {
    return this.createPbrFloorMaps(theme, repeatX, repeatY).map;
  }

  createWoodPbrMaps(baseColor = '#be926a'): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
    const [canvas, ctx] = makeCanvas(128);
    const [hc, h] = makeCanvas(128);
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 128, 128);
    h.fillStyle = '#c8c8c8';
    h.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? 'rgba(65,35,15,0.14)' : 'rgba(255,235,210,0.09)';
      ctx.fillRect(0, y, 128, 3);
      h.fillStyle = y % 16 === 0 ? '#989898' : '#e0e0e0';
      h.fillRect(0, y, 128, 2);
    }
    ctx.strokeStyle = 'rgba(55,30,14,0.34)';
    ctx.lineWidth = 2;
    h.strokeStyle = '#303030';
    h.lineWidth = 3;
    for (let y = 0; y < 128; y += 32) {
      // Subtle plank-to-plank hue variation + iron nail heads
      ctx.fillStyle = y % 64 === 0 ? 'rgba(255,235,205,0.06)' : 'rgba(52,28,12,0.08)';
      ctx.fillRect(0, y, 128, 32);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(128, y); ctx.stroke();
      h.beginPath(); h.moveTo(0, y); h.lineTo(128, y); h.stroke();
      ctx.fillStyle = 'rgba(32,26,22,0.55)';
      ctx.fillRect(8, y + 6, 3, 3);
      ctx.fillRect(116, y + 6, 3, 3);
      ctx.fillRect(8, y + 23, 3, 3);
      ctx.fillRect(116, y + 23, 3, 3);
    }
    // Organic wood knot ellipse
    ctx.strokeStyle = 'rgba(65,34,15,0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(58, 48, 9, 4, 0.1, 0, Math.PI * 2); ctx.stroke();
    const normalCanvas = buildNormalFromHeight(hc, 2.5);
    return {
      map: this.track(finalizeTexture(canvas, 1, 1, THREE.SRGBColorSpace)),
      normalMap: this.track(finalizeTexture(normalCanvas, 1, 1, THREE.NoColorSpace)),
    };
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

  createBrushedMetalMaps(base = '#c2cdd8'): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
    const [canvas, ctx] = makeCanvas(128);
    const [hc, h] = makeCanvas(128);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 128, 128);
    h.fillStyle = '#a0a0a0';
    h.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 2) {
      const alpha = 0.03 + ((y * 19) % 7) * 0.015;
      ctx.fillStyle = y % 4 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(20,30,45,${alpha})`;
      ctx.fillRect(0, y, 128, 1);
      h.fillStyle = y % 4 === 0 ? '#cfcfcf' : '#7a7a7a';
      h.fillRect(0, y, 128, 1);
    }
    const normalCanvas = buildNormalFromHeight(hc, 1.4);
    return {
      map: this.track(finalizeTexture(canvas, 1, 1, THREE.SRGBColorSpace)),
      normalMap: this.track(finalizeTexture(normalCanvas, 1, 1, THREE.NoColorSpace)),
    };
  }

  createSoftShadowTexture(): THREE.CanvasTexture {
    const [canvas, ctx] = makeCanvas(128);
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0, 'rgba(12, 18, 28, 0.62)');
    grad.addColorStop(0.55, 'rgba(12, 18, 28, 0.25)');
    grad.addColorStop(1, 'rgba(12, 18, 28, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return this.track(finalizeTexture(canvas, 1, 1));
  }

  createWallPbrMaps(theme: SectorTheme): PbrMaterialMaps {
    const [aC, a] = makeCanvas(256);
    const [hC, h] = makeCanvas(256);
    const [rC, r] = makeCanvas(256);

    const hex = `#${theme.wallColor.toString(16).padStart(6, '0')}`;
    a.fillStyle = hex;
    a.fillRect(0, 0, 256, 256);
    h.fillStyle = '#929292';
    h.fillRect(0, 0, 256, 256);
    r.fillStyle = theme.index >= 4 ? '#727272' : '#d2d2d2';
    r.fillRect(0, 0, 256, 256);

    // Vertical poured-concrete height weathering (sun-bleached top -> damp dark grime splash at snow line!)
    const grad = a.createLinearGradient(0, 0, 0, 256);
    if (theme.index <= 1) {
      grad.addColorStop(0, 'rgba(255, 252, 248, 0.22)');
      grad.addColorStop(0.55, 'rgba(180, 194, 208, 0.0)');
      grad.addColorStop(1, 'rgba(42, 54, 68, 0.34)');
    } else {
      grad.addColorStop(0, 'rgba(220, 232, 245, 0.12)');
      grad.addColorStop(0.6, 'rgba(15, 23, 36, 0.05)');
      grad.addColorStop(1, 'rgba(6, 10, 18, 0.44)');
    }
    a.fillStyle = grad;
    a.fillRect(0, 0, 256, 256);

    // Subtle organic concrete aggregate mottling (replaces repetitive square grid!)
    for (let i = 0; i < 420; i++) {
      const px = (i * 97 + 13) % 256;
      const py = (i * 59 + 23) % 256;
      const rad = 2 + (i % 5);
      a.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(24,34,46,0.045)';
      a.fillRect(px, py, rad, rad);
      h.fillStyle = i % 2 === 0 ? '#a4a4a4' : '#808080';
      h.fillRect(px, py, 2, 2);
    }

    // Subtle single horizontal formwork lift seam + sparse rebar tie-holes (NOT a checkerboard!)
    a.fillStyle = 'rgba(22, 32, 46, 0.18)';
    a.fillRect(0, 126, 256, 3);
    a.fillStyle = 'rgba(255, 255, 255, 0.1)';
    a.fillRect(0, 129, 256, 2);
    h.fillStyle = '#484848';
    h.fillRect(0, 126, 256, 4);
    for (const bx of [36, 128, 220]) {
      for (const by of [62, 192]) {
        a.fillStyle = 'rgba(24, 34, 48, 0.28)';
        a.beginPath(); a.arc(bx, by, 2.5, 0, Math.PI * 2); a.fill();
        h.fillStyle = '#383838';
        h.beginPath(); h.arc(bx, by, 3, 0, Math.PI * 2); h.fill();
      }
    }

    // Subtle vertical frost / rain drip stains from top coping
    for (const sx of [22, 88, 152, 214]) {
      const drip = a.createLinearGradient(0, 0, 0, 74);
      drip.addColorStop(0, theme.index === 0 ? 'rgba(242,248,255,0.18)' : 'rgba(10,16,24,0.18)');
      drip.addColorStop(1, 'rgba(0,0,0,0)');
      a.fillStyle = drip;
      a.fillRect(sx, 0, 7, 74);
    }
    const nC = buildNormalFromHeight(hC, 1.5);
    return {
      map: this.track(finalizeTexture(aC, 1, 1, THREE.SRGBColorSpace)),
      normalMap: this.track(finalizeTexture(nC, 1, 1, THREE.NoColorSpace)),
      roughnessMap: this.track(finalizeTexture(rC, 1, 1, THREE.NoColorSpace)),
    };
  }

  /**
   * Storytelling courtyard overlay: snowcat tire tracks sweeping from blast gate,
   * shoveled footpaths connecting cabin/vent/gate, and subtle oil drips near barrels.
   */
  createCourtyardStoryTexture(sectorIndex: number): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(512);
    ctx.clearRect(0, 0, 512, 512);
    const trackCol = sectorIndex === 0 ? 'rgba(102, 128, 156, 0.24)' : 'rgba(18, 28, 40, 0.16)';
    // Dual snowcat tread ruts sweeping in from north blast gate
    ctx.strokeStyle = trackCol;
    ctx.lineWidth = 14;
    ctx.setLineDash([8, 6]);
    for (const offset of [-18, 18]) {
      ctx.beginPath();
      ctx.moveTo(256 + offset, 12);
      ctx.bezierCurveTo(256 + offset, 140, 198 + offset, 210, 168 + offset, 330);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // Shoveled footpath from cabin corner to center vent & gate
    ctx.strokeStyle = sectorIndex === 0 ? 'rgba(148, 174, 200, 0.18)' : 'rgba(30, 41, 59, 0.12)';
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(356, 330);
    ctx.quadraticCurveTo(295, 290, 256, 256);
    ctx.quadraticCurveTo(256, 170, 256, 36);
    ctx.stroke();
    // Subtle oil stain near barrel rack area
    const oil = ctx.createRadialGradient(132, 172, 4, 132, 172, 30);
    oil.addColorStop(0, 'rgba(20, 24, 30, 0.24)');
    oil.addColorStop(1, 'rgba(20, 24, 30, 0)');
    ctx.fillStyle = oil;
    ctx.fillRect(96, 136, 72, 72);
    // Deeper cool-slate wall-base AO & soft corner pockets where walls nestle into snow!
    const aoEdge = sectorIndex === 0 ? 'rgba(20, 34, 56, 0.36)' : 'rgba(12, 20, 34, 0.34)';
    const aoCorner = sectorIndex === 0 ? 'rgba(16, 30, 52, 0.42)' : 'rgba(10, 16, 28, 0.40)';
    const topAo = ctx.createLinearGradient(0, 0, 0, 48);
    topAo.addColorStop(0, aoEdge);
    topAo.addColorStop(1, 'rgba(18, 28, 42, 0)');
    ctx.fillStyle = topAo; ctx.fillRect(0, 0, 512, 48);
    const botAo = ctx.createLinearGradient(0, 512, 0, 464);
    botAo.addColorStop(0, aoEdge);
    botAo.addColorStop(1, 'rgba(18, 28, 42, 0)');
    ctx.fillStyle = botAo; ctx.fillRect(0, 464, 512, 48);
    const lAo = ctx.createLinearGradient(0, 0, 48, 0);
    lAo.addColorStop(0, aoEdge);
    lAo.addColorStop(1, 'rgba(18, 28, 42, 0)');
    ctx.fillStyle = lAo; ctx.fillRect(0, 0, 48, 512);
    const rAo = ctx.createLinearGradient(512, 0, 464, 0);
    rAo.addColorStop(0, aoEdge);
    rAo.addColorStop(1, 'rgba(18, 28, 42, 0)');
    ctx.fillStyle = rAo; ctx.fillRect(464, 0, 48, 512);
    for (const [cx, cy] of [[0, 0], [512, 0], [0, 512], [512, 512]]) {
      const cGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 118);
      cGrad.addColorStop(0, aoCorner);
      cGrad.addColorStop(0.55, sectorIndex === 0 ? 'rgba(20, 34, 56, 0.14)' : 'rgba(12, 20, 34, 0.14)');
      cGrad.addColorStop(1, 'rgba(18, 28, 42, 0)');
      ctx.fillStyle = cGrad;
      ctx.fillRect(Math.max(0, cx - 120), Math.max(0, cy - 120), 120, 120);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return this.track(tex);
  }

  /** Soft cool-slate ambient occlusion gradient strip for wall/snow & prop plinth bases. */
  createWallBaseAoTexture(): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(64);
    ctx.clearRect(0, 0, 64, 64);
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(20, 34, 56, 0.0)');
    g.addColorStop(0.28, 'rgba(20, 34, 56, 0.34)');
    g.addColorStop(0.5, 'rgba(14, 26, 46, 0.56)');
    g.addColorStop(0.72, 'rgba(20, 34, 56, 0.34)');
    g.addColorStop(1, 'rgba(20, 34, 56, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return this.track(tex);
  }

  createBlastDoorMaps(doorColorHex: number): PbrMaterialMaps {
    const [aC, a] = makeCanvas(128);
    const [hC, h] = makeCanvas(128);
    const [rC, r] = makeCanvas(128);
    a.fillStyle = `#${doorColorHex.toString(16).padStart(6, '0')}`;
    a.fillRect(0, 0, 128, 128);
    h.fillStyle = '#808080';
    h.fillRect(0, 0, 128, 128);
    r.fillStyle = '#5c5c5c';
    r.fillRect(0, 0, 128, 128);
    // Heavy steel horizontal blast-door ribs & rivets
    for (let y = 16; y < 128; y += 24) {
      a.fillStyle = 'rgba(0,0,0,0.18)';
      a.fillRect(0, y, 128, 6);
      h.fillStyle = '#d4d4d4';
      h.fillRect(0, y - 4, 128, 8);
      r.fillStyle = '#383838';
      r.fillRect(0, y - 4, 128, 8);
    }
    for (let x = 12; x < 128; x += 28) {
      for (const y of [10, 118]) {
        a.fillStyle = 'rgba(255,255,255,0.22)';
        a.beginPath(); a.arc(x, y, 3, 0, Math.PI * 2); a.fill();
        h.fillStyle = '#efefef';
        h.beginPath(); h.arc(x, y, 3.5, 0, Math.PI * 2); h.fill();
      }
    }
    const nC = buildNormalFromHeight(hC, 2.8);
    return {
      map: this.track(finalizeTexture(aC, 1, 1, THREE.SRGBColorSpace)),
      normalMap: this.track(finalizeTexture(nC, 1, 1, THREE.NoColorSpace)),
      roughnessMap: this.track(finalizeTexture(rC, 1, 1, THREE.NoColorSpace)),
    };
  }

  createBokehParticleTexture(): THREE.CanvasTexture {
    const [canvas, ctx] = makeCanvas(64);
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.68)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return this.track(tex);
  }

  createWarmGlowPoolTexture(): THREE.CanvasTexture {
    const [canvas, ctx] = makeCanvas(128);
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0.0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.28, 'rgba(255,255,255,0.44)');
    grad.addColorStop(0.62, 'rgba(255,255,255,0.12)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return this.track(tex);
  }
}
