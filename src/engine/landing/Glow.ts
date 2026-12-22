import { AdditiveBlending, Mesh, PlaneGeometry, ShaderMaterial, type Camera } from 'three';
import type { JourneyConfig } from '../journey/config';
import type { LandingConfig } from './config';
import fragmentShader from './shaders/glow.frag.glsl?raw';
import vertexShader from './shaders/glow.vert.glsl?raw';

/** Camera-facing horizon light. */
export function createGlow(config: LandingConfig, journey: JourneyConfig) {
  const g = config.glow;
  const uniforms = {
    uFalloff: { value: g.falloff },
    uEdge: { value: g.edge },
    uCore: { value: g.core },
    uIntensity: { value: 1 },
  };
  const mesh = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: AdditiveBlending }),
  );
  mesh.renderOrder = -1;

  return {
    mesh,
    uniforms,
    /** Landing: fixed on the horizon. */
    update(camera: Camera): void {
      mesh.position.copy(g.position);
      mesh.quaternion.copy(camera.quaternion);
      mesh.scale.set(g.scale.x, g.scale.y, 1);
      uniforms.uFalloff.value = g.falloff;
    },
    /** Journey: kept at a fixed distance ahead of the camera (at depth `cameraZ`), smaller. */
    follow(camera: Camera, cameraZ: number): void {
      const j = journey.glow;
      mesh.position.set(g.position.x, g.position.y, cameraZ - j.distance);
      mesh.quaternion.copy(camera.quaternion);
      mesh.scale.set(g.scale.x * j.scale, g.scale.y * j.scale, 1);
      uniforms.uFalloff.value = g.falloff;
    },
    dispose(): void {
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}
