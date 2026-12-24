const assert = require('assert');
const makeApp = require('./app');
let ok = 0; const t = (n, f) => { f(); ok++; console.log('ok -', n); };

const row = (o) => ({ id: 1, bank: 'kakao', type: 'out', amount: 17000, balance: 100000, counterparty: 'NETFLIX.COM', method: '출금', at: '2026-12-15T10:00:00+09:00', ...o });
const item = (o) => ({ id: 'a', name: '넷플릭스', amount: 17000, type: 'expense', paid: false, paidDate: '', ...o });
function app(S, rows = [], opt = {}) {
  const a = makeApp({ now: '2026-12-19T12:00:00+09:00', ...opt });
  a.set({ S: { budget: 1000000, budgetStart: '2026-11-25', budgetEnd: '2026-12-24', txSince: '2026-11-20', ...S }, TX: { rows } });
  return a;
}

t('출금 맞아요? 에 맞다고 하면 그 출금 이름을 기억', () => {
  const a = app({ fixed: [item()] }, [row()]);
  a.fn.confirmFixed('a', 1, true);
  assert.strictEqual(a.S.fixed[0].kw, 'NETFLIX.COM');
});

t('아니라고 하면 기억하지 않음', () => {
  const a = app({ fixed: [item()] }, [row()]);
  a.fn.confirmFixed('a', 1, false);
  assert.ok(!a.S.fixed[0].kw);
});

t('직접 체크해 출금과 연결해도 이름을 기억하고, 체크를 풀면 그 이름을 잊음', () => {
  const a = app({ fixed: [item()] }, [row()]);
  a.fn.toggleFixed('a');
  assert.strictEqual(a.S.fixed[0].txId, 1);
  assert.strictEqual(a.S.fixed[0].kw, 'NETFLIX.COM');
  a.fn.toggleFixed('a');
  assert.ok(!a.S.fixed[0].kw);
});

t('이미 맞는 알림 이름이 있으면 그대로 둠', () => {
  const a = app({ fixed: [item({ kw: 'netflix' })] }, [row()]);
  a.fn.toggleFixed('a');
  assert.strictEqual(a.S.fixed[0].kw, 'netflix');
});

t('예상 날짜: 지난 납부 기록에서 이번 주기에 오는 같은 날', () => {
  const log = [{ name: '넷플릭스', type: 'expense', amount: 17000, paidDate: '2026-10-22' }, { name: '넷플릭스', type: 'expense', amount: 17000, paidDate: '2026-11-22' },
    { name: '적금', type: 'expense', amount: 1, paidDate: '2026-10-31' }];
  const a = app({ fixedPaidLog: log });
  assert.strictEqual(a.fn.fixedExpected(item()), '2026-12-22');
  assert.strictEqual(a.fn.fixedExpected(item({ name: '적금' })), '2026-11-30');
  assert.strictEqual(a.fn.fixedExpected(item({ name: '처음 보는 항목' })), '');
  assert.strictEqual(a.fn.fixedExpected(item({ type: 'income' })), '', '이름이 같아도 입금과 지출은 다른 항목');
});

const edit = (a, id, { name, amount, date }) => {
  a.fn.openEditFixed(id);
  const f = a.S.fixed.find((x) => x.id === id);
  a.el('fxName').value = name ?? f.name; a.el('fxAmt').value = amount ?? String(f.amount);
  if (date) a.fn.pickFxDate(date);
  a.fn.saveFixed();
};

t('고정지출 수정: 저장하기를 눌러야 바뀌고, 오늘 이후와 출금에 연결된 항목의 날짜는 못 바꿈', () => {
  const a = app({ fixed: [item({ paid: true, paidDate: '2026-11-26' }), item({ id: 'b', name: '월세', paid: true, paidDate: '2026-11-27', txId: 9 }), item({ id: 'c', name: '보험' })] });
  a.fn.openEditFixed('a'); a.fn.pickFxDate('2026-12-10');
  assert.strictEqual(a.S.fixed[0].paidDate, '2026-11-26', '고르기만 하면 안 바뀜');
  edit(a, 'a', { date: '2026-12-20' }); assert.strictEqual(a.S.fixed[0].paidDate, '2026-11-26');
  edit(a, 'b', { date: '2026-12-01' }); assert.strictEqual(a.S.fixed[1].paidDate, '2026-11-27');
  edit(a, 'c', { date: '2026-12-01' }); assert.strictEqual(a.S.fixed[2].paidDate, '', '안 나간 항목에 날짜가 생기지 않음');
  edit(a, 'a', { date: '2026-12-19', amount: '18,500', name: ' 넷플 ' });
  assert.deepStrictEqual([a.S.fixed[0].paidDate, a.S.fixed[0].amount, a.S.fixed[0].name], ['2026-12-19', 18500, '넷플']);
  assert.strictEqual(a.saved().fixed[0].amount, 18500);
  assert.ok(a.el('sheetModal').classList.contains('hidden'));
});

