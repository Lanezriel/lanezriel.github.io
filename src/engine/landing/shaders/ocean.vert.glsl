// Prepended with engine/shaders/wave.glsl (uTime, waves, calm, path).
uniform vec2 uPointer;
/** Drawing-buffer height in pixels. */
uniform float uPx;
/** 2 * tan(fov / 2) of the landing camera. */
uniform float uFovScale;
uniform vec4 uRipple;
uniform float uSparkleThreshold;
uniform vec3 uSparkle;
uniform vec4 uPointSize;
uniform vec3 uAlpha;
uniform vec3 uNear;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform vec3 uCrest;
uniform vec4 uColorRange;
/** rippleFlatten, dim, pathDim, tintAmount (journey calm; no effect while uCalm = 0). */
uniform vec4 uCalmLook;
uniform vec3 uCalmTint;
/** Intro reveal: progress (0..1, 1 = formed), stagger, order, ease power. */
uniform vec4 uReveal;
/** Scatter cloud: near distance, far distance, screen half-extent, distance bias. */
uniform vec4 uScatter;
/** swirl, drift, flight tint, global alpha. */
uniform vec4 uFlight;

attribute float aRnd;

varying vec3 vCol;
varying float vAl;

vec4 hash4(vec2 p, float r) {
  vec4 q = vec4(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9)), dot(p, vec2(113.5, 271.9))) + r * 97.3;
  return fract(sin(q) * 43758.5453);
}

float easeInOut(float t, float k) {
  return t < 0.5 ? 0.5 * pow(2.0 * t, k) : 1.0 - 0.5 * pow(2.0 - 2.0 * t, k);
}

void main() {
  vec3 p = position;
  float d = length(p.xz - uPointer);
  float rip = sin(d * uRipple.x - uTime * uRipple.y) * exp(-d * uRipple.z) * uRipple.w;
  float under = uCalm * pathCore(p.x - pathX(p.z));
  float h = calmWave(p.xz, under);
  p.y = h + rip * (1.0 - uCalmLook.x * under) * (1.0 - uCalm) + uLevel;

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float depth = clamp(-p.z / uColorRange.x, 0.0, 1.0);

  // Intro reveal: fly in (view space) from a point of the scattered cloud; a no-op once formed.
  float flight = 0.0;
  if (uReveal.x < 1.0) {
    vec4 hr = hash4(position.xz, aRnd);
    float key = mix(hr.x, 1.0 - depth, uReveal.z);
    float t = clamp((uReveal.x - key * uReveal.y) / (1.0 - uReveal.y), 0.0, 1.0);
    flight = 1.0 - easeInOut(t, uReveal.w);
    float sd = mix(uScatter.x, uScatter.y, pow(hr.y, uScatter.w));
    vec2 ndc = (hr.zw * 2.0 - 1.0) * uScatter.z;
    vec3 s = vec3(ndc.x * sd / projectionMatrix[0][0], ndc.y * sd / projectionMatrix[1][1], -sd);
    s.xy += sin(uTime * vec2(0.7, 0.9) + hr.yx * 6.2832) * uFlight.y;
    // Pre-rotated against the swirl so the cloud fills the view at the start.
    float a0 = -uFlight.x;
    s.xy = mat2(cos(a0), sin(a0), -sin(a0), cos(a0)) * s.xy;
    mv.xyz = mix(mv.xyz, s, flight);
    float a = uFlight.x * flight * flight;
    mv.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * mv.xy;
  }
  gl_Position = projectionMatrix * mv;

  float dist = -mv.z;
  bool sparkle = aRnd > uSparkleThreshold;
  float size = sparkle ? uSparkle.x : uPointSize.x + aRnd * uPointSize.y;
  gl_PointSize = clamp(size * uPx / (uFovScale * dist), uPointSize.z, sparkle ? uSparkle.y : uPointSize.w);

  vec3 c = mix(uNear, uMid, smoothstep(0.0, uColorRange.y, depth));
  c = mix(c, uHorizon, smoothstep(uColorRange.y, 1.0, depth));
  c += uCrest * smoothstep(uColorRange.z, uColorRange.w, h + rip);
  c = mix(c, uHorizon, flight * uFlight.z);
  vCol = mix(c, uCalmTint, uCalm * uCalmLook.w);
  vAl = (sparkle ? uSparkle.z : uAlpha.x) * (1.0 + (1.0 - depth) * uAlpha.y) * (1.0 + smoothstep(0.0, 2.0, rip) * uAlpha.z)
    * (1.0 - uCalmLook.z * under) * (1.0 - uCalmLook.y * uCalm) * uFlight.w;
}
