# 코스 테스트

마지막 수정일: 2026-12-20 (KST)

- 본인 이름 입금 확인: `node test/income-confirm.test.js`, `python test/browser/income_confirm_scenarios.py` (`SHOTS` 폴더 지정). 브라우저 테스트는 가짜 데이터·로컬 파일로 실행하며 클라우드에 연결하지 않는다.

| 종류 | 실행 |
|---|---|
| 단위 | `node test/<이름>.test.js` (auto, payday, budget, daystart, audit-cases, txparse, ingest, sync-payload, app-data, escape, brand, design, ui) — 앱 코드는 `test/app.js`가 index.html을 통째로 불러 쓴다(함수 조각 추출 없음) |
| 성능(거래 1,000건) | `node test/perf.js` (저장소 루트에서) |
| Edge Function 실제 실행(Deno 흉내) | `node test/edge/run.mjs` (경로 인자는 생략 가능, 기본은 저장소 functions·OS 임시 폴더) |
| 끝에서 끝까지(실제 형식 알림 → 저장 → 읽기 → 월급 주기·저축·고정지출) | `node test/edge/e2e.mjs` |
| 무작위 대량(알림→저장→읽기→계산) | `node test/edge/fuzz.mjs [functions 경로] [임시 폴더] [seed]` |
| 저장 가드 SQL(실제 Postgres = PGlite) | `npm i @electric-sql/pglite`가 된 폴더에 `test/sql/guard.mjs`를 두고 `node guard.mjs <supabase/guard.sql 경로>` |
| 브라우저(Edge, Playwright) | `python test/browser/<이름>.py` — app_scenarios · tx_scenarios · save_failure · bell_scenarios(알림 벨) · daystart_scenarios(새벽 6시 기준) · recompute_scenarios(마감 결산 재계산·경합) · cat_scenarios(많이 쓴 곳·전체 보기·카테고리·KB Pay 가게 이름). 전부 동시에: `python test/browser/run_all.py`(약 1분). 서버는 `_server.py` 한 곳, 빈 포트를 자동으로 받음 |

- 가계부 하루는 새벽 6시 시작(`DAY_START_HOUR`). 날짜 계산을 바꾸면 daystart 단위·브라우저 테스트와 parity(앱=리포트)를 같이 돌린다.
- 테스트 데이터는 가짜 이름(홍길동)과 가짜 계좌(0000, 123456-**-***789)만 쓴다. 실제 값을 넣지 말 것(공개 저장소).
- 알림 해석기는 `supabase/functions/_shared/txparse.js` 한 벌(앱도 이 파일을 부름). Pages가 `_` 폴더를 내보내도록 루트에 `.nojekyll`을 둔다.
