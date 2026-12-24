const assert = require('assert');
const makeApp = require('./app');
let ok = 0; const t = (n, f) => { f(); ok++; console.log('ok -', n); };

const CATS = ['배달', '식비', '쇼핑', '기타', '옷', '카페', '병원'];
const row = (id, amount, name, day, o = {}) => ({ id, bank: 'kb', type: 'out', amount, balance: null, counterparty: name, method: '체크카드', at: `2026-12-${day}T12:00:00+09:00`, needs_review: false, ...o });
function app(S = {}, extra = [], now = '2026-12-19T12:00:00+09:00') {
  const a = makeApp({ now });
  const rows = [...CATS.map((c, i) => row(i + 1, (7 - i) * 1000, `가게${i}`, `1${i}`)), ...extra];
  a.set({ S: { budget: 1000000, budgetStart: '2026-11-25', budgetEnd: '2026-12-24', txSince: '2026-11-20', ownerNames: '홍길동', txReadSecret: 'x',
    txCat: Object.fromEntries(CATS.map((c, i) => [i + 1, c])), cycles: [{ start: '2026-10-25', end: '2026-11-24', spent: 0 }], ...S }, TX: { rows } });
  a.fn.render();
  return a;
}
const html = (a, id) => a.el(id).innerHTML;
const names = (h) => [...h.matchAll(/class="nm">([^<]*)</g)].map((m) => m[1]);
const shown = (a, id) => !a.el(id).classList.contains('hidden');
const cells = (a) => [...html(a, 'dayRow').matchAll(/<span([^>]*)>(.*?)<\/span>/g)].slice(1, 6).map((m) => m[2].replace(/<i>(.*?)<\/i>/, '$1 ') + (m[1].includes('class="on"') ? '*' : ''));
const wons = (h) => [...h.replace(/<i>-<\/i>/g, '-').matchAll(/<b>(-?[\d,]+)원<\/b>/g)].map((m) => Number(m[1].replace(/,/g, '')));

const big = (a) => Number(html(a, 'heroAmt').match(/<b>(-?[\d,]+)</)[1].replace(/,/g, ''));
const sums = (a, name) => {
  const [budget, out] = wons(html(a, 'heroBoxes')), spent = 0 - out;
  assert.ok(out <= 0 && !html(a, 'heroBoxes').includes('-0원'), '지출은 앞에 -, 0원이면 부호 없음');
  assert.ok(!/<b>-/.test(html(a, 'heroBoxes')), '부호는 따로 매달아야 숫자가 상자 가운데에 옴');
  assert.ok(new RegExp(`>${name}<.*>지출<`).test(html(a, 'heroBoxes')), html(a, 'heroBoxes'));
  assert.ok(!/잔액/.test(html(a, 'heroBoxes')), '통장 잔액은 거래 화면에만');
  assert.strictEqual(big(a), budget - spent, '큰 숫자 = 예산 - 지출');
  return [budget, spent];
};

t('홈 하루: 큰 금액은 남은 돈, 상자는 일 예산과 지출 둘', () => {
  const a = app({}, [row(20, 17100, '초밥집', '19')]);
  assert.strictEqual(sums(a, '일 예산')[1], 17100);
});

t('홈 주간과 월간: 큰 금액은 남은 돈, 상자 이름은 주 예산과 월 예산', () => {
  const a = app();
  for (const [period, name, spent] of [['week', '주 예산', 6000], ['month', '월 예산', 28000]]) {
    a.fn.pickPeriod(period);
    assert.strictEqual(sums(a, name)[1], spent);
  }
});

