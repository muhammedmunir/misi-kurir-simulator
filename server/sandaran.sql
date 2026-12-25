-- Sandaran harian Misi Kurir dalam ruang MaxGen DB pemilik. Jalankan dalam kotak SQL di db.kamizanamir.my.
-- Ganti CAP_JARI_KOD dengan baris "Cap jari kod" yang dicetak oleh scripts/kunci-sandaran.ts. Cap jari itu bukan rahsia.
create table if not exists sandaran (
  set_id uuid not null,
  bahagian int not null,
  jumlah int not null,
  masa timestamptz not null default now(),
  muatan text not null,
  primary key (set_id, bahagian),
  check (jumlah between 1 and 2000 and bahagian >= 0 and bahagian < jumlah and length(muatan) <= 4000000)
);
alter table sandaran enable row level security;
revoke all on sandaran from public, anon, authenticated;

create or replace function sandaran_api(kod text, hantar jsonb default null, minta jsonb default null)
returns jsonb language plpgsql security definer set search_path = u_dev_munir, pg_temp as $$
begin
  if encode(sha256(convert_to(kod, 'UTF8')), 'hex') <> 'CAP_JARI_KOD' then
    raise exception 'kod salah' using errcode = '42501';
  end if;
  if hantar is not null then
    insert into sandaran (set_id, bahagian, jumlah, muatan)
    values ((hantar->>'set')::uuid, (hantar->>'bahagian')::int, (hantar->>'jumlah')::int, hantar->>'muatan')
    on conflict do nothing;
    -- Salinan lama hanya dibuang selepas satu set baharu lengkap.
    if (select count(*) from sandaran where set_id = (hantar->>'set')::uuid) = (hantar->>'jumlah')::int then
      delete from sandaran where masa < now() - interval '30 days';
    end if;
    return jsonb_build_object('ok', true);
  end if;
  if minta is not null then
    return (select jsonb_build_object('muatan', muatan) from sandaran
      where set_id = (minta->>'set')::uuid and bahagian = (minta->>'bahagian')::int);
  end if;
  return coalesce((select jsonb_agg(s order by s.masa desc) from (
    select set_id as set, max(jumlah) as jumlah, max(masa) as masa, sum(length(muatan)) as saiz
    from sandaran group by set_id having count(*) = max(jumlah)) s), '[]'::jsonb);
end $$;
revoke all on function sandaran_api(text, jsonb, jsonb) from public;
grant execute on function sandaran_api(text, jsonb, jsonb) to anon, authenticated;
