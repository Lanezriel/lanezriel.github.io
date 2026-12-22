import { Vector3 } from 'three';
import { STOP_IDS } from '../lib/stops';
import { JOURNEY_CONFIG, pathX, stopZ } from './journey/config';

/** Road stops (the landing, stop 0, has its own camera). */
export const STOP_COUNT = STOP_IDS.length - 1;
/** Landing (stop 0) plus one stop per road station. */
export const TOTAL_STOPS = STOP_COUNT + 1;

/** Camera pose for progress p in stop units (1 = first road stop): above the path, looking ahead. */
export function cameraPose(p: number, pos: Vector3, look: Vector3): void {
  const c = JOURNEY_CONFIG.camera;
  const z = stopZ(Math.max(1, p));
  pos.set(pathX(z), c.height, z);
  const lz = z - c.lookAhead;
  look.set(pathX(lz), c.lookY, lz);
}