t('날짜 밀기: 지난 날의 예산은 그날 아침에 본 값과 같음', () => {
  const kbAt = { 14: 475000, 18: 472000, 19: 454900 };
  const at = (day, known) => {
    let kb = 500000;
    const rows = [row(80, 1000, '가게', '01', { bank: 'kakao', balance: 300000 }), ...CATS.map((c, i) => row(i + 1, (7 - i) * 1000, `가게${i}`, `1${i}`, { balance: (kb -= (7 - i) * 1000) })), row(20, 17100, '초밥집', '19', { balance: 454900 })];
    const a = makeApp({ now: `2026-12-${day}T23:00:00+09:00` });
    a.set({ S: { budget: 1000000, budgetStart: '2026-11-25', budgetEnd: '2026-12-24', txSince: '2026-11-20', ...(known ? { balances: { kakao: 300000, kb: kbAt[day] }, balanceTxId: { kakao: 80, kb: 1 }, balanceAt: { kakao: 'x', kb: 'x' } } : {}) },
      TX: { rows: rows.filter((r) => r.at.slice(8, 10) <= day) } });
    a.fn.render();
    return a;
  };
  for (const known of [false, true]) {
    const now = at('19', known);
    for (const [n, day] of [[-1, '18'], [-5, '14']]) {
      now.fn.goHome(n);
      assert.deepStrictEqual(sums(now, '일 예산'), sums(at(day, known), '일 예산'), `12/${day} 잔액 ${known}`);
      assert.strictEqual(now.el('paceName').textContent, `12월 ${day}일 예산 소진`);
    }
  }
  const now = app();
  now.fn.goHome(3);
  assert.strictEqual(now.el('paceName').textContent, '오늘 예산 소진', '앞날로는 못 감');
});

t('날짜 밀기: 월급으로 새 주기가 시작돼도 지난 날, 주, 달은 그때 본 값 그대로', () => {
  let kb = 900000;
  const rows = [row(1, 1000, '가게', '01', { bank: 'kakao', balance: 300000, at: '2026-11-24T12:00:00+09:00' }), row(2, 1000, '가게', '01', { balance: 900000, at: '2026-11-24T13:00:00+09:00' })];
  for (let i = 0; i < 29; i++) {
    const day = new Date(Date.UTC(2026, 10, 25 + i)).toISOString().slice(0, 10), out = i === 6 ? 450000 : 5000 + i * 700;
    kb -= out;
    rows.push(row(10 + i, out, i === 6 ? '집주인' : '가게', '', { balance: kb, at: `${day}T12:00:00+09:00` }));
  }
  rows.push(row(90, 2500000, '오피엠에스', '', { bank: 'kakao', type: 'in', balance: 2800000, at: '2026-12-24T09:00:00+09:00' }));
  const at = (iso, budget) => {
    const a = makeApp({ now: iso });
    a.set({ S: { budget, budgetStart: '2026-11-25', budgetEnd: '2026-12-23', txSince: '2026-11-20', payDay: 25, salaryMonth: '2026-11', payer: '오피엠에스',
      fixed: [{ id: 'a', name: '월세', amount: 450000, type: 'expense', paid: true, paidDate: '2026-12-01', txId: 16, actual: 450000 }, { id: 'b', name: '보험', amount: 68000, type: 'expense', paid: false, paidDate: '' }] },
      TX: { rows: rows.filter((r) => Date.parse(r.at) <= Date.parse(iso)) } });
    a.fn.applyTxToState(null);
    return a;
  };
  for (const budget of [900000, 1200000]) {
    const now = at('2026-12-24T12:00:00+09:00', budget), nums = (v) => [v.budget, v.spent];
    assert.strictEqual(now.S.budgetStart, '2026-12-24');
    assert.strictEqual(now.S.cycles.at(-1).due, '2026-12-23', '그때 정해 둔 월급 전날을 남겨 둠');
    const same = (period, n, iso) => {
      const then = at(iso, budget);
      then.fn.pickPeriod(period); now.fn.pickPeriod(period);
      assert.deepStrictEqual(nums(now.fn.homeView(n)), nums(then.fn.homeView(0)), `${period} ${iso.slice(0, 10)} 장부 ${budget}`);
      assert.ok(now.fn.homeView(n).budget > 0);
    };
    same('day', -1, '2026-12-23T23:00:00+09:00');
    same('day', -9, '2026-12-15T23:00:00+09:00');
    same('week', -1, '2026-12-20T23:00:00+09:00');
    same('month', -1, '2026-12-23T23:00:00+09:00');
  }
});

