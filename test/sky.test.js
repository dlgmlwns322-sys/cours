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

t('시간대마다 위 상태 줄 색이 있음', () => {
  for (const x of ['dawn', 'day', 'sunset', 'dusk', 'night']) assert.strictEqual(Sky.TOP[x].length, 2);
});

t('안드로이드 아래 줄이 시간대와 어긋나지 않게 manifest 에 theme_color 를 두지 않음', () => {
  assert.ok(!('theme_color' in JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'))));
});

console.log(`${ok}개 통과`);
