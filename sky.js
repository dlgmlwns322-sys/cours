(function (root) {
  const TIMES = [[5.5, 'night'], [8, 'dawn'], [16.5, 'day'], [18.25, 'sunset'], [20, 'dusk'], [24, 'night']];
  const TOP = {
    dawn: ['#38489C', '#5157AA'], day: ['#1058BA', '#1964C7'], sunset: ['#285C8A', '#446693'], dusk: ['#4E3256', '#864152'], night: ['#060918', '#0B132D'],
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
const vec3 DAWN = vec3(232, 223, 246);
const vec3 DAY = vec3(211, 229, 251);
const vec3 SUNSET = vec3(251, 224, 216);
const vec3 DUSK = vec3(252, 231, 198);
vec3 dawnSky(float y) {
  return ramp(y, vec3[](vec3(56, 72, 156), vec3(66, 80, 166), vec3(88, 90, 172), vec3(112, 98, 172), vec3(122, 100, 170), vec3(166, 110, 162), vec3(178, 116, 162), vec3(224, 180, 200), vec3(228, 197, 219), vec3(230, 212, 236), DAWN));
}
vec3 daySky(float y) {
  return ramp(y, vec3[](vec3(16, 88, 186), vec3(20, 94, 193), vec3(27, 103, 202), vec3(34, 111, 209), vec3(38, 115, 212), vec3(52, 127, 219), vec3(58, 131, 222), vec3(150, 192, 243), vec3(177, 209, 247), vec3(200, 222, 250), DAY));
}
vec3 sunsetSky(float y) {
  return ramp(y, vec3[](vec3(40, 92, 138), vec3(50, 98, 144), vec3(76, 104, 148), vec3(114, 104, 144), vec3(130, 102, 140), vec3(196, 100, 104), vec3(208, 104, 100), vec3(246, 168, 148), vec3(249, 192, 176), vec3(250, 211, 199), SUNSET));
}
vec3 duskSky(float y) {
  return ramp(y, vec3[](vec3(78, 50, 86), vec3(98, 58, 88), vec3(150, 68, 80), vec3(200, 78, 62), vec3(214, 82, 56), vec3(232, 110, 50), vec3(234, 116, 50), vec3(250, 190, 104), vec3(251, 207, 139), vec3(252, 221, 172), DUSK));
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
  vec3 deep = (vec3(108, 90, 170) * dawn + vec3(44, 118, 214) * day + vec3(150, 82, 116) * sunset + vec3(206, 66, 50) * dusk + vec3(34, 58, 118) * night) / 255.;
  vec3 ground = hour < 8. ? DAWN : hour < 16.5 ? DAY : hour < 18.25 ? SUNSET : DUSK;
  c += (ground - DAWN * dawn - DAY * day - SUNSET * sunset - DUSK * dusk) / 255. * (1. - night) * smoothstep(366., 606., p.y);
  c = mix(c, vec3(1.), .16 * smoothstep(0., 1., x) * (day + .6 * dawn + .3 * sunset + .15 * dusk) * (1. - smoothstep(380., 600., p.y)));
  vec2 q = vec2(p.x + p.y * .35, p.y * 2.6 - p.x * .5) / 260.;
  vec2 bend = vec2(cloud(q + vec2(t * .035, 0.)), cloud(q + vec2(5.2, t * .03)));
  float w = smoothstep(.42, .8, cloud(q + bend * 1.3 + vec2(-t * .05, t * .012)));
  float still = smoothstep(202., 262., p.y) * (1. - smoothstep(317., 377., p.y));
  c = mix(c, puff, w * (.7 - .35 * night) * (1. - .35 * night + .3 * dusk) * (1. - .9 * still) * (1. - .7 * (1. - night) * (1. - smoothstep(390., 450., p.y))) * smoothstep(20., 150., p.y) * (1. - smoothstep(430., 600., p.y)));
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
  const boot = document.getElementById('boot');
  let up = false, draw = null, last = 0, closed = !!boot?.offsetWidth;
  function dress() {
    const theme = themeOf(nowHour()), [high, low] = TOP[theme];
    document.documentElement.dataset.sky = theme;
    themeColor.content = closed ? '#559FF2' : up ? low : high;
    cv.style.background = `linear-gradient(${high},${low} 50%,var(--page))`;
  }
  api.home = (on) => {
    up = !on;
    cv.classList.toggle('up', up);
    dress();
  };
  dress();
  if (closed) boot.addEventListener('animationstart', (e) => { if (e.animationName === 'clear') { closed = false; dress(); } });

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