t('고정지출 수정: 금액이나 이름이 비면 저장하지 않음', () => {
  const a = app({ fixed: [item()] });
  for (const [o, msg] of [[{ amount: '' }, '금액을 입력해 주세요'], [{ amount: '0' }, '금액을 입력해 주세요'], [{ name: '  ' }, '이름을 입력해 주세요']]) {
    edit(a, 'a', o);
    assert.strictEqual(a.el('toast').textContent, msg);
    assert.deepStrictEqual([a.S.fixed[0].name, a.S.fixed[0].amount], ['넷플릭스', 17000]);
    assert.ok(!a.el('sheetModal').classList.contains('hidden'));
  }
});

t('고정지출 이름을 바꿔도 예상 날짜와 지난 기록이 이어짐, 월급을 되돌려도 같음', () => {
  const log = () => [{ name: '넷플릭스', type: 'expense', amount: 17000, paidDate: '2026-11-22' }, { name: '넷플릭스', type: 'income', amount: 1, paidDate: '2026-11-03' }];
  const a = app({ fixed: [item()], fixedPaidLog: log(), salaryUndo: { fixedPaidLog: log() } });
  edit(a, 'a', { name: '넷플' });
  assert.strictEqual(a.fn.fixedExpected(a.S.fixed[0]), '2026-12-22');
  for (const l of [a.S.fixedPaidLog, a.S.salaryUndo.fixedPaidLog]) assert.deepStrictEqual(l.map((x) => x.name), ['넷플', '넷플릭스'], '입금 쪽 같은 이름은 그대로');
  const b = app({ fixed: [item(), item({ id: 'b' })], fixedPaidLog: log() });
  edit(b, 'a', { name: '넷플' });
  assert.strictEqual(b.S.fixedPaidLog[0].name, '넷플릭스', '같은 이름 항목이 또 있으면 기록은 그대로');
});

t('설정은 고치면 바로 저장', () => {
  const a = app({ payDay: 25, payer: '가짜회사' });
  a.fn.setPayDay(10); assert.strictEqual(a.S.payDay, 10);
  a.fn.setPayDay(32); assert.strictEqual(a.S.payDay, 10);
  a.fn.setPayer(' 새회사 '); assert.strictEqual(a.S.payer, '새회사');
  assert.deepStrictEqual([a.saved().payDay, a.saved().payer], [10, '새회사']);
});

t('폰 자동화 상태: 30시간 넘게 신호가 없으면 멈춤', () => {
  const a = app({ txReadSecret: 'x' });
  const at = Date.parse('2026-12-19T12:00:00+09:00');
  const state = (h) => { a.set({ TX: { rows: [], statusAt: at, status: { heartbeatAt: new Date(at - h * 3600e3).toISOString() } } }); return a.fn.phoneState(); };
  const line = () => { a.fn.render(); return a.el('lastAlerts').innerHTML.split('폰 자동화')[1]; };
  assert.deepStrictEqual(state(2), { text: '정상', bad: false });
  assert.ok(line().startsWith('<span class="r v state">정상'), line());
  assert.strictEqual(state(40).bad, true);
  assert.ok(line().startsWith('<span class="r v state late">멈춘 것 같아요'), line());
  a.set({ TX: { rows: [] } });
  assert.strictEqual(a.fn.phoneState().bad, null);
  assert.ok(line().startsWith('<span class="r v">확인 전'), '모를 때는 점 없음');
});

t('동기화 실패 안내에 설정에 없는 기능을 말하지 않음', () => {
  const a = app({});
  a.fn.updateSyncBadge('error');
  const n = a.fn.computeNotices().find((x) => x.title === '저장이 안 되고 있어요');
  assert.ok(n && n.tab !== 'settings');
  assert.ok(!a.source.includes('클라우드 불러오기로'));
});

console.log(`${ok}개 통과`);