t('날짜 밀기: 잔액 기록이 없는 지난 주기는 그 주기 예산을 남은 날로 나눔', () => {
  const S = { budgetStart: '2026-12-15', budgetEnd: '2027-01-14', txSince: '2026-12-01', cycles: [{ start: '2026-12-05', end: '2026-12-14', effective: 100000, spent: 25000 }] };
  const a = app(S);
  assert.strictEqual(a.fn.homeReach(), -14);
  a.fn.goHome(-9);
  assert.deepStrictEqual(sums(a, '일 예산'), [7142, 7000], '12/10 = 100,000 / 예정된 월급 전날까지 14일');
  a.fn.goHome(-8);
  assert.deepStrictEqual(sums(a, '일 예산'), [7153, 6000], '12/11 = 93,000 / 13일');
});

t('날짜 밀기: 월간은 저장된 주기, 카테고리는 거래가 남아 있는 주기까지만', () => {
  const S = { cycles: [{ start: '2026-07-25', end: '2026-08-24', effective: 500000, spent: 400000 }, { start: '2026-10-25', end: '2026-11-24', effective: 640000, spent: 598400 }], txSince: '2026-10-01' };
  const a = app(S);
  a.fn.pickPeriod('month');
  a.fn.goHome(-1);
  assert.deepStrictEqual(sums(a, '월 예산'), [640000, 598400]);
  assert.deepStrictEqual([a.el('paceName').textContent, a.el('paceDay').textContent], ['11월 예산 소진', '31일']);
  a.fn.goHome(-9);
  assert.strictEqual(sums(a, '월 예산')[1], 400000);
  a.fn.pickHomeTab('cat');
  assert.strictEqual(sums(a, '월 예산')[1], 598400, '8월 거래는 기기에 없어 11월까지만');
});

t('날짜 밀기: 주를 옮기면 요일별 막대도 그 주, 기간을 바꾸면 오늘로', () => {
  const a = app();
  a.fn.pickHomeTab('week');
  a.fn.goHome(-1);
  assert.ok(html(a, 'wk2Bars').includes('목 7,000원'), html(a, 'wk2Bars').slice(0, 300));
  a.fn.pickPeriod('day');
  assert.strictEqual(a.el('paceName').textContent, '오늘 예산 소진');
});

t('날짜 줄: 하루는 요일과 날짜, 월간은 주기가 끝나는 달이 가운데', () => {
  const a = app();
  assert.deepStrictEqual(cells(a), ['목 17', '금 18', '토 19*', '일 20', '월 21']);
  a.fn.pickPeriod('month');
  assert.deepStrictEqual(cells(a), ['10월', '11월', '12월*', '1월', '2월']);
});

t('날짜 줄 주간: 주차는 그 주 목요일이 든 달 기준', () => {
  const a = app();
  a.fn.pickPeriod('week');
  assert.deepStrictEqual(cells(a), ['1주차', '2주차', '3주차*', '4주차', '5주차']);
  const b = app({ budgetStart: '2026-12-25', budgetEnd: '2027-01-24' }, [], '2027-01-01T12:00:00+09:00');
  b.fn.pickPeriod('week');
  assert.deepStrictEqual(cells(b), ['3주차', '4주차', '5주차*', '1주차', '2주차'], '2027-01-01(금)이 든 주의 목요일은 12/31');
});

