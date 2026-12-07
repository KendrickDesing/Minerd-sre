create table public.incidencias (
  id uuid primary key default gen_random_uuid(),
  centro_id uuid not null references public.centros_educativos(id),
  seccion_id uuid references public.secciones(id) on delete set null,
  estudiante_id uuid references public.estudiantes(id) on delete set null,
  fecha date not null default current_date,
  tipo_afectado text not null check (tipo_afectado in ('estudiante', 'personal', 'comunidad', 'infraestructura')),
  referencia_afectado text,
  categoria text not null check (categoria in ('convivencia', 'salud', 'seguridad', 'infraestructura', 'academica', 'otra')),
  descripcion text not null check (length(btrim(descripcion)) > 0),
  acciones_tomadas text,
  seguimiento text,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_proceso', 'resuelto')),
  creado_por uuid not null default auth.uid() references auth.users(id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index incidencias_centro_fecha_idx
  on public.incidencias (centro_id, fecha desc);
create index incidencias_seccion_fecha_idx
  on public.incidencias (seccion_id, fecha desc);
create index incidencias_estudiante_idx
  on public.incidencias (estudiante_id);

create table public.incidencias_evidencias (
  id uuid primary key default gen_random_uuid(),
  incidencia_id uuid not null references public.incidencias(id),
  bucket_id text not null default 'incidencias-evidencias'
    check (bucket_id = 'incidencias-evidencias'),
  object_path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 5242880),
  subido_por uuid not null default auth.uid() references auth.users(id),
  creado_en timestamptz not null default now()
);

create index incidencias_evidencias_incidencia_idx
  on public.incidencias_evidencias (incidencia_id, creado_en);

revoke all on public.incidencias, public.incidencias_evidencias from anon, public;
grant select, insert, update on public.incidencias to authenticated;
grant select, insert on public.incidencias_evidencias to authenticated;

alter table public.incidencias enable row level security;
alter table public.incidencias_evidencias enable row level security;

create function public.validar_alcance_incidencia()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if tg_op = 'UPDATE' and (
    new.id is distinct from old.id
    or new.centro_id is distinct from old.centro_id
    or new.creado_por is distinct from old.creado_por
    or new.creado_en is distinct from old.creado_en
  ) then
    raise exception 'El identificador, centro y autor original del reporte no se pueden cambiar.'
      using errcode = '23514';
  end if;

  if new.seccion_id is not null and not exists (
    select 1
    from public.secciones s
    where s.id = new.seccion_id
      and s.centro_id = new.centro_id
  ) then
    raise exception 'La sección debe pertenecer al centro seleccionado.'
      using errcode = '23514';
  end if;

  if new.estudiante_id is not null and (
    new.seccion_id is null
    or not exists (
      select 1
      from public.estudiantes e
      where e.id = new.estudiante_id
        and e.seccion_id = new.seccion_id
    )
  ) then
    raise exception 'El estudiante debe pertenecer a la sección seleccionada.'
      using errcode = '23514';
  end if;

  if new.estudiante_id is not null and new.tipo_afectado <> 'estudiante' then
    raise exception 'Un reporte vinculado a un estudiante debe identificarlo como afectado.'
      using errcode = '23514';
  end if;

  new.actualizado_en = now();
  return new;
end;
$function$;

create trigger validar_alcance_incidencia
  before insert or update
  on public.incidencias
  for each row
  execute function public.validar_alcance_incidencia();

create function public.validar_ruta_evidencia_incidencia()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_centro_id uuid;
begin
  select i.centro_id
    into v_centro_id
  from public.incidencias i
  where i.id = new.incidencia_id;

  if v_centro_id is null
    or split_part(new.object_path, '/', 1) <> v_centro_id::text
    or split_part(new.object_path, '/', 2) <> new.incidencia_id::text
    or split_part(new.object_path, '/', 3) <> (select auth.uid())::text
  then
    raise exception 'La ruta de la evidencia no corresponde a esta incidencia y usuario.'
      using errcode = '23514';
  end if;

  if not exists (
    select 1
    from storage.objects o
    where o.bucket_id = new.bucket_id
      and o.name = new.object_path
  ) then
    raise exception 'El archivo de evidencia no existe en el almacenamiento privado.'
      using errcode = '23503';
  end if;

  return new;
end;
$function$;

create trigger validar_ruta_evidencia_incidencia
  before insert
  on public.incidencias_evidencias
  for each row
  execute function public.validar_ruta_evidencia_incidencia();

create function public.usuario_puede_acceder_incidencia(
  p_incidencia_id uuid,
  p_accion text
)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select p_accion in ('ver', 'crear', 'editar')
    and exists (
    select 1
    from public.incidencias i
    where i.id = p_incidencia_id
      and (
        (
          i.seccion_id is null
          and public.usuario_tiene_rol_centro(
            i.centro_id,
            array['administrador', 'director']::text[]
          )
        )
        or (
          i.seccion_id is not null
          and public.usuario_puede_accion_seccion(
            i.seccion_id,
            'incidencias',
            p_accion
          )
        )
      )
  );
$function$;

revoke all on function public.usuario_puede_acceder_incidencia(uuid, text) from public, anon;
grant execute on function public.usuario_puede_acceder_incidencia(uuid, text) to authenticated;

create policy "Ver incidencias autorizadas"
  on public.incidencias
  for select to authenticated
  using (public.usuario_puede_acceder_incidencia(id, 'ver'));

create policy "Crear incidencias autorizadas"
  on public.incidencias
  for insert to authenticated
  with check (
    creado_por = (select auth.uid())
    and (
      (
        seccion_id is null
        and public.usuario_tiene_rol_centro(
          centro_id,
          array['administrador', 'director']::text[]
        )
      )
      or (
        seccion_id is not null
        and public.usuario_puede_accion_seccion(seccion_id, 'incidencias', 'crear')
      )
    )
  );

create policy "Actualizar incidencias autorizadas"
  on public.incidencias
  for update to authenticated
  using (public.usuario_puede_acceder_incidencia(id, 'editar'))
  with check (
    (
      seccion_id is null
      and public.usuario_tiene_rol_centro(
        centro_id,
        array['administrador', 'director']::text[]
      )
    )
    or (
      seccion_id is not null
      and public.usuario_puede_accion_seccion(seccion_id, 'incidencias', 'editar')
    )
  );

create policy "Ver evidencias de incidencias autorizadas"
  on public.incidencias_evidencias
  for select to authenticated
  using (public.usuario_puede_acceder_incidencia(incidencia_id, 'ver'));

create policy "Agregar evidencias a incidencias autorizadas"
  on public.incidencias_evidencias
  for insert to authenticated
  with check (
    subido_por = (select auth.uid())
    and public.usuario_puede_acceder_incidencia(incidencia_id, 'editar')
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'incidencias-evidencias',
  'incidencias-evidencias',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
);

create policy "Leer objetos de incidencias autorizadas"
  on storage.objects
  for select to authenticated
  using (
    bucket_id = 'incidencias-evidencias'
    and exists (
      select 1
      from public.incidencias_evidencias e
      where e.bucket_id = storage.objects.bucket_id
        and e.object_path = storage.objects.name
        and public.usuario_puede_acceder_incidencia(e.incidencia_id, 'ver')
    )
  );

create policy "Subir objetos a incidencias autorizadas"
  on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'incidencias-evidencias'
    and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
    and exists (
      select 1
      from public.incidencias i
      where i.id::text = split_part(storage.objects.name, '/', 2)
        and i.centro_id::text = split_part(storage.objects.name, '/', 1)
        and split_part(storage.objects.name, '/', 3) = (select auth.uid())::text
        and public.usuario_puede_acceder_incidencia(i.id, 'editar')
    )
  );

create policy "Limpiar cargas fallidas propias de incidencias"
  on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'incidencias-evidencias'
    and split_part(name, '/', 3) = (select auth.uid())::text
    and not exists (
      select 1
      from public.incidencias_evidencias e
      where e.bucket_id = storage.objects.bucket_id
        and e.object_path = storage.objects.name
    )
    and exists (
      select 1
      from public.incidencias i
      where i.id::text = split_part(storage.objects.name, '/', 2)
        and i.centro_id::text = split_part(storage.objects.name, '/', 1)
        and public.usuario_puede_acceder_incidencia(i.id, 'editar')
    )
  );
