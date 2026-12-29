// HC-Zhou. WebGL setup and uniforms adapted from PRO Threads, Kubai087 (MIT).
// The artwork has a fixed aspect ratio so live and static frames coincide.
import { pack, CELL, MAX_CELLS, TEXELS, PX } from './letters.js';
import { VERT, FRAG } from './shader.js';

const colors = {
  dark:  ['070c31', '271c65', '425cd8', '82bdff', 'e2fafc', 'ffdb96', '98fbff', 'fff2cf', 'ffb983', 'ff5e58'],
  light: ['070c31', '201760', '2642bf', '558aeb', 'b9dcff', 'ffb07c', '35ddff', 'fff0ae', 'ff954c', 'e54938']
};
const rgb = hex => hex.match(/../g).map(c => parseInt(c, 16) / 255);

export function createMark(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power'
  });
  if (!gl) return null;
  const pipeline = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(pipeline, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(pipeline);
  if (!gl.getProgramParameter(pipeline, gl.LINK_STATUS)) return null;
  gl.useProgram(pipeline);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(pipeline, 'aPos');
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

  const u = {};
  for (let i = 0; i < gl.getProgramParameter(pipeline, gl.ACTIVE_UNIFORMS); i++) {
    const name = gl.getActiveUniform(pipeline, i).name.split('[')[0];
    u[name] = gl.getUniformLocation(pipeline, name);
  }
  const gap = 46;
  const layout = pack(['HC'], {corner: 91, arch: 120, tip: 177, gap, rowGap: 0});
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, TEXELS, MAX_CELLS, 0, gl.RGBA, gl.FLOAT, layout.data);
  gl.uniform1i(u.uSheetTex, 0);
  gl.uniform4fv(u.uRows, layout.rows);
  gl.uniform1i(u.uRowCount, 1);
  gl.uniform1f(u.uRowPitch, 1);
  gl.uniform1f(u.uCell, CELL);
  gl.uniform1f(u.uGap, gap * PX);
  gl.uniform4f(u.uTile, 0, 0, 1, 1);
  gl.uniform1f(u.uDensity, .76);
  gl.uniform1f(u.uWarm, .94);
  gl.uniform1f(u.uGain, 1.41);
  gl.uniform1f(u.uSparkle, 1.88);
  gl.uniform4f(u.uMotion, 1.45, 1.98, 1.13, 1.16);
  gl.uniform4f(u.uShape, .278, .140, .185, .465);
  gl.uniform2f(u.uEnd, .152, .35);
  gl.uniform4f(u.uFall, 1.3, 1.17, .84, .69);

  return {
    palette(mode) {
      const ramp = colors[mode].map(rgb);
      gl.uniform3fv(u.uRamp, ramp.slice(0, 5).flat());
      gl.uniform3fv(u.uGlow, ramp[5]);
      gl.uniform3fv(u.uFibreCool, ramp[6]);
      gl.uniform3fv(u.uFibreWarm, ramp.slice(7).flat());
    },
    resize(w, h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      const aspect = w / h, sx = aspect * .86 / layout.width, sy = .88;
      gl.uniform1f(u.uAspect, aspect);
      gl.uniform4f(u.uFrame, aspect * .07, .06, sx, sy);
      gl.uniform2f(u.uPx, 1 / (h * sx), 1 / (h * sy));
    },
    paint(time = 4.6, x = .5, y = .5, pressure = 0, release = 0) {
      gl.uniform1f(u.uTime, time);
      gl.uniform1f(u.uFibreTime, time * .85);
      gl.uniform4f(u.uTouch, x, y, pressure, release);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };
}
