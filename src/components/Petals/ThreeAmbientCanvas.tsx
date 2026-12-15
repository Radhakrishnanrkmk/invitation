import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { AnimationIntensity } from '../../types/wedding.ts';

interface ThreeAmbientCanvasProps {
  enabled: boolean;
  intensity: AnimationIntensity;
  accentColor: string;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * Lightweight Three.js WebGL ambient layer rendering gently drifting 3D rose-gold
 * flower petals and champagne shimmer particles across the invitation background.
 * Follows software-WebGL detection & afterDraw pacing so it stays buttery on every device.
 */
export function ThreeAmbientCanvas({
  enabled,
  intensity,
  accentColor,
}: ThreeAmbientCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      60,
    );
    camera.position.set(0, 0, 12);

    const keyLight = new THREE.DirectionalLight(0xfff6e9, 1.5);
    keyLight.position.set(4, 7, 8);
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xf6e6f5, 0xd8b49c, 0.9);
    scene.add(hemiLight);

    // Custom teardrop floral petal geometry
    const petalShape = new THREE.Shape();
    petalShape.moveTo(0, -0.18);
    petalShape.bezierCurveTo(0.16, -0.1, 0.18, 0.12, 0, 0.22);
    petalShape.bezierCurveTo(-0.18, 0.12, -0.16, -0.1, 0, -0.18);

    const petalGeo = new THREE.ShapeGeometry(petalShape, 8);
    const petalMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.48,
      metalness: 0.12,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.56,
    });

    const count = intensity === 'cinematic' ? 42 : intensity === 'balanced' ? 26 : 14;
    const mesh = new THREE.InstancedMesh(petalGeo, petalMat, count);
    mesh.frustumCulled = false;

    const palette = [
      new THREE.Color('#E8CBE2'),
      new THREE.Color('#F3DCD5'),
      new THREE.Color('#E8D3B3'),
      new THREE.Color(accentColor || '#C996A8').lerp(new THREE.Color('#FFFFFF'), 0.55),
    ];

    const seeds = Array.from({ length: count }, (_, i) => {
      _color.copy(palette[i % palette.length]);
      mesh.setColorAt(i, _color);
      return {
        x: (Math.random() - 0.5) * 16,
        y: (Math.random() - 0.5) * 14,
        z: (Math.random() - 0.5) * 5 - 1,
        speedY: 0.22 + Math.random() * 0.28,
        swayAmp: 0.4 + Math.random() * 0.7,
        swayFreq: 0.4 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2,
        rotSpeedX: (Math.random() - 0.5) * 1.1,
        rotSpeedY: (Math.random() - 0.5) * 1.4,
        scale: 0.55 + Math.random() * 0.75,
      };
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext | null;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 85);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 8);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      const t = clock.getElapsedTime();

      for (let i = 0; i < count; i++) {
        const s = seeds[i];
        s.y -= s.speedY * dt;
        if (s.y < -7.5) {
          s.y = 7.5;
          s.x = (Math.random() - 0.5) * 16;
        }
        const currX = s.x + Math.sin(t * s.swayFreq + s.phase) * s.swayAmp;
        _dummy.position.set(currX, s.y, s.z);
        _dummy.rotation.set(
          t * s.rotSpeedX + s.phase,
          t * s.rotSpeedY + s.phase,
          Math.sin(t * 0.5 + s.phase) * 0.6,
        );
        _dummy.scale.setScalar(s.scale);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const handleResize = () => {
      if (disposed) return;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener('resize', handleResize);
    tick();

    return () => {
      disposed = true;
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      petalGeo.dispose();
      petalMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [enabled, intensity, accentColor]);

  if (!enabled) return null;

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
    />
  );
}
