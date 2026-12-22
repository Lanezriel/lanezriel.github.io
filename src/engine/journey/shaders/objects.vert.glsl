// Prepended with `#define OBJECTS n` and engine/shaders/wave.glsl (uTime, pathX).
#define PI 3.1415927

uniform float uPx;
uniform float uFovScale;
uniform float uOn;
/** 0 = reduced motion: no swirl, no trails, particles fade in place. */
uniform float uMotion;
/** act, velocity, hover, mini (shrunk into the token) per object. */
uniform vec4 uState[OBJECTS];
/** World center and scale per object. */
uniform vec4 uCenter[OBJECTS];
/** Color and spin multiplier per object (negative = sway amplitude). */
uniform vec4 uColor[OBJECTS];
/**
 * Kids of a cluster group: weight of starting from their mini shape in it (vs the stream), group index,
 * mini scale. w = 1 on a cluster group (its points spin around their mini shape's center).
 */
uniform vec4 uFrom[OBJECTS];
/** Token position (world) and share of particles it keeps. */
uniform vec4 uToken;
/** size, sizeRandom, maxPx, alpha */
uniform vec4 uLook;
/** hover: scale, size, bright, alpha */
uniform vec4 uHover;
/** trailLag, trailGain, swirl, spin */
uniform vec4 uMotionLook;
/** start: spread, along, lift */
uniform vec3 uStart;
/** token: scale, size, alpha */
uniform vec3 uTokenLook;

/** position = local target point of the shape. */
attribute vec4 aSeed;
/** Object index, trail index 0..1. */
attribute vec2 aMeta;
/** Center of the point's mini shape in a cluster (group-local), and the object whose color it takes. */
attribute vec4 aFrom;

varying vec3 vCol;
varying float vAl;

/** Spin angle; a negative spin sways around facing the camera (amplitude = -spin radians). */
float angleOf(float spin, float index) {
  return spin < 0.0 ? sin(uTime * 0.5 + index) * -spin : uTime * uMotionLook.w * spin + index;
}

vec3 turnY(vec3 v, float a) {
  float cs = cos(a);
  float sn = sin(a);
  return vec3(v.x * cs + v.z * sn, v.y, -v.x * sn + v.z * cs);
}

void main() {
  int i = int(aMeta.x + 0.5);
  float k = aMeta.y;
  vec4 st = uState[i];
  vec4 C = uCenter[i];
  vec4 col = uColor[i];
  float act = st.x;
  float vel = st.y;
  float hov = st.z;
  float mini = st.w;

  // Trail points sit at an earlier assembly progress.
  float a = clamp(act - vel * k * uMotionLook.x, 0.0, 1.0);
  float e = a * a * (3.0 - 2.0 * a);

  vec4 fr = uFrom[i];
  vec3 T = (turnY(position, angleOf(col.w, aMeta.x)) + aFrom.xyz * fr.w) * C.w;

  // Particles detach from the stream at the object's depth and curve into the shape.
  vec3 start = vec3(pathX(C.z), -1.0, C.z)
    + vec3((aSeed.y + aSeed.z - 1.0) * uStart.x, 0.1 + aSeed.w * uStart.z, (aSeed.x - 0.5) * uStart.y);
  // A cluster group's kids unfold out of their mini shape in it instead.
  int g = int(fr.y + 0.5);
  vec4 G = uCenter[g];
  start = mix(start, G.xyz + (turnY(position * fr.z, angleOf(uColor[g].w, fr.y)) + aFrom.xyz) * G.w, fr.x);
  vec3 fin = mix(C.xyz, uToken.xyz, mini)
    + T * mix(1.0, uTokenLook.x, mini) * (1.0 + hov * uHover.x) * (1.0 + 0.05 * sin(uTime + aMeta.x + aSeed.w * 9.0));
  vec3 p = mix(start, fin, mix(1.0, e, uMotion));
  p += vec3(sin(aSeed.w * 40.0 + e * 6.0), cos(aSeed.z * 30.0 + e * 5.0), 0.0) * sin(e * PI) * uMotionLook.z * uMotion * (1.0 - 0.6 * fr.x);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = -mv.z;

  gl_PointSize = clamp((uLook.x + aSeed.w * uLook.y) * (1.0 + hov * uHover.y) * mix(1.0, uTokenLook.y, mini) * uPx / (uFovScale * d), 1.0, uLook.z);
  float trail = k < 0.01 ? 1.0 : clamp(abs(vel) * uMotionLook.y, 0.0, 1.0) * (1.0 - k * 0.8) * uMotion;
  vCol = uColor[int(aFrom.w + 0.5)].rgb * (1.0 + (1.0 - e) * 0.4 + hov * uHover.z);
  vAl = uLook.w * (1.0 + hov * uHover.w) * trail * smoothstep(0.0, 0.08, act) * smoothstep(1.2, 4.0, d) * uOn
    * mix(1.0, step(aSeed.w, uToken.w) * uTokenLook.z, mini);
}
