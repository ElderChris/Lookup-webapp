select json_build_object(
 'columns', (select json_agg(json_build_object('t',c.table_name,'c',c.column_name,'type',
     case when c.data_type='USER-DEFINED' then c.udt_name when c.data_type='ARRAY' then substr(c.udt_name,2)||'[]' when c.data_type='character varying' then 'varchar('||coalesce(c.character_maximum_length::text,'')||')' when c.data_type like 'timestamp%with time zone' then 'timestamptz' when c.data_type like 'timestamp%' then 'timestamp' else c.data_type end,
     'gtype',(select format_type(a.atttypid,a.atttypmod) from pg_attribute a where a.attrelid=('public.'||c.table_name)::regclass and a.attname=c.column_name),
     'null',c.is_nullable,'def',c.column_default,'pos',c.ordinal_position) order by c.table_name,c.ordinal_position)
   from information_schema.columns c join information_schema.tables t using(table_schema,table_name) where c.table_schema='public' and t.table_type='BASE TABLE' and c.table_name<>'spatial_ref_sys'),
 'cons', (select json_agg(json_build_object('t',cl.relname,'name',co.conname,'type',co.contype,'def',pg_get_constraintdef(co.oid),
     'cols',(select json_agg(a.attname order by k.n) from unnest(co.conkey) with ordinality k(attnum,n) join pg_attribute a on a.attrelid=co.conrelid and a.attnum=k.attnum),
     'ref',case when co.contype='f' then (select relname from pg_class where oid=co.confrelid) end,
     'refcols',case when co.contype='f' then (select json_agg(a.attname order by k.n) from unnest(co.confkey) with ordinality k(attnum,n) join pg_attribute a on a.attrelid=co.confrelid and a.attnum=k.attnum) end,
     'ondel',co.confdeltype))
   from pg_constraint co join pg_class cl on cl.oid=co.conrelid join pg_namespace n on n.oid=cl.relnamespace where n.nspname='public' and cl.relname<>'spatial_ref_sys'),
 'idx', (select json_agg(json_build_object('t',tablename,'name',indexname,'def',indexdef)) from pg_indexes where schemaname='public' and tablename<>'spatial_ref_sys'),
 'trg', (select json_agg(json_build_object('t',event_object_table,'name',trigger_name,'ev',event_manipulation,'act',action_statement,'timing',action_timing)) from information_schema.triggers where trigger_schema='public')
)
