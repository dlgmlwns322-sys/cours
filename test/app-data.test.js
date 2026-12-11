const assert = require('assert');
let ok = 0; const t = async (n, f) => { await f(); ok++; console.log('ok -', n); };

(async () => {
  const { handleAppData } = await import('../supabase/functions/app-data/handler.js');
  const SECRET = 'read-secret-different';
  const hdr = (h = {}) => ({ get: (k) => h[k.toLowerCase()] ?? null });
  const mk = (reply = { status: 200, body: '[]' }) => {
    const calls = [];
    return { calls, deps: { secret: SECRET, now: '2026-12-11T00:00:00Z', rest: async (path, init) => { calls.push({ path, ...init }); return reply; } } };
  };
  const req = (method, q = '', body = '', h = {}) => ({ method, url: 'https://x/functions/v1/app-data' + q, headers: hdr({ 'x-read-secret': SECRET, origin: 'https://dlgmlwns322-sys.github.io', ...h }), readBody: async () => body });

  await t('사전 요청: 204, PATCH 와 비밀키 헤더 허용', async () => {
    const { deps } = mk();
    const r = await handleAppData(req('OPTIONS'), deps);
    assert.strictEqual(r.status, 204);
    assert.match(r.headers['Access-Control-Allow-Methods'], /PATCH/);
    assert.match(r.headers['Access-Control-Allow-Headers'], /x-read-secret/);
  });

  await t('비밀키가 없거나 틀리면 401, DB 안 부름', async () => {
    for (const h of [{ 'x-read-secret': '' }, { 'x-read-secret': 'wrong' }]) {
      const { calls, deps } = mk();
      assert.strictEqual((await handleAppData(req('GET', '?select=rev', '', h), deps)).status, 401);
      assert.strictEqual(calls.length, 0);
    }
  });

  await t('서버에 비밀키 설정이 없으면 500', async () => {
    const { deps } = mk();
    assert.strictEqual((await handleAppData(req('GET', '?select=rev'), { ...deps, secret: '' })).status, 500);
  });

  await t('버전 읽기와 전체 읽기는 정해진 행, 정해진 열만', async () => {
    const { calls, deps } = mk({ status: 200, body: '[{"rev":"3"}]' });
    const r = await handleAppData(req('GET', '?select=rev'), deps);
    assert.strictEqual(r.status, 200); assert.strictEqual(r.body, '[{"rev":"3"}]');
    await handleAppData(req('GET', '?select=data'), deps);
    assert.deepStrictEqual(calls.map((c) => [c.method, c.path]), [
      ['GET', 'app_data?id=eq.my_money_data&select=rev:data->>rev'],
      ['GET', 'app_data?id=eq.my_money_data&select=data'],
    ]);
  });

  await t('다른 열이나 다른 표는 400', async () => {
    for (const q of ['', '?select=*', '?select=data&id=eq.other', '?select=id']) {
      const { calls, deps } = mk();
      assert.strictEqual((await handleAppData(req('GET', q), deps)).status, 400, q);
      assert.strictEqual(calls.length, 0);
    }
  });

  await t('조건부 저장: 버전이 맞을 때만, data 만 넘김', async () => {
    const { calls, deps } = mk({ status: 200, body: '[{"id":"my_money_data"}]' });
    const r = await handleAppData(req('PATCH', '?rev=eq.3', JSON.stringify({ data: { budget: 1, rev: 4 }, id: 'other', updated_at: 'x' })), deps);
    assert.strictEqual(r.status, 200); assert.strictEqual(r.body, '[{"id":"my_money_data"}]');
    assert.strictEqual(calls[0].method, 'PATCH');
    assert.strictEqual(calls[0].path, 'app_data?id=eq.my_money_data&data->>rev=eq.3&select=id');
    assert.strictEqual(calls[0].prefer, 'return=representation');
    assert.deepStrictEqual(JSON.parse(calls[0].body), { data: { budget: 1, rev: 4 }, updated_at: '2026-12-11T00:00:00Z' });
    await handleAppData(req('PATCH', '?rev=is.null', JSON.stringify({ data: {} })), deps);
    assert.strictEqual(calls[1].path, 'app_data?id=eq.my_money_data&data->>rev=is.null&select=id');
  });

  await t('버전 조건이 이상하면 400', async () => {
    for (const q of ['', '?rev=gt.0', '?rev=eq.1,id.eq.x', '?rev=eq.-1']) {
      const { calls, deps } = mk();
      assert.strictEqual((await handleAppData(req('PATCH', q, '{"data":{}}'), deps)).status, 400, q);
      assert.strictEqual(calls.length, 0);
    }
  });

  await t('새로 만들기: 정해진 행 이름으로만, 이미 있으면 409 그대로', async () => {
    const { calls, deps } = mk({ status: 409, body: 'dup' });
    const r = await handleAppData(req('POST', '', JSON.stringify({ id: 'other', data: { budget: 1 } })), deps);
    assert.strictEqual(r.status, 409);
    assert.strictEqual(calls[0].path, 'app_data');
    assert.strictEqual(calls[0].prefer, 'return=minimal');
    assert.deepStrictEqual(JSON.parse(calls[0].body), { id: 'my_money_data', data: { budget: 1 }, updated_at: '2026-12-11T00:00:00Z' });
  });

  await t('본문 data 가 객체가 아니거나 너무 크면 400', async () => {
    for (const b of ['', 'x', '{"data":1}', '{"data":[1]}', JSON.stringify({ data: { a: 'x'.repeat(400001) } })]) {
      const { calls, deps } = mk();
      assert.strictEqual((await handleAppData(req('POST', '', b), deps)).status, 400);
      assert.strictEqual(calls.length, 0);
    }
  });

  await t('지우기 같은 다른 방법은 405', async () => {
    const { calls, deps } = mk();
    assert.strictEqual((await handleAppData(req('DELETE', '?select=data'), deps)).status, 405);
    assert.strictEqual(calls.length, 0);
  });

  console.log(`\nOK app-data (${ok})`);
})().catch((e) => { console.error(e); process.exit(1); });
