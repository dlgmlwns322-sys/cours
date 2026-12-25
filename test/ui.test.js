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

const big = (a) => (a.el('heroName').textContent === '초과 금액' ? -1 : 1) * Number(html(a, 'heroAmt').match(/<b>([\d,]+)</)[1].replace(/,/g, ''));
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

t('홈 큰 금액 이름: 남으면 남은 금액, 넘기면 초과 금액이고 - 는 없음', () => {
  assert.strictEqual(app().el('heroName').textContent, '남은 금액');
  const a = app({}, [row(20, 900000, '가전', '19')]);
  assert.strictEqual(a.el('heroName').textContent, '초과 금액');
  assert.ok(sums(a, '일 예산')[1] === 900000 && !html(a, 'heroAmt').includes('-'));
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

t('지출 예정: 안 나간 고정지출만, 없으면 칸이 빔', () => {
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

t('지출 예정: 홈과 고정지출 모두 날짜 뒤에 예정', () => {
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
  a.fn.openCats(); a.fn.toggleRest(); a.fn.selectCatPeriod(1);
  assert.ok(html(a, 'catFull').includes('아직 지출이 없어요'));
  a.fn.openCats();
  assert.ok(html(a, 'catFull').includes('배달') && !/class="acc on" id="catMore"/.test(html(a, 'catFull')));
});

t('카테고리가 5개 이하면 그 밖 줄이 없음', () => {
  const a = app({ txCat: Object.fromEntries(CATS.map((c, i) => [i + 1, CATS[i % 3]])) });
  a.fn.openCats();
  assert.deepStrictEqual(names(html(a, 'catFull')), ['배달', '식비', '쇼핑']);
});

const text = (a, id) => html(a, id).replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const months = (a, id) => [...html(a, id).matchAll(/class="(on)?"[^>]*>([^<]+)</g)].map((m) => m[2] + (m[1] ? '*' : ''));
const CYCLES = [{ start: '2026-08-25', end: '2026-09-24', spent: 1 }, { start: '2026-09-25', end: '2026-10-24', spent: 0 }, { start: '2026-10-25', end: '2026-11-24', spent: 612400 }];

t('거래 합계 카드: 기간, 지출 합계, 계좌 잔액.달을 바꾸면 그 달 지출만', () => {
  const a = app({ cycles: CYCLES });
  assert.deepStrictEqual(months(a, 'txMonths'), ['12월*', '11월', '10월'], '지금 달이 왼쪽, 최근 세 달까지');
  assert.strictEqual(text(a, 'txSum'), '11/25~12/24 지출 합계 -28,000원 계좌 잔액 — 카카오뱅크 — 국민은행 —');
  a.fn.selectTxPeriod(1);
  assert.deepStrictEqual(months(a, 'txMonths'), ['12월', '11월*', '10월']);
  assert.strictEqual(text(a, 'txSum'), '10/25~11/24 지출 합계 -612,400원');
  a.fn.selectTxPeriod(2);
  assert.strictEqual(text(a, 'txSum'), '09/25~10/24 지출 합계 0원', '0원이면 부호 없음');
});

t('달 토글: 지난 달이 없으면 숨기고, 월급이 늦으면 기간이 오늘까지', () => {
  const a = app({ cycles: [] }, [], '2026-12-27T12:00:00+09:00');
  assert.ok(!shown(a, 'txMonths') && !shown(a, 'fxMonths'));
  assert.ok(text(a, 'txSum').startsWith('11/25~12/27'), text(a, 'txSum'));
  const b = app({ budgetStart: '', budgetEnd: '', cycles: [] });
  assert.ok(text(b, 'txSum').startsWith('지출 합계 —') && !/NaN|undefined/.test(text(b, 'txSum') + text(b, 'fxSum')));
});

t('거래: 고른 달이 되돌려져 사라지면 남은 달을 보여 줌', () => {
  const a = app({ cycles: CYCLES });
  a.fn.selectTxPeriod(2);
  a.S.cycles = CYCLES.slice(2); a.fn.render();
  assert.deepStrictEqual(months(a, 'txMonths'), ['12월', '11월*']);
});

t('큰 금액: 백만 원부터 작은 글자', () => {
  const a = app({ cycles: [{ start: '2026-10-25', end: '2026-11-24', spent: 1250000 }] });
  assert.ok(!a.el('catAmt').classList.contains('m'));
  a.fn.selectCatPeriod(1);
  assert.ok(a.el('catAmt').classList.contains('m'));
});

t('내 계좌 이동 줄만 이름과 금액이 회색', () => {
  const a = app({}, [row(20, 39900, '가게0', '19', { type: 'in' }), row(21, 200000, '홍길동', '19', { type: 'in' }), row(22, 200000, '홍길동', '19', { bank: 'kakao' })]);
  const moved = html(a, 'txList').split('<div class="tx-row').slice(1).filter((x) => x.startsWith(' move"'));
  assert.ok(moved.length === 2 && moved.every((x) => x.includes('홍길동')), String(moved.length));
  const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(css.includes('.move .nm,.move .amt{color:var(--sub);}'));
});

t('금액 색: 들어온 돈만 파랑, 내 계좌 이동과 나간 돈은 파랑 아님', () => {
  const a = app({}, [row(20, 39900, '가게0', '19', { type: 'in', method: '승인취소' }), row(21, 200000, '홍길동', '19', { type: 'in' }), row(22, 200000, '홍길동', '19', { bank: 'kakao' })]);
  const h = html(a, 'txList');
  assert.ok(h.includes('<span class="r amt in">+39,900원</span>'), h.slice(0, 900));
  assert.ok(h.includes('<span class="r amt">+200,000원</span>') && h.includes('<span class="r amt">-200,000원</span>'), '이동은 색 없음');
  assert.ok(!/class="r amt in">-/.test(h));
  a.fn.openTxSheet(20); assert.ok(a.el('txmAmt').classList.contains('in'));
  a.fn.openTxSheet(21); assert.ok(!a.el('txmAmt').classList.contains('in'));
  a.fn.openTxSheet(1); assert.ok(!a.el('txmAmt').classList.contains('in'));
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

const fx = (id, name, amount, o) => ({ id, name, amount, type: 'expense', paid: false, paidDate: '', ...o });
const FIXED = () => [fx('a', '복싱', 100000, { paid: true, paidDate: '2026-12-01', txId: 99, actual: 96500 }), fx('b', '보험', 68000), fx('c', '중고 판매', 120000, { type: 'income' }), fx('d', '월세', 450000, { paid: true, paidDate: '2026-11-26' })];

t('고정지출: 합계 카드는 실제로 나간 금액으로 셈, 나간 돈은 모두 -', () => {
  const a = app({ fixed: FIXED() });
  assert.strictEqual(text(a, 'fxSum'), '11/25~12/24 지출 예정 -68,000원 총 고정지출 -614,500원 나간 돈 -546,500원');
  assert.strictEqual(text(a, 'fxList').replace(/수정하기 빼기 /g, '').replace(/ 수정하기 빼기$/, ''), '지출 예정 보험 -68,000원 들어올 예정 중고 판매 +120,000원 나감 월세 11/26 -450,000원 복싱 12/01 -96,500원');
  assert.ok(html(a, 'fxList').includes('class="r amt in">+120,000원') && shown(a, 'fxAdd'));
});

t('고정지출 지난달: 나간 항목과 날짜만, 체크와 버튼과 항목 추가 없음', () => {
  const log = [{ name: '월세', type: 'expense', amount: 450000, paidDate: '2026-10-26' }, { name: '보험', type: 'expense', amount: 70000, actual: 68000, txId: 5, paidDate: '2026-11-20' },
    { name: '중고 판매', type: 'income', amount: 30000, paidDate: '2026-11-02' }, { name: '옛것', type: 'expense', amount: 1000, paidDate: '2026-10-24' }];
  const a = app({ fixed: FIXED(), fixedPaidLog: log, cycles: CYCLES });
  a.fn.selectFxPeriod(1);
  assert.deepStrictEqual(months(a, 'fxMonths'), ['12월', '11월*', '10월']);
  assert.strictEqual(text(a, 'fxSum'), '10/25~11/24 나간 돈 -518,000원');
  assert.strictEqual(text(a, 'fxList'), '나감 월세 10/26 -450,000원 보험 11/20 -68,000원 들어옴 중고 판매 11/02 +30,000원');
  assert.ok(!/<button|onclick/.test(html(a, 'fxList')) && !shown(a, 'fxAdd'));
  assert.deepStrictEqual(months(a, 'txMonths')[0], '12월*', '거래 화면의 달은 따로');
  a.S.fixedPaidLog = []; a.fn.render();
  assert.strictEqual(text(a, 'fxList'), '나간 고정지출이 없어요');
  a.fn.selectFxPeriod(0);
  assert.ok(shown(a, 'fxAdd'));
});

t('고정지출 항목: 누르면 그 줄 아래만 펼쳐지고 다시 누르면 접힘, 다시 그려도 그대로', () => {
  const a = app({ fixed: FIXED() });
  const open = () => [0, 1, 2, 3].filter((i) => a.el(`fx-${i}`).classList.contains('on'));
  a.fn.selFx('d'); assert.deepStrictEqual(open(), [2]);
  a.fn.selFx('a'); assert.deepStrictEqual(open(), [3], '하나만 열림');
  a.fn.render();
  assert.ok(/class="acc on" id="fx-3"/.test(html(a, 'fxList')) && (html(a, 'fxList').match(/class="acc on"/g) || []).length === 1);
  a.fn.selFx('a'); assert.deepStrictEqual(open(), []);
  a.fn.selFx('d'); a.fn.delFixed('d');
  assert.ok(!html(a, 'fxList').includes('월세') && !html(a, 'fxList').includes('acc on'));
});

t('고정지출 수정 창: 직접 체크한 것만 달력, 실제 금액이 다르면 한 줄', () => {
  const a = app({ fixed: [...FIXED(), fx('e', '"가짜"<b>', 5000)] });
  const body = () => html(a, 'sheetBody');
  a.fn.openEditFixed('d');
  assert.strictEqual(a.el('sheetTitle').textContent, '고정지출 수정');
  assert.ok(body().includes('value="450,000"') && body().includes('value="월세"') && body().includes('저장하기') && !/빼기|실제로/.test(body()));
  assert.ok(html(a, 'fxCal').includes('2026년 11월') && /class="on"[^>]*>26</.test(html(a, 'fxCal')));
  a.fn.openEditFixed('a');
  assert.ok(!body().includes('fxCal') && /실제로 나간 금액<span class="r v">96,500원/.test(body()), '은행 알림으로 체크된 것은 날짜를 못 바꿈');
  a.fn.openEditFixed('b');
  assert.ok(!body().includes('fxCal') && !body().includes('실제로'));
  a.fn.openEditFixed('e');
  assert.ok(body().includes('value="&quot;가짜&quot;&lt;b&gt;"'), body());
});

t('알림의 두 칸 버튼과 펼침 버튼: 토글과 같은 테두리', () => {
  const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(/\.nt-act\{[^}]*border:1px solid var\(--tab-line\)/.test(css));
  assert.ok(html(app({ fixed: FIXED() }), 'fxList').includes('class="nt-act"'));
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
  const read = (S) => { const a = app(S); a.fn.showTab('capture'); return text(a, 'txSum').replace(/^.*?(?=계좌 잔액)/, ''); };
  assert.strictEqual(read(know), '계좌 잔액 260,000원 카카오뱅크 104,000원 국민은행 156,000원');
  assert.strictEqual(read({ ...know, balanceTxId: { kb: 2 }, balanceAt: { kb: at } }), '계좌 잔액 — 카카오뱅크 — 국민은행 156,000원');
  assert.strictEqual(read({ ...know, balanceEst: { kb: true } }), '계좌 잔액 추정 260,000원 카카오뱅크 104,000원 국민은행 추정 156,000원');
});

console.log(`통과 ${ok}개`);
