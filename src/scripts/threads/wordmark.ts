import {
  BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh,
  ShaderMaterial, Vector3, type Scene,
} from "three";
import { wordmark } from "../../lib/wordmark";
import fragmentShader from "./threads.frag.glsl?raw";

// One quad per sheet, all in a single draw. Include a little space for
// antialiasing and for the filaments to bend around the pointer.
const vertexShader = `
  attribute vec4 sheet;
  attribute vec4 bend;
  attribute vec4 profile;
  varying vec2 point;
  varying vec4 bounds;
  varying vec4 turns;
  varying vec4 shape;

  void main() {
    bounds = sheet;
    turns = bend;
    shape = profile;
    vec2 extent = sheet.xy + vec2(
      min(0., min(bend.x, bend.z + profile.w)),
      max(0., max(bend.y, bend.w + profile.w))
    );
    vec2 a = vec2(extent.x - .06, sheet.z - .02);
    vec2 b = vec2(extent.y + .06, sheet.w + .02);
    point = mix(a, b, position.xy);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(point, 0., 1.);
  }
`;

interface SceneUniforms {
  time: { value: number };
  light: { value: boolean };
}

export function addWordmark(
  scene: Scene,
  title: HTMLElement,
  shared: SceneUniforms,
  signal: AbortSignal,
) {
  if (!wordmark) return;
  const { sheets, width } = wordmark;
  const aspect = width / 100;
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([
    0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0,
  ]), 3));
  geometry.setIndex([0, 2, 1, 1, 2, 3]);
  // Convert distances to cap heights. The third profile component selects
  // the light-facing side of each sheet.
  const unit = (distance: number) => distance / 100;
  const attribute = (values: number[]) =>
    new InstancedBufferAttribute(new Float32Array(values), 4);
  geometry.setAttribute("sheet", attribute(sheets.flatMap(s => s.bounds.map(unit))));
  geometry.setAttribute("bend", attribute(sheets.flatMap(({ top, bottom }) =>
    [top[0], top[1], bottom[0], bottom[1]].map(unit))));
  geometry.setAttribute("profile", attribute(sheets.flatMap(({ top, bottom, lit, slant }) =>
    [unit(top[2]), unit(bottom[2]), Number(lit), unit(slant ?? 0)])));
  geometry.instanceCount = sheets.length;

  const touch = new Vector3();
  const sweep = { value: -1 };
  const material = new ShaderMaterial({
    vertexShader, fragmentShader,
    uniforms: { time: shared.time, light: shared.light, touch: { value: touch }, sweep },
    transparent: true, depthTest: false, depthWrite: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.onAfterRender = () => {
    title.toggleAttribute("data-live", true);
    mesh.onAfterRender = () => {};
  };
  scene.add(mesh);

  let lastMove = -Infinity, start = -Infinity;
  const hover = (event: PointerEvent) => {
    const box = title.getBoundingClientRect();
    touch.set((event.clientX - box.left) / box.width * aspect, (event.clientY - box.top) / box.height, 1);
    lastMove = shared.time.value;
  };
  title.addEventListener("pointermove", hover, { passive: true, signal });
  title.addEventListener("pointerdown", event => {
    hover(event);
    start = shared.time.value;
  }, { passive: true, signal });

  return {
    resize(hero: DOMRect) {
      const box = title.getBoundingClientRect();
      mesh.position.set(box.left - hero.left, box.top - hero.top, 0);
      mesh.scale.set(box.width / aspect, box.height, 1);
    },
    update(time: number) {
      touch.z = Math.exp(-3.5 * (time - lastMove));
      const progress = (time - start) / .95;
      sweep.value = progress < 1 ? progress * (aspect + 2) - 1 : -1;
    },
    dispose() {
      title.removeAttribute("data-live");
      geometry.dispose();
      material.dispose();
    },
  };
}
