alter table public.asistencia
  drop constraint if exists asistencia_estado_check;

alter table public.asistencia
  add constraint asistencia_estado_check
  check (estado in ('presente', 'ausente', 'tardanza', 'tarde', 'retraso', 'excusa', 'retiro'));

create or replace function public.validar_alcance_asistencia()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not exists (
    select 1
    from public.estudiantes e
    where e.id = new.estudiante_id
      and e.seccion_id = new.seccion_id
  ) then
    raise exception 'El estudiante debe pertenecer a la sección seleccionada.'
      using errcode = '23514';
  end if;

  return new;
end;
$function$;

drop trigger if exists validar_alcance_asistencia on public.asistencia;
create trigger validar_alcance_asistencia
  before insert or update of seccion_id, estudiante_id
  on public.asistencia
  for each row
  execute function public.validar_alcance_asistencia();

drop policy if exists "Agregar evidencias a incidencias autorizadas" on public.incidencias_evidencias;
create policy "Agregar evidencias a incidencias autorizadas"
  on public.incidencias_evidencias
  for insert to authenticated
  with check (
    subido_por = (select auth.uid())
    and (
      public.usuario_puede_acceder_incidencia(incidencia_id, 'editar')
      or exists (
        select 1
        from public.incidencias i
        where i.id = incidencias_evidencias.incidencia_id
          and i.creado_por = (select auth.uid())
          and public.usuario_puede_acceder_incidencia(i.id, 'crear')
      )
    )
  );

drop policy if exists "Subir objetos a incidencias autorizadas" on storage.objects;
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
        and (
          public.usuario_puede_acceder_incidencia(i.id, 'editar')
          or (
            i.creado_por = (select auth.uid())
            and public.usuario_puede_acceder_incidencia(i.id, 'crear')
          )
        )
    )
  );

drop policy if exists "Limpiar cargas fallidas propias de incidencias" on storage.objects;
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
        and (
          public.usuario_puede_acceder_incidencia(i.id, 'editar')
          or (
            i.creado_por = (select auth.uid())
            and public.usuario_puede_acceder_incidencia(i.id, 'crear')
          )
        )
    )
  );

grant select, insert, update on public.facturas_centros, public.suscripciones_centros to authenticated;

alter table public.facturas_centros enable row level security;
alter table public.suscripciones_centros enable row level security;

drop policy if exists "Administradores consultan facturas del centro" on public.facturas_centros;
create policy "Administradores consultan facturas del centro"
  on public.facturas_centros
  for select to authenticated
  using (public.usuario_tiene_rol_centro(centro_id, array['administrador', 'director']::text[]));

drop policy if exists "Administradores crean facturas del centro" on public.facturas_centros;
create policy "Administradores crean facturas del centro"
  on public.facturas_centros
  for insert to authenticated
  with check (public.usuario_tiene_rol_centro(centro_id, array['administrador', 'director']::text[]));

drop policy if exists "Administradores actualizan facturas del centro" on public.facturas_centros;
create policy "Administradores actualizan facturas del centro"
  on public.facturas_centros
  for update to authenticated
  using (public.usuario_tiene_rol_centro(centro_id, array['administrador', 'director']::text[]))
  with check (public.usuario_tiene_rol_centro(centro_id, array['administrador', 'director']::text[]));

drop policy if exists "Administradores consultan suscripción del centro" on public.suscripciones_centros;
create policy "Administradores consultan suscripción del centro"
  on public.suscripciones_centros
  for select to authenticated
  using (public.usuario_tiene_rol_centro(centro_id, array['administrador', 'director']::text[]));

drop policy if exists "Administradores crean suscripción del centro" on public.suscripciones_centros;
create policy "Administradores crean suscripción del centro"
  on public.suscripciones_centros
  for insert to authenticated
  with check (public.usuario_tiene_rol_centro(centro_id, array['administrador', 'director']::text[]));

drop policy if exists "Administradores actualizan suscripción del centro" on public.suscripciones_centros;
create policy "Administradores actualizan suscripción del centro"
  on public.suscripciones_centros
  for update to authenticated
  using (public.usuario_tiene_rol_centro(centro_id, array['administrador', 'director']::text[]))
  with check (public.usuario_tiene_rol_centro(centro_id, array['administrador', 'director']::text[]));

