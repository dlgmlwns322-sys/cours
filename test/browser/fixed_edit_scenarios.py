"""고정지출 줄을 눌러 펼치고, 수정 창에서 고쳐 저장하고, 빼는 흐름을 실제로 눌러 확인."""
import json
import sys
from datetime import datetime
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
from _server import URL

item = lambda i, name, amount, **o: {'id': i, 'name': name, 'kw': '', 'amount': amount, 'type': 'expense', 'paid': False, 'paidDate': '', **o}
seed = {'budget': 1000000, 'budgetStart': '2026-11-25', 'budgetEnd': '2026-12-24', 'txSince': '2026-12-01', 'balances': {}, 'captures': [], 'memos': {},
        'fixed': [item('a', '가짜보험', 68000), item('b', '가짜월세', 450000, paid=True, paidDate='2026-11-26')],
        'fixedPaidLog': [{'name': '가짜월세', 'type': 'expense', 'amount': 440000, 'paidDate': '2026-10-26'}],
        'cycles': [{'start': '2026-10-25', 'end': '2026-11-24', 'spent': 1000}]}
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge')
    page = browser.new_page(viewport={'width': 390, 'height': 844}, locale='ko-KR')
    page.clock.install(time=datetime.fromisoformat('2026-12-19T14:00:00+09:00'))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script(f"localStorage.getItem('mp_v6')||localStorage.setItem('mp_v6',{json.dumps(json.dumps(seed))});")
    page.goto(URL, wait_until='load')
    page.locator('#nav-fixed').click()
    opened = lambda: page.locator('#fxList .acc.on')
    saved = lambda: json.loads(page.evaluate("localStorage.getItem('mp_v6')"))
    name = lambda text: page.locator('#fxList .nm', has_text=text)
    name('가짜월세').click()
    page.wait_for_timeout(600)
    assert opened().count() == 1 and opened().get_by_role('button', name='수정하기').is_visible()
    assert name('가짜월세').get_attribute('aria-expanded') == 'true'
    hit = page.evaluate("""() => { const r = document.querySelector('#fxList .acc.on .nt-act').getBoundingClientRect(), x = r.x + r.width / 2;
      return [r.height, ...[r.y - 3, r.bottom + 3].map(y => document.elementFromPoint(x, y)?.className)]; }""")
    assert hit == [36, 'nt-act', 'nt-act'], hit
    name('가짜월세').press('Enter')
    assert opened().count() == 0, '키보드로도 접힘'
    page.locator('#fxList .fx-row', has_text='가짜월세').locator('.amt').click()
    page.wait_for_timeout(600)
    opened().get_by_role('button', name='수정하기').click()
    assert page.input_value('#fxAmt') == '450,000'
    assert page.evaluate("(e=>e.scrollWidth<=e.clientWidth+1)(document.getElementById('fxAmt'))"), '금액이 잘리지 않음'
    page.fill('#fxAmt', '465000')
    assert page.input_value('#fxAmt') == '465,000'
    page.fill('#fxName', '가짜집세')
    page.get_by_role('button', name='다음 달').click()
    page.locator('#fxCal').get_by_role('button', name='3', exact=True).click()
    assert page.input_value('#fxAmt') == '465,000' and page.input_value('#fxName') == '가짜집세', '날짜를 골라도 적은 값이 남음'
    assert page.locator('#fxCal').get_by_role('button', name='20', exact=True).is_disabled(), '오늘 뒤는 못 고름'
    page.get_by_role('button', name='저장하기').click()
    f = saved()['fixed'][1]
    assert (f['name'], f['amount'], f['paidDate']) == ('가짜집세', 465000, '2026-12-03'), f
    assert '가짜집세' in page.inner_text('#fxList') and '12/03' in page.inner_text('#fxList')
    page.locator('#fxMonths').get_by_role('button', name='11월').click()
    assert page.inner_text('#fxList').split() == ['나감', '가짜집세', '10/26', '-440,000원'] and not page.locator('#fxAdd').is_visible()
    page.locator('#fxMonths').get_by_role('button', name='12월').click()
    page.locator('#fxList .ck').first.click()
    assert opened().count() == 0 and saved()['fixed'][0]['paid'], '체크 칸은 펼치지 않고 체크만'
    name('가짜보험').click()
    page.wait_for_timeout(600)
    opened().get_by_role('button', name='빼기').click()
    assert [x['name'] for x in saved()['fixed']] == ['가짜집세'] and opened().count() == 0
    assert not errors, errors
    browser.close()
print('통과: 펼침과 접힘, 누르는 범위 44, 금액과 이름과 날짜 저장, 지난달 기록 이름, 체크, 빼기')
