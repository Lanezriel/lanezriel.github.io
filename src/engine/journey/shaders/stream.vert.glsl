// Prepended with engine/shaders/wave.glsl (uTime, waves, calm, path).
/** Drawing-buffer height in pixels, and 2 * tan(fov / 2). */
uniform float uPx;
uniform float uFovScale;
/** Flow phase (window fractions); particles move forward as it grows. */
uniform float uPhase;
/** Trail length (window fraction between the head and the last trail point). */
uniform float uTrail;
/** 1 = trail points drawn, 0 = heads only (reduced motion). */
uniform float uTrails;
/** z where the window starts (just behind the camera) and z of the reveal front. */
uniform float uNear;
uniform float uReveal;
/** Fades the whole stream in after Enter. */
uniform float uOn;
/** Last stop: amount (0..1), target x, start (window share ahead), tighten. */
uniform vec4 uConverge;
/** window, width, sway, lift */
uniform vec4 uShape;
/** thickness, disperse, disperseLift, headBoost */
uniform vec4 uShape2;
/** size, sizeRandom, maxPx, alpha */
uniform vec4 uLook;
uniform vec3 uColor;
uniform vec3 uAccent;

/** position = 3 per-particle randoms; aSeed = (4th random, trail index 0..1). */
attribute vec2 aSeed;

varying vec3 vCol;
varying float vAl;

void main() {
  vec4 s = vec4(position, aSeed.x);
  float k = aSeed.y;
  float W = uShape.x;

  // World-fixed particles wrapped inside a window that moves with the camera: z only depends on
  // uNear through a fract(), so particles stay put until they wrap to the far end.
  float head = s.x + uPhase;
  float past = head - k * uTrail;
  float m1 = uNear / W + head;
  float m2 = uNear / W + past;
  float z = uNear - W * fract(m2);
  // Trail points that straddle the wrap would draw a streak across the window.
  float wrapped = floor(m1) != floor(m2) ? 0.0 : 1.0;

  // Beyond the reveal front particles are dispersed (wider, higher), converging as it nears.
  float far = (1.0 - smoothstep(uReveal - 16.0, uReveal + 4.0, z)) * (1.0 - uConverge.x);
  float lat = ((s.y + s.z + s.w - 1.5) * uShape.y + sin(z * 0.4 + s.x * 20.0 + uTime * 0.3) * uShape.z) * (1.0 + far * uShape2.y);
  float al = abs(lat);
  // Last stop: the far part narrows and bends toward the horizon glow.
  float ahead = clamp((uNear - z) / W, 0.0, 1.0);
  float conv = uConverge.x * smoothstep(uConverge.z, 1.0, ahead);
  lat *= 1.0 - conv * uConverge.w;
  float cx = mix(pathX(z), uConverge.y, conv);
  float y = calmWave(vec2(cx + lat, z), pathCore(lat)) + uLevel + uShape.w + (s.w - 0.5) * uShape2.x + far * far * uShape2.z;
  vec3 p = vec3(cx + lat, y, z);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = -mv.z;

  float hx = (z - uReveal - 2.0) / 2.5;
  float front = exp(-hx * hx);
  float vis = smoothstep(uReveal - 14.0, uReveal + 2.0, z);

  gl_PointSize = clamp((uLook.x + s.w * uLook.y) * (1.0 - k * 0.4) * uPx / (uFovScale * d), 1.0, uLook.z);
  vCol = mix(mix(uColor, uAccent, smoothstep(0.85, 1.0, s.w)), uAccent, conv * 0.6) + front * 0.5;
  vAl = uLook.w * vis * (1.0 - k * 0.8) * (1.0 + front * uShape2.w) * wrapped * smoothstep(1.5, 5.0, d) * uOn
    * (1.0 - 0.6 * smoothstep(1.2, 3.4, al)) * (k > 0.0 ? uTrails : 1.0)
    * (1.0 - uConverge.x * smoothstep(0.85, 1.0, ahead));
}