t('소진 카드 하루: 내일 예산은 다음 날 아침에 보는 일 예산과 같음', () => {
  const bank = { balances: { kakao: 300000, kb: 454900 }, balanceTxId: { kakao: 80, kb: 20 }, balanceAt: { kakao: 'x', kb: 'x' }, fixed: [{ id: 'b', name: '보험', amount: 68000, type: 'expense', paid: false, paidDate: '' }] };
  const extra = [row(80, 1000, '가게', '01', { bank: 'kakao', balance: 300000 }), row(20, 17100, '초밥집', '19', { balance: 454900 })];
  for (const [S, rows, tomorrow] of [[{}, [row(20, 17100, '초밥집', '19')], 190980], [{}, extra, 150980], [bank, extra, 137380]]) {
    const a = app(S, rows), next = app(S, rows, '2026-12-20T07:00:00+09:00');
    assert.strictEqual(a.el('paceDay').textContent, `내일 예산 ${tomorrow.toLocaleString('ko-KR')}원`);
    assert.strictEqual(sums(next, '일 예산')[0], tomorrow);
  }
});

t('소진 카드 하루: 지난 날은 다음 날 예산, 월급 전날과 월급이 늦을 때는 안내', () => {
  const a = app({}, [row(20, 17100, '초밥집', '19')]), today = sums(a, '일 예산')[0];
  a.fn.goHome(-1);
  assert.strictEqual(a.el('paceDay').textContent, `다음 날 예산 ${today.toLocaleString('ko-KR')}원`);
  assert.strictEqual(app({}, [], '2026-12-24T12:00:00+09:00').el('paceDay').textContent, '내일 월급날');
  assert.strictEqual(app({}, [], '2026-12-26T12:00:00+09:00').el('paceDay').textContent, '월급이 들어오면 새 예산');
  const b = app({ budgetStart: '2026-12-15', budgetEnd: '2027-01-14', txSince: '2026-12-01', cycles: [{ start: '2026-12-05', end: '2026-12-14', effective: 100000, spent: 25000 }] });
  b.fn.goHome(-5);
  assert.strictEqual(b.el('paceDay').textContent, '다음 날 월급날');
});

t('소진 카드: 날짜보다 느리면 양호', () => {
  const a = app();
  a.fn.pickPeriod('month');
  assert.strictEqual(a.el('paceState').textContent, '양호');
  assert.strictEqual(a.el('paceDay').textContent, '30일 중 25일째');
  assert.strictEqual(a.el('paceOver').style.width, '0%');
});

t('소진 카드: 날짜보다 빠르면 초과, 눈금부터 넘은 만큼만 빨강', () => {
  const a = app({ budget: 140000 }, [row(20, 100000, '큰가게', '19')]);
  a.fn.pickPeriod('month');
  assert.strictEqual(a.el('paceState').textContent, '초과');
  assert.strictEqual(a.el('pacePct').textContent, '91%');
  assert.ok(a.el('paceCard').classList.contains('over'));
  assert.strictEqual(parseFloat(a.el('paceFill').style.width).toFixed(1), '83.3');
  assert.strictEqual(parseFloat(a.el('paceOver').style.width).toFixed(1), '8.1');
});

t('소진 카드: 예산을 넘겨도 막대가 칸을 벗어나지 않음', () => {
  const a = app({ budget: 64000 }, [row(20, 100000, '큰가게', '19')]);
  a.fn.pickPeriod('month');
  assert.strictEqual(a.el('pacePct').textContent, '200%');
  const w = parseFloat(a.el('paceFill').style.width) + parseFloat(a.el('paceOver').style.width);
  assert.ok(Math.abs(w - 100) < 0.01, String(w));
});

t('소진 카드 주간: 주 중간에 주기가 시작되면 남은 날만 셈', () => {
  const a = app({ budgetStart: '2026-12-17', budgetEnd: '2027-01-16' });
  a.fn.pickPeriod('week');
  assert.strictEqual(a.el('paceDay').textContent, '4일 중 3일째');
});

