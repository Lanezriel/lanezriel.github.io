uniform float uFalloff;
uniform vec3 uEdge;
uniform vec3 uCore;
/** 1 on the landing, dimmer during the journey. */
uniform float uIntensity;

varying vec2 vUv;

void main() {
  float d = length(vUv - 0.5) * 2.0;
  float g = exp(-d * d * uFalloff);
  vec3 c = mix(uEdge, uCore, g * g);
  gl_FragColor = vec4(c * g, g) * uIntensity;
}
