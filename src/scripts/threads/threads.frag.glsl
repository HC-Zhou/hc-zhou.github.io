// Adapted from Kubai087/pro-threads shader.js (MIT, see public/licenses/pro-threads.txt).
// Each instance carries one sheet. Coordinates are in units of cap height.
varying vec2 point;
varying vec4 bounds;
varying vec4 turns;
varying vec4 shape;
uniform float time;
uniform bool light;
uniform vec3 touch;
uniform float sweep;

float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float vn(float x) {
  float i = floor(x);
  float f = fract(x);
  return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f));
}
float vn2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
             mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
}

// Invert the turn at each end to recover the strand running through a pixel.
// The slant translates both edges equally for the diagonal of Z.
float bendAt(float t) {
  float s = 1.0 - clamp(t, 0.0, 1.0);
  return 1.0 - sqrt(max(0.0, 1.0 - pow(s, 2.6)));
}
vec2 thread(vec2 p) {
  float top = bendAt((p.y - bounds.z) / shape.x);
  float bottom = bendAt((bounds.w - p.y) / shape.y);
  float shift = shape.w * (p.y - bounds.z) / (bounds.w - bounds.z);
  vec2 edges = bounds.xy + turns.xy * top + turns.zw * bottom + shift;
  float scale = (edges.y - edges.x) / (bounds.y - bounds.x);
  return vec2(bounds.x + (p.x - edges.x) / scale, scale);
}

float strand(float at) {
  float id = floor(at);
  float h0 = hash(id * 1.37 + 3.1);
  float h1 = hash((id + 1.0) * 1.37 + 3.1);
  return mix(h0 * h0, h1 * h1, smoothstep(0.62, 1.0, fract(at)));
}

// Silver on dark paper, ink on light paper, with warm glints on both.
vec3 ramp(float v) {
  if (v > 0.7) v = 0.7 + 0.3 * (1.0 - exp(-(v - 0.7) / 0.3));
  vec3 low = light ? vec3(.04,.06,.14) : vec3(.08,.12,.21);
  vec3 mid = light ? vec3(.21,.26,.40) : vec3(.56,.66,.81);
  vec3 high = light ? vec3(.68,.64,.62) : vec3(1.,.995,.95);
  return mix(mix(low, mid, clamp(2. * v, 0., 1.)), high, max(2. * v - 1., 0.));
}

vec3 shade(float psi, float dpsi, float steep, float edge, float down, float up, float pulse) {
  // Integrate over the pixel footprint. Dense or bent fibres merge into a sheen.
  float k = 72.;
  float u = psi * k;
  float du = max(dpsi * k, 1e-4);
  float fineU = u * 1.15;
  float fdu = du * 1.15;
  float fibres = 0.0;
  float threadReach = 0.0;
  for (int i = 0; i < 4; i++) {
    float at = fineU + fdu * (float(i) - 1.5) / 4.0;
    fibres += strand(at);
    threadReach += pow(hash(floor(at) * 0.71 + 8.3), 4.0);
  }
  float overlap = 1.0 - inversesqrt(1.0 + steep * steep);
  float blend = max(smoothstep(1.5, 5.0, fdu), 0.55 * smoothstep(0.5, 1.0, overlap));
  fibres = mix(fibres * 0.25, 1.0 / 3.0, blend);
  threadReach = mix(threadReach * 0.25, 0.2, blend);
  float fine = mix(vn(u * 0.33 + 13.0), 0.5, smoothstep(2.0, 8.0, du) * 0.7 + 0.3 * blend);
  float s = 0.26 + 0.3 * fibres + 0.16 * fine + 0.2 * vn(u * 0.12 + 7.0) + 0.2 * vn(u * 0.05 + 29.0);
  s = 0.64 + (s - 0.64) * 1.35;

  // The left and right sheets catch different amounts of light.
  float side = shape.z;
  float own = vn(u * 0.9 + 17.0);
  float breathe = 1.0 + .76 * (vn2(vec2(u * 0.04, time * 0.22)) - 0.5);
  float swell = 1.0 + .22 * sin(psi * 4.0 - time * 0.7);
  float reach = mix(.285, .144, side) * mix(.8, 1.2, own) * (1. + .69 * threadReach) * breathe * swell;
  float floorLight = mix(.32, .56, side);
  float fall = exp(-pow(down / reach, mix(1.3, 1.17, side)));
  float reachEnd = .152 * mix(.8, 1.2, vn(u * .7 + 41.)) * (2. - breathe);
  float rise = side * .35 * exp(-pow(up / reachEnd, 1.3));
  float cap = exp(-down / .045);
  float intensity = (floorLight + (1.0 - floorLight) * fall + rise) * (1.0 + .3 * cap + .15 * overlap);

  float dir = vn(u * .07 + 21.) > .5 ? 1. : -1.;
  float pace = mix(.25, 1., vn(u * .11 + 5.));
  float bands = vn2(vec2(u * .5, down * 4. - time * pace * dir));
  float flow = .74 + .52 * bands;
  float rim = exp(-max(0., edge) / .005);
  float v = (s * intensity * flow + rim * .34 * (.35 + intensity)) * 1.51;
  vec3 col = ramp(v + pulse * .36);

  // A small number of the strands carry moving coloured highlights.
  float seed = floor(u * .5);
  float pick = hash(seed + 91.);
  float tint = 1. - smoothstep(.05, .31, abs(fract(u * .5) - .5));
  float phase = (down - .49 - .45 * sin(time * .85 + seed)) * 3.;
  float glint = .15 + .85 * exp(-phase * phase);
  vec3 amber = light ? vec3(.76,.35,.12) : vec3(1.,.68,.32);
  vec3 ice = light ? vec3(.12,.32,.73) : vec3(.65,.85,1.);
  if (pick < .14 || pick > .89) col = mix(col, pick < .14 ? amber : ice, tint * glint);
  return mix(col, amber, pulse * (.52 + .48 * fibres));
}

void main() {
  vec2 px = fwidth(point);
  vec2 delta = point - touch.xy;
  float hover = touch.z * exp(-dot(delta, delta) * 3.2);
  float pulse = max(hover, exp(-(point.x - sweep) * (point.x - sweep) * 9.6));
  vec2 p = point - vec2(hover * delta.x * .14, 0.);
  vec2 t = thread(p);
  float dx = 1.0 / t.y;
  float dy = (thread(p + vec2(0., px.y)).x - t.x) / px.y;
  float grad = length(vec2(dx * px.x, dy * px.y));
  float sideDist = min(t.x - bounds.x, bounds.y - t.x);
  float endDist = min(p.y - bounds.z, bounds.w - p.y);
  float cover = smoothstep(-.75, .75, sideDist / grad) * smoothstep(-.65, .65, endDist / px.y);
  if (cover <= 0.) discard;

  float edge = sideDist / grad * sqrt(px.x * px.y);
  float down = clamp((p.y - bounds.z) / (bounds.w - bounds.z), 0., 1.);
  vec3 ink = shade(t.x, abs(dx) * px.x + abs(dy) * px.y, abs(dy / dx), edge, down, 1. - down, pulse);
  gl_FragColor = vec4(ink, cover);
}
