(function (root) {
  const TIMES = [[5.5, 'night'], [8, 'dawn'], [16.5, 'day'], [18.25, 'sunset'], [20, 'dusk'], [24, 'night']];
  const TOP = {
    dawn: ['#5468BE', '#797DCC'], day: ['#1F7DE5', '#4894EB'], sunset: ['#5490BA', '#759EC1'], dusk: ['#4E3256', '#864152'], night: ['#060918', '#0B132D'],
  };
  const themeOf = (h) => TIMES.find(([end]) => h < end)[1];
  const skyHour = (h) => (themeOf(h) === 'night' ? 22 : Math.min(19, Math.max(6.5, h)));

  const SHADER = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float time, hour, k;
out vec4 color;
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float cloud(vec2 p) {
  return .55 * noise(p) + .29 * noise(p * 2.03 + 7.1) + .16 * noise(p * 4.1 + 3.7);
}
vec3 ramp(float y, vec3 c[11]) {
  float at[11] = float[](0., 52., 137., 207., 229., 329., 366., 478., 512., 552., 606.);
  vec3 o = c[0];
  for (int i = 1; i < 11; i++) o = mix(o, c[i], clamp((y - at[i - 1]) / (at[i] - at[i - 1]), 0., 1.));
  return o / 255.;
}
vec3 dawnSky(float y) {
  return ramp(y, vec3[](vec3(84, 104, 190), vec3(100, 114, 198), vec3(130, 130, 206), vec3(156, 144, 208), vec3(166, 148, 206), vec3(212, 172, 200), vec3(228, 188, 198), vec3(250, 222, 212), vec3(252, 233, 223), vec3(254, 244, 239), vec3(255)));
}
vec3 daySky(float y) {
  return ramp(y, vec3[](vec3(31, 125, 229), vec3(49, 135, 234), vec3(82, 154, 236), vec3(109, 169, 241), vec3(118, 175, 244), vec3(154, 198, 247), vec3(170, 205, 247), vec3(214, 231, 251), vec3(227, 238, 253), vec3(240, 246, 254), vec3(255)));
}
vec3 sunsetSky(float y) {
  return ramp(y, vec3[](vec3(84, 144, 186), vec3(98, 152, 192), vec3(126, 160, 194), vec3(160, 158, 186), vec3(172, 156, 180), vec3(236, 150, 142), vec3(250, 146, 130), vec3(253, 196, 176), vec3(253, 216, 202), vec3(254, 238, 231), vec3(255)));
}
vec3 duskSky(float y) {
  return ramp(y, vec3[](vec3(78, 50, 86), vec3(98, 58, 88), vec3(150, 68, 80), vec3(200, 78, 62), vec3(214, 82, 56), vec3(240, 124, 54), vec3(246, 152, 64), vec3(253, 212, 122), vec3(254, 226, 160), vec3(255, 241, 208), vec3(255)));
}
vec3 nightSky(float y) {
  return ramp(y, vec3[](vec3(6, 9, 24), vec3(8, 13, 33), vec3(12, 21, 50), vec3(17, 29, 64), vec3(19, 32, 69), vec3(21, 35, 74), vec3(20, 33, 70), vec3(15, 24, 50), vec3(14, 21, 43), vec3(12, 18, 35), vec3(11, 16, 30)));
}
void main() {
  vec2 p = vec2(gl_FragCoord.x / k, size.y - gl_FragCoord.y / k);
  float t = time * 3., x = abs(p.x / size.x - .5) * 2.;
  float up = smoothstep(5., 6.5, hour), morning = smoothstep(6.5, 9., hour);
  float low = smoothstep(15.5, 17.5, hour), evening = smoothstep(17.5, 19., hour), down = smoothstep(19., 20.5, hour);
  float dawn = up - morning, day = morning - low, sunset = low - evening, dusk = evening - down, night = 1. - up + down;
  vec3 c = dawnSky(p.y) * dawn + daySky(p.y) * day + sunsetSky(p.y) * sunset + duskSky(p.y) * dusk + nightSky(p.y) * night;
  vec3 puff = vec3(255, 236, 230) / 255. * dawn + vec3(1.) * day + vec3(255, 206, 192) / 255. * sunset + vec3(255, 138, 66) / 255. * dusk + vec3(150, 172, 218) / 255. * night;
  vec3 deep = (vec3(132, 122, 204) * dawn + vec3(92, 160, 241) * day + vec3(168, 112, 146) * sunset + vec3(206, 66, 50) * dusk + vec3(34, 58, 118) * night) / 255.;
  c = mix(c, vec3(1.), .27 * smoothstep(0., 1., x) * (day + .6 * dawn + .3 * sunset + .15 * dusk));
  vec2 q = vec2(p.x + p.y * .35, p.y * 2.6 - p.x * .5) / 260.;
  vec2 bend = vec2(cloud(q + vec2(t * .035, 0.)), cloud(q + vec2(5.2, t * .03)));
  float w = smoothstep(.42, .8, cloud(q + bend * 1.3 + vec2(-t * .05, t * .012)));
  float still = smoothstep(202., 262., p.y) * (1. - smoothstep(317., 377., p.y));
  c = mix(c, puff, w * (.7 - .35 * night) * (1. - .35 * night + .3 * dusk) * (1. - .9 * still) * smoothstep(20., 150., p.y) * (1. - smoothstep(430., 600., p.y)));
  vec2 d = (p - vec2(size.x * .5, 290.)) / vec2(190., 62.);
  c = mix(c, deep, .34 * exp(-dot(d, d)));
  c += (hash(floor(p * 2.) + .5) - .5) * .0175 * (1. - smoothstep(360., 600., p.y));
  color = vec4(c, 1.);
}`;

  const api = { themeOf, skyHour, TOP };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.Sky = api;

  const cv = document.getElementById('sky'), themeColor = document.querySelector('meta[name="theme-color"]');
  const nowHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
  let up = false, draw = null, last = 0;
  function dress() {
    const theme = themeOf(nowHour()), [high, low] = TOP[theme];
    document.documentElement.dataset.sky = theme;
    themeColor.content = up ? low : high;
    cv.style.background = `linear-gradient(${high},${low} 50%,var(--page))`;
  }
  api.home = (on) => {
    up = !on;
    cv.classList.toggle('up', up);
    dress();
  };
  dress();

  function start() {
    const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) return;
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }'], [gl.FRAGMENT_SHADER, SHADER]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error('sky', gl.getProgramInfoLog(prog)); return; }
    gl.useProgram(prog);
    const at = Object.fromEntries(['size', 'k', 'time', 'hour'].map((n) => [n, gl.getUniformLocation(prog, n)]));
    draw = (sec) => {
      const w = cv.clientWidth, h = 606, k = Math.min(2, root.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(at.size, w, h);
      gl.uniform1f(at.k, k);
      gl.uniform1f(at.time, sec);
      gl.uniform1f(at.hour, skyHour(nowHour()));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    draw(2);
  }
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); draw = null; });
  cv.addEventListener('webglcontextrestored', start);
  start();

  const still = root.matchMedia('(prefers-reduced-motion: reduce)');
  const now = () => (still.matches ? 2 : 2 + performance.now() / 1000);
  root.addEventListener('resize', () => draw && draw(now()));
  (function loop(ms) {
    requestAnimationFrame(loop);
    if (!draw || !(ms - last >= 32) || still.matches || root.scrollY > 606 || document.querySelector('.modal-bg:not(.hidden)')) return;
    last = ms;
    draw(2 + ms / 1000);
  })();
  const tick = () => { dress(); if (draw) draw(now()); };
  setInterval(tick, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
})(typeof globalThis !== 'undefined' ? globalThis : this);
