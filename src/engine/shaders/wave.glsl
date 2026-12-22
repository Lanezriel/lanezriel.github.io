// Shared by the ocean and the path stream so the ribbon rides exactly the same waves.
uniform float uTime;
uniform float uLevel;
uniform vec3 uWaveA;
uniform vec4 uWaveB;
uniform vec3 uWaveC;
/** 0 on the landing, eases to 1 after Enter. */
uniform float uCalm;
/** Path centerline: x = amp * sin(z * freq). */
uniform vec2 uPath;
/** waveCut, pathFlatten, flatFrom, flatTo (see JOURNEY_CONFIG.calm). */
uniform vec4 uCalmWave;

float wave(vec2 p) {
  return sin(p.x * uWaveA.x + uTime * uWaveA.y) * uWaveA.z
    + sin(p.y * uWaveB.x + uTime * uWaveB.y + p.x * uWaveB.z) * uWaveB.w
    + sin((p.x + p.y) * uWaveC.x + uTime * uWaveC.y) * uWaveC.z;
}

float pathX(float z) {
  return uPath.x * sin(z * uPath.y);
}

/** 1 on the path center, 0 beyond flatTo (dx = lateral distance from the center). */
float pathCore(float dx) {
  return 1.0 - smoothstep(uCalmWave.z, uCalmWave.w, abs(dx));
}

/** Calmed wave height; `under` = flattening under the path (0..1). */
float calmWave(vec2 p, float under) {
  return wave(p) * (1.0 - uCalmWave.y * under) * (1.0 - uCalmWave.x * uCalm);
}