t('예산이 시작되기 전: 금액 대신 안내', () => {
  const a = app({ budgetStart: '', budgetEnd: '' });
  assert.ok(html(a, 'heroAmt').includes('—') && !html(a, 'heroAmt').includes('원'));
  assert.strictEqual(a.el('paceName').textContent, '월급이 들어오면 예산이 시작돼요');
  assert.ok(!/NaN|undefined/.test(html(a, 'heroBoxes') + html(a, 'dayRow') + a.el('paceDay').textContent));
});

t('탭: 요일별은 주간, 카테고리는 월간으로 바뀌고, 기간을 누르면 소진 속도로', () => {
  const a = app();
  a.fn.pickHomeTab('week');
  assert.ok(shown(a, 'weekCard') && !shown(a, 'paceCard') && cells(a).includes('3주차*'));
  a.fn.pickHomeTab('cat');
  assert.ok(shown(a, 'catCard') && !shown(a, 'weekCard') && cells(a).includes('12월*'));
  a.fn.pickPeriod('day');
  assert.ok(shown(a, 'paceCard') && !shown(a, 'catCard') && cells(a).includes('토 19*'));
});

t('홈 카테고리: 많은 순 5개, 분류마다 아이콘, 직접 만든 분류는 기타 아이콘', () => {
  const a = app({ customCats: ['키보드'], txCat: { ...Object.fromEntries(CATS.map((c, i) => [i + 1, c])), 1: '키보드' } });
  assert.deepStrictEqual(names(html(a, 'catCard')), ['키보드', '식비', '쇼핑', '기타', '옷']);
  const icons = [...html(a, 'catCard').matchAll(/href="#(ct-\d+)"/g)].map((m) => m[1]);
  assert.strictEqual(icons.length, 5);
  assert.strictEqual(icons[0], icons[3]);
  assert.notStrictEqual(icons[1], icons[2]);
});

t('나갈 예정: 안 나간 고정지출만, 없으면 칸이 빔', () => {
  const f = (id, name, amount, o) => ({ id, name, amount, type: 'expense', paid: false, paidDate: '', ...o });
  const a = app({ fixed: [f('a', '월세', 450000, { paid: true, paidDate: '2026-12-01' }), f('b', '보험', 68000), f('c', '중고 판매', 120000, { type: 'income' })] });
  assert.ok(html(a, 'dueCard').includes('보험'));
  assert.deepStrictEqual(html(a, 'dueCard').match(/[-+]?[\d,]+원/g), ['-68,000원', '-68,000원'], '합계와 줄 모두 나갈 돈이라 -');
  assert.ok(!/월세|중고/.test(html(a, 'dueCard')));
  assert.strictEqual(html(app(), 'dueCard'), '');
});

t('지출 분석: 많은 순 5개와 그 밖 2개, 누르면 나머지가 펴지고 접기로 되돌림', () => {
  const a = app();
  a.fn.openCats();
  assert.ok(shown(a, 'tab-cats') && !shown(a, 'tab-home') && a.el('nav-home').classList.contains('active'));
  assert.deepStrictEqual(names(html(a, 'catFull')).slice(0, 6), ['배달', '식비', '쇼핑', '기타', '옷', '그 밖 2개']);
  assert.ok(html(a, 'catFull').includes('11%') && html(a, 'catFull').includes('3,000원'), '2,000 + 1,000 = 3,000원, 28,000원의 11%');
  a.fn.toggleRest();
  assert.ok(!a.el('catLess').classList.contains('on') && a.el('catMore').classList.contains('on'));
  a.fn.toggleRest();
  assert.ok(a.el('catLess').classList.contains('on') && !a.el('catMore').classList.contains('on'));
});

