import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { HandState } from '../types/lab';

/**
 * Generates an IBL studio environment map using RoomEnvironment and returns a dispose callback.
 */
export function applyStudioEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  intensity = 0.28
): () => void {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envRT = pmrem.fromScene(room, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = intensity;
  room.dispose();
  pmrem.dispose();
  return () => {
    scene.environment = null;
    envRT.dispose();
  };
}

/**
 * Configures Three.js OrbitControls for smooth mouse, stylus, and multi-touch smartboard usage.
 */
export function configureSmartboardControls(controls: OrbitControls) {
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.panSpeed = 0.85;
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

export function setControlsPanMode(controls: OrbitControls, panMode: boolean) {
  controls.mouseButtons = {
    LEFT: panMode ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
    MIDDLE: THREE.MOUSE.DOLLY,
    RIGHT: THREE.MOUSE.PAN,
  };
  controls.touches = {
    ONE: panMode ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE,
    TWO: THREE.TOUCH.DOLLY_PAN,
  };
}

const _zoomOffset = new THREE.Vector3();
const _panRight = new THREE.Vector3();
const _panUp = new THREE.Vector3();

/**
 * Pans both camera and OrbitControls target together along the camera's screen plane,
 * so subsequent mouse/touch rotation always orbits smoothly around the new view center.
 */
export function panCamera(
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  dxWorld: number,
  dyWorld: number
) {
  camera.updateMatrix();
  _panRight.setFromMatrixColumn(camera.matrix, 0).multiplyScalar(-dxWorld);
  _panUp.setFromMatrixColumn(camera.matrix, 1).multiplyScalar(dyWorld);
  camera.position.add(_panRight).add(_panUp);
  controls.target.add(_panRight).add(_panUp);
  controls.target.x = THREE.MathUtils.clamp(controls.target.x, -2.8, 2.8);
  controls.target.y = THREE.MathUtils.clamp(controls.target.y, -2.8, 2.8);
  controls.target.z = THREE.MathUtils.clamp(controls.target.z, -2.8, 2.8);
}

/**
 * Zooms camera radially along the vector from `controls.target` instead of mutating `position.z`,
 * preserving orbit angle when the user has rotated the view.
 */
export function zoomCameraRadial(
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  delta: number,
  minDist: number,
  maxDist: number
) {
  // When zooming in after horizontal pan, gently recenter X/Z so the model doesn't fly off-screen
  if (delta < 0) {
    const pull = Math.min(0.18, Math.abs(delta) * 0.12);
    const dx = -controls.target.x * pull;
    const dz = -controls.target.z * pull;
    controls.target.x += dx;
    controls.target.z += dz;
    camera.position.x += dx;
    camera.position.z += dz;
  }
  _zoomOffset.copy(camera.position).sub(controls.target);
  const dist = _zoomOffset.length();
  if (dist < 1e-4) return;
  const nextDist = THREE.MathUtils.clamp(dist + delta, minDist, maxDist);
  _zoomOffset.multiplyScalar(nextDist / dist);
  camera.position.copy(controls.target).add(_zoomOffset);
  camera.lookAt(controls.target);
}

/**
 * Recursively disposes all geometries, materials, and textures in a Three.js scene/group.
 */
export function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (mat) {
      const mats = Array.isArray(mat) ? mat : [mat];
      for (const m of mats) {
        for (const val of Object.values(m)) {
          if (val && typeof val === 'object' && 'isTexture' in val && typeof val.dispose === 'function') {
            val.dispose();
          }
        }
        m.dispose();
      }
    }
  });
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

interface HandControllerOptions {
  minDist: number;
  maxDist: number;
  minRotX?: number;
  maxRotX?: number;
  rotSpeedY?: number;
  rotSpeedX?: number;
  zoomSpeed?: number;
  idleSpinY?: number;
}

/**
 * Unified Apple-Vision-Pro-style gesture orbit + zoom controller with smooth release inertia.
 */
export function createHandOrbitZoomController({
  minDist,
  maxDist,
  minRotX = -1.2,
  maxRotX = 1.2,
  rotSpeedY = 4.4,
  rotSpeedX = 3.2,
  zoomSpeed = 9.0,
  idleSpinY = 0,
}: HandControllerOptions) {
  let prevX = 0.5;
  let prevY = 0.5;
  let prevTwoDist = 0.35;
  let wasPinching = false;
  let wasTwoPinching = false;
  let velY = 0;
  let velX = 0;

  return (
    h: HandState,
    target: THREE.Object3D,
    camera: THREE.PerspectiveCamera,
    controls: OrbitControls
  ) => {
    if (h.detected) {
      if (h.handCount === 2 && h.twoHandBothPinched) {
        if (!wasTwoPinching) {
          prevX = h.x;
          prevY = h.y;
          prevTwoDist = h.twoHandDistance;
          wasTwoPinching = true;
        }
        const dx = Math.abs(h.x - prevX) > 0.0025 ? h.x - prevX : 0;
        const dy = Math.abs(h.y - prevY) > 0.0025 ? h.y - prevY : 0;
        const dDist =
          Math.abs(h.twoHandDistance - prevTwoDist) > 0.0025
            ? h.twoHandDistance - prevTwoDist
            : 0;
        prevX = h.x;
        prevY = h.y;
        prevTwoDist = h.twoHandDistance;

        velY = dx * rotSpeedY;
        velX = dy * rotSpeedX;
        target.rotation.y += velY;
        target.rotation.x = THREE.MathUtils.clamp(target.rotation.x + velX, minRotX, maxRotX);
        if (dDist !== 0) {
          zoomCameraRadial(camera, controls, -dDist * zoomSpeed, minDist, maxDist);
        }
        wasPinching = false;
        return;
      }

      wasTwoPinching = false;
      if (h.gesture === 'PINCH' || h.gesture === 'ZOOM' || h.gesture === 'FIST') {
        if (!wasPinching) {
          prevX = h.x;
          prevY = h.y;
          wasPinching = true;
        }
        const dx = Math.abs(h.x - prevX) > 0.0025 ? h.x - prevX : 0;
        const dy = Math.abs(h.y - prevY) > 0.0025 ? h.y - prevY : 0;
        prevX = h.x;
        prevY = h.y;

        if (h.gesture === 'ZOOM') {
          zoomCameraRadial(camera, controls, dy * zoomSpeed, minDist, maxDist);
        } else if (h.gesture === 'FIST') {
          panCamera(camera, controls, dx * 4.5, dy * 4.5);
        } else {
          velY = dx * rotSpeedY;
          velX = dy * rotSpeedX;
          target.rotation.y += velY;
          target.rotation.x = THREE.MathUtils.clamp(target.rotation.x + velX, minRotX, maxRotX);
        }
        return;
      }
      wasPinching = false;
    } else {
      wasPinching = false;
      wasTwoPinching = false;
    }

    // Apply Vision Pro momentum / damping after release
    if (Math.abs(velY) > 0.0004 || Math.abs(velX) > 0.0004) {
      target.rotation.y += velY;
      target.rotation.x = THREE.MathUtils.clamp(target.rotation.x + velX, minRotX, maxRotX);
      velY *= 0.89;
      velX *= 0.89;
    } else if (!h.detected && idleSpinY !== 0) {
      target.rotation.y += idleSpinY;
    }
  };
}
