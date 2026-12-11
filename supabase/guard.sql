-- app_data 저장 가드 (2026-09-25). 한 번 실행.
-- 블롭이 300KB를 넘으면 거부(정상 데이터는 수십 KB). 거부되면 앱에는 저장 오류로 보이고(자동 재시도 없음).
-- 크기 확인: select id, octet_length(data::text) from public.app_data;
-- 검증 → 가드 설치를 한 트랜잭션으로: 300KB를 넘는 행이 이미 있으면 전부 되돌리고 멈춘다(그 행은 직접 확인).

begin;

do $$ declare bad int; begin
  select count(*) into bad from public.app_data where octet_length(data::text) > 300000;
  if bad > 0 then raise exception 'app_data %행이 300KB 초과 — 가드 설치 중단', bad; end if;
end $$;

create or replace function public.app_data_guard() returns trigger
language plpgsql as $$
begin
  if octet_length(new.data::text) > 300000 then
    raise exception 'app_data too large (% bytes)', octet_length(new.data::text) using errcode = '22023';
  end if;
  return new;
end $$;

drop trigger if exists app_data_guard on public.app_data;
create trigger app_data_guard before insert or update of data on public.app_data
  for each row execute function public.app_data_guard();

commit;