t('지출 분석: 분류를 누르면 그 거래만 펴지고, 하나만 열림', () => {
  const a = app();
  a.fn.openCats();
  a.fn.selCat('배달');
  assert.ok(a.el('cat-0').classList.contains('on'));
  a.fn.selCat('식비');
  assert.ok(!a.el('cat-0').classList.contains('on') && a.el('cat-1').classList.contains('on'));
  a.fn.selCat('식비');
  assert.ok(!a.el('cat-1').classList.contains('on'));
  const block = (i) => html(a, 'catFull').split('id="cat-')[i + 1];
  assert.ok(block(0).includes('openTxSheet(1)') && !block(0).includes('openTxSheet(2)') && block(6).includes('openTxSheet(7)'));
  assert.ok(block(0).includes('<span class="s">12/10 12:00</span>') && !/은행|뱅크/.test(html(a, 'catFull')), '거래에는 날짜와 시간만');
});

t('나갈 예정: 홈과 고정지출 모두 날짜 뒤에 예정', () => {
  const f = { id: 'b', name: '테니스', amount: 68000, type: 'expense', paid: false, paidDate: '' };
  const a = app({ fixed: [f], fixedPaidLog: [{ name: '테니스', type: 'expense', amount: 68000, paidDate: '2026-11-29' }] });
  for (const id of ['dueCard', 'fxList']) assert.ok(html(a, id).includes('<span class="s">12/29 예정</span>'), html(a, id));
});

t('지출 분석: 열어 둔 분류는 다시 그려도 열려 있음', () => {
  const a = app();
  a.fn.openCats(); a.fn.toggleRest(); a.fn.selCat('병원'); a.fn.render();
  assert.ok(/class="acc on" id="cat-6"/.test(html(a, 'catFull')) && /class="acc on" id="catMore"/.test(html(a, 'catFull')));
});

t('지출 분석을 다시 열면 접힌 채 지금 달부터', () => {
  const a = app();
  a.fn.openCats(); a.fn.toggleRest(); a.fn.selectCatPeriod('previous');
  assert.ok(html(a, 'catFull').includes('아직 지출이 없어요'));
  a.fn.openCats();
  assert.ok(html(a, 'catFull').includes('배달') && !/class="acc on" id="catMore"/.test(html(a, 'catFull')));
});

t('카테고리가 5개 이하면 그 밖 줄이 없음', () => {
  const a = app({ txCat: Object.fromEntries(CATS.map((c, i) => [i + 1, CATS[i % 3]])) });
  a.fn.openCats();
  assert.deepStrictEqual(names(html(a, 'catFull')), ['배달', '식비', '쇼핑']);
});

t('거래: 큰 금액은 그 달 지출, 달을 바꾸면 기간과 금액이 따라감', () => {
  const a = app({ cycles: [{ start: '2026-10-25', end: '2026-11-24', spent: 612400 }] });
  assert.ok(html(a, 'txAmt').includes('28,000'));
  assert.strictEqual(a.el('txRange').textContent, '11/25~12/19');
  a.fn.selectTxPeriod('previous');
  assert.ok(html(a, 'txAmt').includes('612,400'));
  assert.strictEqual(a.el('txRange').textContent, '10/25~11/24');
  assert.ok(/12월.*11월/.test(html(a, 'txPeriodBar')), '지금 달이 왼쪽');
});

t('큰 금액: 백만 원부터 작은 글자', () => {
  const a = app({ cycles: [{ start: '2026-10-25', end: '2026-11-24', spent: 1250000 }] });
  assert.ok(!a.el('txAmt').classList.contains('m'));
  a.fn.selectTxPeriod('previous');
  assert.ok(a.el('txAmt').classList.contains('m'));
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
  assert.ok(html(a, 'txmChips').includes('더 보기') && shown(a, 'txModal'));
});

