import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * Configures Three.js OrbitControls for smooth mouse, stylus, and multi-touch smartboard usage.
 */
export function configureSmartboardControls(controls: OrbitControls) {
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.rotateSpeed = 0.85;
  controls.zoomSpeed = 0.95;
  controls.touches = {
    ONE: THREE.TOUCH.ROTATE,
    TWO: THREE.TOUCH.DOLLY_PAN,
  };
  if (controls.domElement) {
    controls.domElement.style.touchAction = 'none';
  }
}

/**
 * Caps initial pixel ratio for 4K smartboards and steps resolution down if FPS drops below 26.
 */
export function createAdaptiveQuality(renderer: THREE.WebGLRenderer, initialCap = 1.5) {
  let currentRatio = Math.min(window.devicePixelRatio || 1, initialCap);
  renderer.setPixelRatio(currentRatio);

  let lastTime = performance.now();
  let frameCount = 0;
  let accumMs = 0;

  return (now: number) => {
    const dt = now - lastTime;
    lastTime = now;
    if (dt <= 0 || dt > 500) return;

    frameCount += 1;
    accumMs += dt;

    if (frameCount >= 45) {
      const avgFps = (frameCount * 1000) / accumMs;
      if (avgFps < 26 && currentRatio > 0.85) {
        currentRatio = currentRatio > 1.05 ? 1.0 : 0.85;
        renderer.setPixelRatio(currentRatio);
      }
      frameCount = 0;
      accumMs = 0;
    }
  };
}
