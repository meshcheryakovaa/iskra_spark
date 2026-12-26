-- Apply once to a new, dedicated namespace. No dependencies on other apps.
create schema iskra;
revoke all on schema iskra from public, anon, authenticated, service_role;
create table iskra.publications (
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(btrim(title)) between 1 and 1500),
 authors text not null default '' check(length(authors)<=3000),
 year int check(year between 1000 and 2100),
 journal text not null default '' check(length(journal)<=600),
 doi text check(doi ~ '^10\.[0-9]{4,9}/[^[:space:]]+$' and length(doi)<=500),
 source_url text not null default '' check(source_url='' or (source_url ~ '^https?://[^[:space:]]+$' and length(source_url)<=2048)),
 abstract text not null default '' check(length(abstract)<=20000),
 kind text not null check(kind in ('author','summary','missing')),
 tags text[] not null default '{}' check(cardinality(tags)<=20 and length(array_to_string(tags,','))<=1200),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check((kind='missing')=(abstract=''))
);
alter table iskra.publications enable row level security;
revoke all on iskra.publications from public, anon, authenticated, service_role;
create unique index publications_doi on iskra.publications(doi);
create index publications_title on iskra.publications(lower(regexp_replace(title,'[[:space:]]+',' ','g')),year);
create index publications_created on iskra.publications(created_at desc,id);
create function iskra.import_publications(items jsonb, edit_id uuid default null, revision timestamptz default null)
returns jsonb language plpgsql security invoker set search_path = pg_catalog, iskra as $$
declare
 item jsonb; p iskra.publications; oldrow iskra.publications; ids uuid[];
 added int:=0; enriched int:=0; skipped int:=0; edited int:=0; issues jsonb:='[]'; n int:=0;
begin
 if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) not between 1 and 50
    or (edit_id is not null and jsonb_array_length(items)<>1) then
    raise exception 'Ожидается от 1 до 50 публикаций'; end if;
 perform pg_advisory_xact_lock(hashtextextended('iskra.publications',0));
 for item in select value from jsonb_array_elements(items) loop
   n:=n+1;
   begin
    if jsonb_typeof(item)<>'object' or jsonb_typeof(item->'title') is distinct from 'string'
       or exists(select from jsonb_each(item) e where
        case when key='tags' then jsonb_typeof(value)<>'array'
        when key='year' then jsonb_typeof(value) not in ('number','null')
        else key not in ('title','doi','authors','abstract','source_url','kind','journal') or jsonb_typeof(value)<>'string' end)
       or exists(select from jsonb_array_elements(item->'tags') t where jsonb_typeof(t.value)<>'string')
       then raise exception 'invalid'; end if;
    p.title:=btrim(item->>'title'); p.year:=(item->>'year')::int;
    p.doi:=nullif(regexp_replace(lower(btrim(item->>'doi')),'^(https?://(dx\.)?doi\.org/|doi:[[:space:]]*)',''),'');
    p.authors:=coalesce(btrim(item->>'authors'),''); p.journal:=coalesce(btrim(item->>'journal'),'');
    p.source_url:=coalesce(btrim(item->>'source_url'),'');
    p.abstract:=coalesce(btrim(item->>'abstract'),'');
    p.kind:=case when p.abstract='' then 'missing' else coalesce(item->>'kind','summary') end;
    p.tags:=array(select distinct btrim(value) from jsonb_array_elements_text(item->'tags') where btrim(value)<>'' order by 1);
    if p.title !~ '[^[:space:]]' then raise exception 'invalid'; end if;
    select array_agg(id) into ids from iskra.publications where doi=p.doi;
    if ids is null then
      select array_agg(id) into ids from iskra.publications
       where lower(regexp_replace(title,'[[:space:]]+',' ','g'))=lower(regexp_replace(p.title,'[[:space:]]+',' ','g'))
       and (p.year is null or year is null or year=p.year) and (p.doi is null or doi is null);
    end if;
    if edit_id is not null then
      if exists(select from unnest(ids) i where i<>edit_id) then raise exception 'conflict' using errcode='P0002'; end if;
      update iskra.publications set title=p.title, authors=p.authors, year=p.year,journal=p.journal,
       doi=p.doi,source_url=p.source_url,abstract=p.abstract,kind=p.kind,tags=p.tags,updated_at=clock_timestamp()
       where id=edit_id and updated_at=revision;
      if not found then raise exception 'conflict' using errcode='P0002'; end if;
      edited:=edited+1;
    elsif ids is null then
      insert into iskra.publications(title,authors,year,journal,doi,source_url,abstract,kind,tags)
      values(p.title,p.authors,p.year,p.journal,p.doi,p.source_url,p.abstract,p.kind,p.tags);
      added:=added+1;
    elsif cardinality(ids)>1 then raise exception 'conflict' using errcode='P0002';
    else
      select * into oldrow from iskra.publications where id=ids[1];
      update iskra.publications set
       authors=coalesce(nullif(authors,''),p.authors), journal=coalesce(nullif(journal,''),p.journal),
       year=coalesce(year,p.year), doi=coalesce(doi,p.doi),source_url=coalesce(nullif(source_url,''),p.source_url),
       kind=case when abstract='' then p.kind else kind end, abstract=coalesce(nullif(abstract,''),p.abstract),
       tags=array(select distinct unnest(tags||p.tags) order by 1), updated_at=clock_timestamp()
      where id=oldrow.id and ((abstract='' and p.abstract<>'') or (authors='' and p.authors<>'') or
       (journal='' and p.journal<>'') or (year is null and p.year is not null) or (doi is null and p.doi is not null)
       or (source_url='' and p.source_url<>'') or not (tags @> p.tags));
      if found then enriched:=enriched+1; else skipped:=skipped+1; end if;
    end if;
   exception when no_data_found then
     issues:=issues||jsonb_build_object('row',n,'reason','Совпадение или новая версия записи. Обновите список и проверьте карточку.');
   when data_exception or integrity_constraint_violation or raise_exception then
     issues:=issues||jsonb_build_object('row',n,'reason','Проверьте поля, год, DOI, ссылку и тип аннотации.');
   end;
 end loop;
 return jsonb_build_object('added',added,'enriched',enriched,'skipped',skipped,'edited',edited,'issues',issues);
end $$;
revoke all on function iskra.import_publications(jsonb,uuid,timestamptz) from public, anon, authenticated, service_role;