t('고정지출: 총 고정지출과 나간 돈, 실제로 나간 금액으로 셈', () => {
  const f = (id, name, amount, o) => ({ id, name, amount, type: 'expense', paid: false, paidDate: '', ...o });
  const a = app({ fixed: [f('a', '복싱', 100000, { paid: true, paidDate: '2026-12-01', txId: 99, actual: 96500 }), f('b', '보험', 68000), f('c', '중고 판매', 120000, { type: 'income' })] });
  assert.ok(html(a, 'fxAmtBig').includes('68,000'));
  assert.ok(html(a, 'fxSummary').includes('총 고정지출') && html(a, 'fxSummary').includes('나간 돈'));
  assert.deepStrictEqual(wons(html(a, 'fxSummary')), [164500, 96500]);
  const l = html(a, 'fxList');
  assert.ok(l.indexOf('나갈 예정') < l.indexOf('들어올 예정') && l.indexOf('들어올 예정') < l.indexOf('나감') && l.includes('+120,000원'));
  assert.deepStrictEqual(l.match(/[-+]?[\d,]+원/g), ['-68,000원', '+120,000원', '96,500원'], '나갈 예정만 -, 이미 나간 것은 그대로');
  a.fn.openFixed('b');
  assert.strictEqual(a.el('sheetTitle').textContent, '보험');
  assert.ok(html(a, 'sheetBody').includes('고정지출에서 빼기') && !html(a, 'sheetBody').includes('빠져나간 날'));
});

t('알림 화면: 먼저 볼 것, 확인할 것, 알아 둘 것으로 나누고 설정 메뉴에 속함', () => {
  const a = app({}, [row(20, 12500, '초밥집', '19', { needs_review: true })]);
  a.fn.updateSyncBadge('error');
  a.fn.showTab('notices');
  const h = html(a, 'noticeList'), at = (x) => h.indexOf(x);
  const order = ['먼저 볼 것', '저장이 안 되고 있어요', '확인할 것', '확인이 필요한 거래 1건', '알아 둘 것', '폰 상태를 아직 몰라요'].map(at);
  assert.ok(order[0] >= 0 && order.every((v, i) => !i || v > order[i - 1]), order.join());
  assert.ok(shown(a, 'tab-notices') && a.el('nav-settings').classList.contains('active'));
});

t('알림이 없으면 안내 한 줄', () => {
  const a = app({ txReadSecret: '' });
  a.fn.showTab('notices');
  assert.ok(html(a, 'noticeList').includes('확인할 알림이 없어요') && !html(a, 'noticeList').includes('먼저 볼 것'));
});

t('회사명 창: 지금 이름을 글자 그대로 보여 주고, 고치면 설정 줄이 바뀜', () => {
  const a = app({ payer: '"가짜"<회사>' });
  a.fn.openPayer();
  assert.strictEqual(a.el('sheetTitle').textContent, '회사명');
  assert.ok(html(a, 'sheetBody').includes('value="&quot;가짜&quot;&lt;회사&gt;"'), html(a, 'sheetBody'));
  a.fn.setPayer('새회사');
  assert.strictEqual(a.el('sPayer').textContent, '새회사');
});

t('거래 통장 상자: 합계와 은행별 잔액, 한 곳이라도 모르면 합계도 모름', () => {
  const at = '2026-12-19T09:00:00+09:00', know = { balances: { kakao: 104000, kb: 156000 }, balanceTxId: { kakao: 1, kb: 2 }, balanceAt: { kakao: at, kb: at } };
  const read = (S) => { const a = app(S); a.fn.showTab('capture'); return html(a, 'accBal').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); };
  assert.strictEqual(read(know), '통장 합계 260,000원 카카오뱅크 104,000원 국민은행 156,000원');
  assert.strictEqual(read({ ...know, balanceTxId: { kb: 2 }, balanceAt: { kb: at } }), '통장 합계 — 카카오뱅크 — 국민은행 156,000원');
  assert.strictEqual(read({ ...know, balanceEst: { kb: true } }), '통장 합계 추정 260,000원 카카오뱅크 104,000원 국민은행 추정 156,000원');
});

console.log(`통과 ${ok}개`);
