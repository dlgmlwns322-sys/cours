const assert = require('assert');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const Sky = require('../sky.js');
let ok = 0; const t = (n, f) => { f(); ok++; console.log('ok -', n); };

t('시각마다 하늘: 새벽, 낮, 해 질 녘, 밤 되기 직전, 밤', () => {
  const at = (h) => Sky.themeOf(h);
  assert.deepStrictEqual([6.5, 13, 17.5, 19, 22, 3, 0].map(at), ['dawn', 'day', 'sunset', 'dusk', 'night', 'night', 'night']);
});

t('밤이 아닌 때는 셰이더에 밤이 섞이지 않음(아래가 흰 바탕과 이어져야 함)', () => {
  for (let h = 0; h < 24; h += 0.05) {
    const s = Sky.skyHour(h);
    if (Sky.themeOf(h) === 'night') assert.strictEqual(s, 22);
    else assert.ok(s >= 6.5 && s <= 19, `${h} → ${s}`);
  }
});

t('낮 하늘의 맨 아래가 화면 바탕과 같은 색이고, 새벽/해 질 녘과 섞이는 동안에도 그 시간대 바탕으로 이어짐', () => {
  const src = fs.readFileSync(path.join(root, 'sky.js'), 'utf8'), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const page = html.match(/\[data-sky=day\]\{[^}]*--page:#(\w{6});/)[1].match(/../g).map((x) => parseInt(x, 16)).join(', ');
  assert.strictEqual([...src.match(/vec3 daySky[^}]*/)[0].matchAll(/vec3\((\d+, \d+, \d+)\)/g)].pop()[1], page);
  const fix = src.match(/c \+= \(vec3\((\d+, \d+, \d+)\) \/ 255\. - 1\.\) \* \(step\((\d+\.\d*), hour\) \* \(1\. - step\((\d+\.\d*), hour\)\) - day\)/);
  assert.strictEqual(fix[1], page);
  for (const [i, inside] of [[2, 0.01], [3, -0.01]]) {
    assert.strictEqual(Sky.themeOf(+fix[i] + inside), 'day');
    assert.notStrictEqual(Sky.themeOf(+fix[i] - inside), 'day');
  }
});

t('시간대마다 위 상태 줄 색이 있음', () => {
  for (const x of ['dawn', 'day', 'sunset', 'dusk', 'night']) assert.strictEqual(Sky.TOP[x].length, 2);
});

t('하늘 위 흰 글자가 읽힘: 큰 금액 자리(229~329)의 하늘 대비 3 이상, 날짜 자리(52~137) 4 이상', () => {
  const src = fs.readFileSync(path.join(root, 'sky.js'), 'utf8');
  const lum = (c) => c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  for (const name of ['dawn', 'day', 'sunset', 'dusk', 'night']) {
    const stops = [...src.match(new RegExp(`vec3 ${name}Sky[^}]*`))[0].matchAll(/vec3\((\d+), (\d+), (\d+)\)/g)].map((m) => 1.05 / (lum(m.slice(1, 4).map(Number)) + 0.05));
    assert.ok(Math.min(stops[1], stops[2]) >= 4 && Math.min(stops[4], stops[5]) >= 3, `${name} ${stops.map((x) => x.toFixed(1))}`);
  }
});

t('안드로이드 아래 줄이 시간대와 어긋나지 않게 manifest 에 theme_color 를 두지 않음', () => {
  assert.ok(!('theme_color' in JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'))));
});

console.log(`${ok}개 통과`);
