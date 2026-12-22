import { Vector2, Vector3, type PerspectiveCamera } from 'three';
import { clamp, damp } from '../lib/math';
import type { JourneyConfig } from './journey/config';
import { cameraPose, TOTAL_STOPS } from './path';

/** Travels along the path toward the target stop (1 = first stop; the landing has its own camera). */
export class CameraRig {
  /** Eased progress in stop units. */
  p = 1;
  /** |dp/dt| in stops per second. */
  speed = 0;
  readonly look = new Vector3();

  private target = 1;
  private readonly pos = new Vector3();
  private readonly pointer = new Vector2();
  private readonly smooth = new Vector2();

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly config: JourneyConfig,
    /** 0 = reduced motion: cuts between stops, no parallax. */
    private readonly motion: number,
  ) {}

  /** Stop the camera travels to. */
  get stop(): number {
    return this.target;
  }

  setProgress(progress: number): void {
    this.target = clamp(progress, 1, TOTAL_STOPS - 1);
  }

  /** Snap to the target (deep links, cut from the landing). */
  jump(): void {
    this.p = this.target;
  }

  /** Pointer in NDC; the camera sways slightly with it. */
  setPointer(x: number, y: number): void {
    this.pointer.set(x * this.motion, y * this.motion);
  }

  update(dt: number): void {
    const c = this.config;
    const prev = this.p;
    // Same feel as the prototype's p += (target - p) * min(1, dt * rate).
    this.p = this.motion > 0 ? this.p + (this.target - this.p) * Math.min(1, dt * c.stops.travelRate) : this.target;
    if (Math.abs(this.target - this.p) < 1e-4) this.p = this.target;
    this.speed = dt > 0 ? Math.abs(this.p - prev) / dt : 0;
    cameraPose(this.p, this.pos, this.look);

    this.smooth.x = damp(this.smooth.x, this.pointer.x, c.camera.pointerEase, dt);
    this.smooth.y = damp(this.smooth.y, this.pointer.y, c.camera.pointerEase, dt);
    this.camera.position.set(this.pos.x + this.smooth.x * c.camera.parallaxX, this.pos.y + this.smooth.y * c.camera.parallaxY, this.pos.z);
    this.camera.lookAt(this.look);
  }
}
