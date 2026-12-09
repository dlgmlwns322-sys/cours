const assert = require('assert');
const app = require('./app')({ now: '2026-10-24T12:00:00+09:00' });
const rows = [];
let id = 0;
const bal = { kakao: 5e6, kb: 5e6 };
for (let d = 0; d < 100; d++) {
  for (let k = 0; k < 10; k++) {
    const bank = k % 2 ? 'kakao' : 'kb', out = k % 5 !== 0, amt = 1000 + k * 100;
    bal[bank] += out ? -amt : amt;
    rows.push({ id: ++id, bank, type: out ? 'out' : 'in', amount: amt, balance: bal[bank], counterparty: '가게' + k, at: new Date(Date.UTC(2026, 6, 17 + d, 1 + k)).toISOString() });
  }
}
app.set({ S: { budget: 1e6, budgetStart: '2026-09-25', budgetEnd: '2026-10-24', txSince: '2026-07-18', fixed: [], balances: {}, ownerNames: '홍길동' }, TX: { rows } });
const t0 = Date.now();
const a = app.fn.totSpent(), b = app.fn.getTodayBudget(), c = app.fn.getWeeklySpent();
const ms = Date.now() - t0;
console.log('1000건: totSpent', a, 'todayBudget', b, 'week', c && c.spent, '→', ms, 'ms');
assert.ok(ms < 2000, `RULE 1000건 계산이 ${ms}ms — 2초 넘음`);