create table public.cierres_anuales (
  id uuid primary key default gen_random_uuid(),
  centro_id uuid not null references public.centros_educativos(id),
  seccion_id uuid not null references public.secciones(id),
  estudiante_id uuid not null references public.estudiantes(id),
  anio_escolar text not null check (length(btrim(anio_escolar)) > 0),
  resultado text not null check (resultado in ('aprobado', 'repitente', 'retiro')),
  observaciones text,
  registrado_por uuid not null default auth.uid() references auth.users(id),
  registrado_en timestamptz not null default now(),
  unique (estudiante_id, anio_escolar)
);

create index cierres_anuales_centro_anio_idx
  on public.cierres_anuales (centro_id, anio_escolar);
create index cierres_anuales_seccion_idx
  on public.cierres_anuales (seccion_id, estudiante_id);

create function public.validar_alcance_cierre_anual()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if tg_op = 'UPDATE'
    and new.centro_id is not distinct from old.centro_id
    and new.seccion_id is not distinct from old.seccion_id
    and new.estudiante_id is not distinct from old.estudiante_id
  then
    return new;
  end if;

  if not exists (
    select 1
    from public.secciones s
    join public.estudiantes e on e.seccion_id = s.id
    where s.id = new.seccion_id
      and s.centro_id = new.centro_id
      and e.id = new.estudiante_id
  ) then
    raise exception 'El estudiante debe pertenecer a la sección del centro seleccionado.'
      using errcode = '23514';
  end if;

  return new;
end;
$function$;

create trigger validar_alcance_cierre_anual
  before insert or update
  on public.cierres_anuales
  for each row
  execute function public.validar_alcance_cierre_anual();

grant select, insert, update on public.cierres_anuales to authenticated;
alter table public.cierres_anuales enable row level security;

create policy "Administradores consultan cierres anuales"
  on public.cierres_anuales
  for select to authenticated
  using (public.usuario_tiene_rol_centro(centro_id, array['administrador', 'director']::text[]));

create policy "Administradores registran cierres anuales"
  on public.cierres_anuales
  for insert to authenticated
  with check (
    registrado_por = (select auth.uid())
    and public.usuario_tiene_rol_centro(centro_id, array['administrador', 'director']::text[])
  );

create policy "Administradores actualizan cierres anuales"
  on public.cierres_anuales
  for update to authenticated
  using (public.usuario_tiene_rol_centro(centro_id, array['administrador', 'director']::text[]))
  with check (public.usuario_tiene_rol_centro(centro_id, array['administrador', 'director']::text[]));

create table public.notificaciones_centro (
  id uuid primary key default gen_random_uuid(),
  centro_id uuid not null references public.centros_educativos(id) on delete cascade,
  destinatario_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('solicitud_calificacion', 'incidencia')),
  titulo text not null,
  mensaje text not null,
  destino text not null,
  leida_en timestamptz,
  email_estado text not null default 'pendiente' check (email_estado in ('pendiente', 'enviada', 'fallida')),
  email_error text,
  creado_en timestamptz not null default now()
);

create index notificaciones_centro_destinatario_idx
  on public.notificaciones_centro (destinatario_id, creado_en desc);
create index notificaciones_centro_email_idx
  on public.notificaciones_centro (centro_id, email_estado, creado_en);

alter table public.notificaciones_centro enable row level security;
revoke all on public.notificaciones_centro from anon, public;
grant select on public.notificaciones_centro to authenticated;

create policy "Usuarios consultan sus notificaciones"
  on public.notificaciones_centro
  for select to authenticated
  using (
    destinatario_id = (select auth.uid())
    and public.usuario_tiene_rol_centro(centro_id, array['administrador', 'director']::text[])
  );

create or replace function public.marcar_notificaciones_leidas(p_ids uuid[])
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_count integer;
begin
  if (select auth.uid()) is null then
    raise exception using errcode = '42501', message = 'Se requiere una sesión autenticada.';
  end if;

  update public.notificaciones_centro
  set leida_en = now()
  where id = any(coalesce(p_ids, array[]::uuid[]))
    and destinatario_id = (select auth.uid())
    and leida_en is null;

  get diagnostics v_count = row_count;
  return v_count;
end;
$function$;

revoke all on function public.marcar_notificaciones_leidas(uuid[]) from public, anon;
grant execute on function public.marcar_notificaciones_leidas(uuid[]) to authenticated;

