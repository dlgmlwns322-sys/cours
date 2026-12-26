const assert = require('assert');
const fs = require('fs'), path = require('path');
const brand = require('../brand.js');
const root = path.join(__dirname, '..');
const files = { index: fs.readFileSync(path.join(root, 'index.html'), 'utf8'), manifest: fs.readFileSync(path.join(root, 'manifest.json'), 'utf8') };
let ok = 0; const t = (n, f) => { f(); ok++; console.log('ok -', n); };

t('지금 저장소는 이름, 아이콘 버전, 경로가 맞음', () => {
  assert.deepStrictEqual(brand.problems(files), []);
});

t('아이콘 그림을 바꿨는데 주소 버전이 그대로면 잡음', () => {
  const stale = { ...files, manifest: files.manifest.replace(/icon-192\.png\?v=[\w-]+/, 'icon-192.png?v=old') };
  assert.ok(brand.problems(stale).some((p) => p.startsWith('manifest')));
  assert.deepStrictEqual(brand.problems(brand.want(stale)), []);
});

t('화면이 부르는 코드 파일은 모두 내용 버전이 붙어, 배포 직후 폰이 새 화면에 옛 하늘을 섞지 못함', () => {
  const srcs = [...files.index.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(srcs.some((s) => s.startsWith('sky.js')));
  for (const s of srcs) assert.match(s, /^[\w/.-]+\.js\?v=[0-9a-f]{8}$/);
  const stale = { ...files, index: files.index.replace(/sky\.js\?v=\w+/, 'sky.js?v=00000000') };
  assert.ok(brand.problems(stale).some((p) => p.startsWith('index')));
  assert.strictEqual(brand.want(stale).index, files.index);
});

t('manifest 이름을 바꾸면 index 제목과 아이폰 이름이 따라가야 함', () => {
  const m = JSON.parse(files.manifest); m.name = 'Next'; m.short_name = '넥스트';
  const renamed = { ...files, manifest: JSON.stringify(m, null, 2) };
  assert.ok(brand.problems(renamed).some((p) => p.startsWith('index')));
  const fixed = brand.want(renamed);
  assert.ok(fixed.index.includes('<title>Next</title>') && fixed.index.includes('content="넥스트"'));
  assert.deepStrictEqual(brand.problems(fixed), []);
});

t('폰이 띄우는 첫 화면은 아이콘 가운데 색, 앱의 시작 화면은 거기서 아이콘 그라데이션으로 이어지고, 움직임 줄이기에서는 앱을 가리지 않음', () => {
  const blue = JSON.parse(files.manifest).background_color;
  assert.strictEqual(blue, '#559FF2');
  assert.ok(files.index.match(/#boot\{[^}]*/)?.[0].includes(`background:${blue}`));
  assert.ok(files.index.match(/#boot::before\{[^}]*/)?.[0].includes(`linear-gradient(#1B78E6,${blue} 55%,#8FC3FA)`));
  assert.ok(fs.readFileSync(path.join(root, 'sky.js'), 'utf8').includes(`closed ? '${blue}'`));
  assert.ok(/prefers-reduced-motion:reduce\)\{[^\n]*#boot\{display:none;\}/.test(files.index));
});

t('절대 경로가 들어오면 잡음(저장소 이름이 바뀌면 깨짐)', () => {
  const abs = { ...files, manifest: files.manifest.replace('"scope": "./"', '"scope": "/old/"') };
  assert.ok(brand.problems(abs).some((p) => p.includes('/old/')));
  const absHtml = { ...files, index: files.index.replace('href="manifest.json"', 'href="/old/manifest.json"') };
  assert.ok(brand.problems(absHtml).some((p) => p.includes('/old/manifest.json')));
});

t('UI 기준에 없는 색이 들어오면 잡음', () => {
  const css = (s) => ({ ...files, index: files.index.replace('</style>', `.x{${s}}</style>`) });
  for (const bad of ['color:#4F46E5', 'color:#fff', 'background:rgba(0,0,0,.4)'])
    assert.ok(brand.problems(css(bad)).some((p) => p.includes('기준에 없는 색') && p.includes(bad.split(':')[1].slice(0, 4))), bad);
  assert.deepStrictEqual(brand.problems(css('color:#C94444')), []);
});

console.log(`${ok}개 통과`);
