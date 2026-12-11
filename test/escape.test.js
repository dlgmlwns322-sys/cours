const assert = require('assert');
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let ok = 0; const t = (n, f) => { f(); ok++; console.log('ok -', n); };

t('날짜 표시는 클라우드 값에 태그가 있어도 태그로 안 나감', () => {
  const app = require('./app.js')({ now: '2026-09-26T12:00:00+09:00' });
  assert.strictEqual(app.fn.mmdd('2026-09-25'), '09/25');
  assert.ok(!app.fn.mmdd('2026-09-0"><img src=x onerror=alert(1)>').includes('<'));
});

t('onclick 인자에 따옴표로 감싼 값을 바로 넣지 않음(JS 문자열 탈출 방지)', () => {
  const bad = [...html.matchAll(/[(,]'\$\{[^}]*\}'/g)].map((m) => m[0]);
  assert.deepStrictEqual(bad, []);
});

t('카테고리 이름은 이스케이프해서 넣음', () => {
  assert.ok(!html.includes('${txCategory('), '${txCategory( 가 escapeHtml 없이 쓰임');
});

console.log(`\nOK escape (${ok})`);