create function public.notificar_solicitud_calificacion()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_centro_id uuid;
begin
  select s.centro_id into v_centro_id
  from public.secciones s
  where s.id = new.seccion_id;

  if v_centro_id is not null then
    insert into public.notificaciones_centro (centro_id, destinatario_id, tipo, titulo, mensaje, destino)
    select distinct
      v_centro_id,
      m.user_id,
      'solicitud_calificacion',
      'Nueva solicitud de revisión académica',
      'Hay una solicitud de revisión de calificación pendiente para atender.',
      'requests'
    from public.miembros_centros m
    where m.centro_id = v_centro_id
      and m.rol in ('administrador', 'director')
      and m.user_id is distinct from new.solicitado_por;
  end if;

  return new;
end;
$function$;

create trigger notificar_solicitud_calificacion
  after insert on public.solicitudes_cambio_calificacion
  for each row
  execute function public.notificar_solicitud_calificacion();

create function public.notificar_incidencia()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  insert into public.notificaciones_centro (centro_id, destinatario_id, tipo, titulo, mensaje, destino)
  select distinct
    new.centro_id,
    m.user_id,
    'incidencia',
    'Nueva incidencia registrada',
    'Se registró una incidencia que requiere revisión administrativa.',
    'incidents'
  from public.miembros_centros m
  where m.centro_id = new.centro_id
    and m.rol in ('administrador', 'director')
    and m.user_id is distinct from new.creado_por;

  return new;
end;
$function$;

create trigger notificar_incidencia
  after insert on public.incidencias
  for each row
  execute function public.notificar_incidencia();

create function public.permisos_usuario_secciones(p_seccion_ids uuid[])
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select coalesce(jsonb_object_agg(x.seccion_id::text, x.permisos), '{}'::jsonb)
  from (
    select
      s.id as seccion_id,
      coalesce(
        jsonb_agg(jsonb_build_object('modulo', p.modulo, 'accion', p.accion))
          filter (
            where not (p.modulo = 'incidencias' and p.accion = 'eliminar')
              and public.usuario_puede_accion_seccion(s.id, p.modulo, p.accion)
          ),
        '[]'::jsonb
      ) as permisos
    from public.secciones s
    cross join (
      values
        ('secciones', 'ver'), ('secciones', 'crear'), ('secciones', 'editar'), ('secciones', 'eliminar'),
        ('estudiantes', 'ver'), ('estudiantes', 'crear'), ('estudiantes', 'editar'), ('estudiantes', 'eliminar'),
        ('asistencia', 'ver'), ('asistencia', 'crear'), ('asistencia', 'editar'), ('asistencia', 'eliminar'),
        ('curriculo', 'ver'), ('curriculo', 'crear'), ('curriculo', 'editar'), ('curriculo', 'eliminar'),
        ('calificaciones_academicas', 'ver'), ('calificaciones_academicas', 'crear'), ('calificaciones_academicas', 'editar'), ('calificaciones_academicas', 'eliminar'),
        ('curriculo_tecnico', 'ver'), ('curriculo_tecnico', 'crear'), ('curriculo_tecnico', 'editar'), ('curriculo_tecnico', 'eliminar'),
        ('calificaciones_tecnicas', 'ver'), ('calificaciones_tecnicas', 'crear'), ('calificaciones_tecnicas', 'editar'), ('calificaciones_tecnicas', 'eliminar'),
        ('incidencias', 'ver'), ('incidencias', 'crear'), ('incidencias', 'editar')
    ) as p(modulo, accion)
    where s.id = any(coalesce(p_seccion_ids, array[]::uuid[]))
      and exists (
        select 1
        from public.miembros_centros m
        where m.centro_id = s.centro_id
          and m.user_id = (select auth.uid())
      )
    group by s.id
  ) x;
$function$;

revoke all on function public.permisos_usuario_secciones(uuid[]) from public, anon;
grant execute on function public.permisos_usuario_secciones(uuid[]) to authenticated;

create function public.usuario_id_por_correo(p_correo text)
returns uuid
language sql
stable
security definer
set search_path to ''
as $function$
  select u.id
  from auth.users u
  where lower(u.email) = lower(btrim(p_correo))
  limit 1;
$function$;

revoke all on function public.usuario_id_por_correo(text) from public, anon, authenticated;
grant execute on function public.usuario_id_por_correo(text) to service_role;
