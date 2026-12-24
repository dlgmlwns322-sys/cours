const assert = require('assert');
const makeApp = require('./app');
let ok = 0; const t = (n, f) => { f(); ok++; console.log('ok -', n); };

const CATS = ['배달', '식비', '쇼핑', '기타', '옷', '카페', '병원'];
const row = (id, amount, name, day, o = {}) => ({ id, bank: 'kb', type: 'out', amount, balance: null, counterparty: name, method: '체크카드', at: `2026-12-${day}T12:00:00+09:00`, needs_review: false, ...o });
function app(S = {}, extra = []) {
  const a = makeApp({ now: '2026-12-19T12:00:00+09:00' });
  const rows = [...CATS.map((c, i) => row(i + 1, (7 - i) * 1000, `가게${i}`, `1${i}`)), ...extra];
  a.set({ S: { budget: 1000000, budgetStart: '2026-11-25', budgetEnd: '2026-12-24', txSince: '2026-11-20', ownerNames: '홍길동', txReadSecret: 'x',
    txCat: Object.fromEntries(CATS.map((c, i) => [i + 1, c])), cycles: [{ start: '2026-10-25', end: '2026-11-24', spent: 0 }], ...S }, TX: { rows } });
  a.fn.render();
  return a;
}
const html = (a, id) => a.el(id).innerHTML;
const names = (h) => [...h.matchAll(/class="nm">([^<]*)</g)].map((m) => m[1]);

t('홈: 오늘 권장 지출 아래에 예산과 사용, 사용은 - 를 붙임', () => {
  const a = app({}, [row(20, 17100, '초밥집', '19')]);
  const h = html(a, 'ggToday');
  assert.ok(h.includes('예산') && h.includes('사용<b>-17,100원</b>'), h);
});

t('주간 잔액을 누르면 예산과 사용이 펼쳐지고, 월간은 그대로, 다시 누르면 접힘', () => {
  const a = app();
  assert.ok(html(a, 'ggWeek').includes('aria-expanded="false"') && !html(a, 'ggWeek').includes('class="fold"'));
  a.fn.toggleFold('week');
  assert.ok(html(a, 'ggWeek').includes('aria-expanded="true"') && /class="fold".*예산.*사용.*-6,000원/s.test(html(a, 'ggWeek')), html(a, 'ggWeek'));
  assert.ok(!html(a, 'ggMonth').includes('class="fold"'));
  a.fn.toggleFold('week');
  assert.ok(!html(a, 'ggWeek').includes('class="fold"'));
});

t('월간 잔액 펼침: 예산 - 사용 = 잔액', () => {
  const a = app();
  a.fn.toggleFold('month');
  const [left, budget, spent] = [...html(a, 'ggMonth').matchAll(/(-?[\d,]+)원/g)].map((m) => Number(m[1].replace(/,/g, '')));
  assert.strictEqual(spent, -28000);
  assert.strictEqual(left, budget + spent);
});

t('전체 보기: 많은 순 5개와 그 밖 2개, 그 밖을 누르면 나머지가 나옴', () => {
  const a = app();
  a.fn.openCats();
  assert.deepStrictEqual(names(html(a, 'catFull')), ['배달', '식비', '쇼핑', '기타', '옷', '그 밖 2개']);
  assert.ok(html(a, 'catFull').includes('11%') && html(a, 'catFull').includes('3,000원'), '2,000 + 1,000 = 3,000원, 28,000원의 11%');
  a.fn.toggleFold('rest');
  assert.deepStrictEqual(names(html(a, 'catFull')).slice(5), ['그 밖 2개', '카페', '병원']);
});

t('전체 보기: 카테고리를 누르면 그 거래가 나오고, 그 밖 안의 카테고리도 열림', () => {
  const a = app();
  a.fn.openCats();
  a.fn.selCat('배달');
  assert.ok(html(a, 'catFull').includes('openTxSheet(1)') && !html(a, 'catFull').includes('openTxSheet(2)'));
  a.fn.selCat('배달');
  assert.ok(!html(a, 'catFull').includes('openTxSheet('));
  a.fn.toggleFold('rest'); a.fn.selCat('병원');
  assert.ok(html(a, 'catFull').includes('openTxSheet(7)'));
});

t('전체 보기를 다시 열면 접힌 채 이번 주기부터', () => {
  const a = app();
  a.fn.openCats(); a.fn.toggleFold('rest'); a.fn.selectCatPeriod('previous');
  assert.ok(html(a, 'catFull').includes('아직 지출이 없어요'));
  a.fn.openCats();
  assert.strictEqual(names(html(a, 'catFull')).length, 6);
});

t('카테고리가 5개 이하면 그 밖 줄이 없음', () => {
  const a = app({ txCat: Object.fromEntries(CATS.map((c, i) => [i + 1, CATS[i % 3]])) });
  a.fn.openCats();
  assert.deepStrictEqual(names(html(a, 'catFull')), ['배달', '식비', '쇼핑']);
});

t('거래 목록: 지출은 -, 시각과 분류를 점으로 나눔, 확인할 것은 표시', () => {
  const a = app({}, [row(20, 12500, '초밥집', '19', { needs_review: true })]);
  const h = html(a, 'txList');
  assert.ok(h.includes('-12,500원') && h.includes('<span>12:00</span><span>') && h.includes('확인 필요') && !h.includes('−'), h.slice(0, 500));
});

t('지출 창: 분류 7개와 더 보기, 이름과 음수 금액', () => {
  const a = app();
  a.fn.openTxSheet(1);
  assert.strictEqual(a.el('txmTitle').textContent, '가게0');
  assert.strictEqual(a.el('txmAmt').textContent, '-7,000원');
  assert.strictEqual((html(a, 'txmChips').match(/<button/g) || []).length, 8);
  assert.ok(html(a, 'txmChips').includes('더 보기') && !a.el('txModal').classList.contains('hidden'));
});

t('고정지출: 총 고정지출과 나간 돈, 실제로 나간 금액으로 셈', () => {
  const f = (id, name, amount, o) => ({ id, name, amount, type: 'expense', paid: false, paidDate: '', ...o });
  const a = app({ fixed: [f('a', '복싱', 100000, { paid: true, paidDate: '2026-12-01', txId: 99, actual: 96500 }), f('b', '보험', 68000), f('c', '중고 판매', 120000, { type: 'income' })] });
  const s = html(a, 'fxSummary');
  assert.ok(s.includes('68,000원') && s.includes('총 고정지출<b>164,500원</b>') && s.includes('나간 돈<b>-96,500원</b>'), s);
  const l = html(a, 'fxList');
  assert.ok(l.indexOf('나갈 예정') < l.indexOf('들어올 예정') && l.indexOf('들어올 예정') < l.indexOf('나감') && l.includes('+120,000원') && l.includes('96,500원'));
  a.fn.openFixed('b');
  assert.strictEqual(a.el('sheetTitle').textContent, '보험');
  assert.ok(html(a, 'sheetBody').includes('고정지출에서 빼기') && !html(a, 'sheetBody').includes('빠져나간 날'));
});

t('제목 줄: 홈은 코스와 로고, 다른 탭은 이름만', () => {
  const a = app();
  a.fn.showTab('capture');
  assert.strictEqual(a.el('headerTitle').textContent, '거래');
  assert.ok(!a.el('appHeader').classList.contains('home'));
  a.fn.showTab('home');
  assert.strictEqual(a.el('headerTitle').textContent, '코스');
  assert.ok(a.el('appHeader').classList.contains('home'));
});

console.log(`통과 ${ok}개`);
