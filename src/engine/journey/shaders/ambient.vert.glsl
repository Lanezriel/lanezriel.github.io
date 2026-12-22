uniform float uTime;
uniform float uCalm;
uniform float uPx;
uniform float uFovScale;
/** alpha, size, sizeRandom, maxPx */
uniform vec4 uLook;
uniform vec3 uColor;
uniform vec3 uWarm;

attribute float aRnd;

varying vec3 vCol;
varying float vAl;

void main() {
  vec3 p = position;
  p.y += sin(uTime * 0.2 + aRnd * 30.0) * 0.35;
  p.x += cos(uTime * 0.15 + aRnd * 20.0) * 0.4;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = -mv.z;
  gl_PointSize = clamp((uLook.y + aRnd * uLook.z) * uPx / (uFovScale * d), 1.0, uLook.w);
  vCol = mix(uColor, uWarm, step(0.8, fract(aRnd * 13.0)));
  vAl = uLook.x * uCalm * (0.5 + 0.5 * sin(uTime * 0.8 + aRnd * 50.0)) * smoothstep(1.0, 6.0, d);
}
