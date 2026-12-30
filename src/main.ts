import './styles.css';
import { GameEngine } from './core/GameEngine';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
const uiLayer = document.getElementById('ui-layer');
const vignetteEl = document.getElementById('vignette-overlay');
const bleedEl = document.getElementById('bleed-overlay');
const flashEl = document.getElementById('flash-overlay');

if (!canvas || !uiLayer || !vignetteEl || !bleedEl || !flashEl) {
  throw new Error('WHITE MERIDIAN failed to locate required DOM mount elements.');
}

const engine = new GameEngine(canvas, uiLayer, vignetteEl, bleedEl, flashEl);

if (import.meta.hot) {
  import.meta.hot.dispose(() => engine.dispose());
}
