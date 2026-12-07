create table public.asignaturas_centro (
  id uuid primary key default gen_random_uuid(),
  seccion_id uuid not null references public.secciones(id) on delete cascade,
  area text not null check (area in ('academica', 'tecnica')),
  codigo text,
  nombre text not null check (length(btrim(nombre)) > 0),
  orden integer not null default 0 check (orden >= 0),
  creado_por uuid not null default auth.uid() references auth.users(id),
  creado_en timestamptz not null default now(),
  constraint asignaturas_centro_codigo_unique unique (seccion_id, area, codigo)
);

create table public.coordinaciones_area (
  id uuid primary key default gen_random_uuid(),
  centro_id uuid not null references public.centros_educativos(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  area text not null check (area in ('academica', 'tecnica')),
  asignado_por uuid not null default auth.uid() references auth.users(id),
  asignado_en timestamptz not null default now(),
  constraint coordinaciones_area_usuario_unique unique (centro_id, user_id, area)
);

create index asignaturas_centro_seccion_area_idx
  on public.asignaturas_centro (seccion_id, area, orden);

create index coordinaciones_area_user_idx
  on public.coordinaciones_area (user_id, centro_id);

revoke all on public.asignaturas_centro, public.coordinaciones_area from anon, public;
grant select, insert, update, delete on public.asignaturas_centro, public.coordinaciones_area to authenticated;

alter table public.asignaturas_centro enable row level security;
alter table public.coordinaciones_area enable row level security;

create policy "Acceso coordinaciones del centro"
  on public.coordinaciones_area
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.usuario_tiene_rol_centro(
      centro_id,
      array['administrador', 'director']::text[]
    )
  );

create policy "Administradores asignan coordinaciones"
  on public.coordinaciones_area
  for insert
  to authenticated
  with check (
    public.usuario_tiene_rol_centro(
      centro_id,
      array['administrador', 'director']::text[]
    )
    and exists (
      select 1
      from public.miembros_centros m
      where m.centro_id = coordinaciones_area.centro_id
        and m.user_id = coordinaciones_area.user_id
    )
  );

create policy "Administradores actualizan coordinaciones"
  on public.coordinaciones_area
  for update
  to authenticated
  using (
    public.usuario_tiene_rol_centro(
      centro_id,
      array['administrador', 'director']::text[]
    )
  )
  with check (
    public.usuario_tiene_rol_centro(
      centro_id,
      array['administrador', 'director']::text[]
    )
    and exists (
      select 1
      from public.miembros_centros m
      where m.centro_id = coordinaciones_area.centro_id
        and m.user_id = coordinaciones_area.user_id
    )
  );

create policy "Administradores retiran coordinaciones"
  on public.coordinaciones_area
  for delete
  to authenticated
  using (
    public.usuario_tiene_rol_centro(
      centro_id,
      array['administrador', 'director']::text[]
    )
  );

create or replace function public.usuario_puede_accion_seccion(
  p_seccion_id uuid,
  p_modulo text,
  p_accion text
)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select exists (
    select 1
    from public.secciones s
    where s.id = p_seccion_id
      and (
        public.usuario_tiene_rol_centro(
          s.centro_id,
          array['administrador', 'director']::text[]
        )
        or (
          s.docente_id = (select auth.uid())
          and public.usuario_tiene_rol_centro(
            s.centro_id,
            array['docente']::text[]
          )
        )
        or exists (
          select 1
          from public.coordinaciones_area ca
          where ca.centro_id = s.centro_id
            and ca.user_id = (select auth.uid())
            and exists (
              select 1
              from public.miembros_centros m
              where m.centro_id = ca.centro_id
                and m.user_id = ca.user_id
            )
            and (
              (
                ca.area = 'academica'
                and p_modulo in ('curriculo', 'calificaciones_academicas')
              )
              or (
                ca.area = 'tecnica'
                and p_modulo in ('curriculo_tecnico', 'calificaciones_tecnicas')
              )
            )
        )
        or (
          p_modulo = 'secciones'
          and p_accion = 'ver'
          and exists (
            select 1
            from public.asignaciones_roles_personalizados a
            join public.permisos_roles_personalizados p on p.rol_id = a.rol_id
            where a.centro_id = s.centro_id
              and a.seccion_id = s.id
              and a.user_id = (select auth.uid())
          )
        )
        or exists (
          select 1
          from public.asignaciones_roles_personalizados a
          join public.permisos_roles_personalizados p on p.rol_id = a.rol_id
          where a.centro_id = s.centro_id
            and a.seccion_id = s.id
            and a.user_id = (select auth.uid())
            and p.modulo = p_modulo
            and p.accion = p_accion
        )
      )
  );
$function$;

create policy "Ver asignaturas según área"
  on public.asignaturas_centro
  for select
  to authenticated
  using (
    public.usuario_puede_accion_seccion(
      seccion_id,
      case area
        when 'academica' then 'curriculo'
        else 'curriculo_tecnico'
      end,
      'ver'
    )
  );

create policy "Crear asignaturas según área"
  on public.asignaturas_centro
  for insert
  to authenticated
  with check (
    public.usuario_puede_accion_seccion(
      seccion_id,
      case area
        when 'academica' then 'curriculo'
        else 'curriculo_tecnico'
      end,
      'crear'
    )
  );

create policy "Editar asignaturas según área"
  on public.asignaturas_centro
  for update
  to authenticated
  using (
    public.usuario_puede_accion_seccion(
      seccion_id,
      case area
        when 'academica' then 'curriculo'
        else 'curriculo_tecnico'
      end,
      'editar'
    )
  )
  with check (
    public.usuario_puede_accion_seccion(
      seccion_id,
      case area
        when 'academica' then 'curriculo'
        else 'curriculo_tecnico'
      end,
      'editar'
    )
  );

create policy "Eliminar asignaturas según área"
  on public.asignaturas_centro
  for delete
  to authenticated
  using (
    public.usuario_puede_accion_seccion(
      seccion_id,
      case area
        when 'academica' then 'curriculo'
        else 'curriculo_tecnico'
      end,
      'eliminar'
    )
  );

alter table public.competencias_academicas
  add column asignatura_id uuid
  references public.asignaturas_centro(id) on delete set null;

alter table public.resultados_aprendizaje
  add column asignatura_id uuid
  references public.asignaturas_centro(id) on delete set null;

create index competencias_academicas_asignatura_idx
  on public.competencias_academicas (asignatura_id);

create index resultados_aprendizaje_asignatura_idx
  on public.resultados_aprendizaje (asignatura_id);

create function public.validar_area_asignatura_curricular()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if new.asignatura_id is not null and not exists (
    select 1
    from public.asignaturas_centro a
    where a.id = new.asignatura_id
      and a.seccion_id = new.seccion_id
      and a.area = tg_argv[0]
  ) then
    raise exception 'La asignatura debe pertenecer a la misma sección y área del registro.'
      using errcode = '23514';
  end if;

  return new;
end;
$function$;

create trigger validar_competencia_asignatura_area
  before insert or update of asignatura_id, seccion_id
  on public.competencias_academicas
  for each row
  execute function public.validar_area_asignatura_curricular('academica');

create trigger validar_resultado_asignatura_area
  before insert or update of asignatura_id, seccion_id
  on public.resultados_aprendizaje
  for each row
  execute function public.validar_area_asignatura_curricular('tecnica');

drop policy if exists "Permiso resultados aprendizaje crear" on public.resultados_aprendizaje;
drop policy if exists "Permiso resultados aprendizaje editar" on public.resultados_aprendizaje;
drop policy if exists "Permiso resultados aprendizaje eliminar" on public.resultados_aprendizaje;
drop policy if exists "Permiso resultados aprendizaje ver" on public.resultados_aprendizaje;

create policy "Permiso resultados aprendizaje crear"
  on public.resultados_aprendizaje
  for insert to authenticated
  with check (public.usuario_puede_accion_seccion(seccion_id, 'curriculo_tecnico', 'crear'));
create policy "Permiso resultados aprendizaje editar"
  on public.resultados_aprendizaje
  for update to authenticated
  using (public.usuario_puede_accion_seccion(seccion_id, 'curriculo_tecnico', 'editar'))
  with check (public.usuario_puede_accion_seccion(seccion_id, 'curriculo_tecnico', 'editar'));
create policy "Permiso resultados aprendizaje eliminar"
  on public.resultados_aprendizaje
  for delete to authenticated
  using (public.usuario_puede_accion_seccion(seccion_id, 'curriculo_tecnico', 'eliminar'));
create policy "Permiso resultados aprendizaje ver"
  on public.resultados_aprendizaje
  for select to authenticated
  using (public.usuario_puede_accion_seccion(seccion_id, 'curriculo_tecnico', 'ver'));

drop policy if exists "Permiso actividades aprendizaje crear" on public.actividades_resultados_aprendizaje;
drop policy if exists "Permiso actividades aprendizaje editar" on public.actividades_resultados_aprendizaje;
drop policy if exists "Permiso actividades aprendizaje eliminar" on public.actividades_resultados_aprendizaje;
drop policy if exists "Permiso actividades aprendizaje ver" on public.actividades_resultados_aprendizaje;

create policy "Permiso actividades aprendizaje crear"
  on public.actividades_resultados_aprendizaje
  for insert to authenticated
  with check (
    exists (
      select 1
      from public.resultados_aprendizaje ra
      where ra.id = actividades_resultados_aprendizaje.resultado_aprendizaje_id
        and public.usuario_puede_accion_seccion(ra.seccion_id, 'curriculo_tecnico', 'crear')
    )
  );
create policy "Permiso actividades aprendizaje editar"
  on public.actividades_resultados_aprendizaje
  for update to authenticated
  using (
    exists (
      select 1
      from public.resultados_aprendizaje ra
      where ra.id = actividades_resultados_aprendizaje.resultado_aprendizaje_id
        and public.usuario_puede_accion_seccion(ra.seccion_id, 'curriculo_tecnico', 'editar')
    )
  )
  with check (
    exists (
      select 1
      from public.resultados_aprendizaje ra
      where ra.id = actividades_resultados_aprendizaje.resultado_aprendizaje_id
        and public.usuario_puede_accion_seccion(ra.seccion_id, 'curriculo_tecnico', 'editar')
    )
  );
create policy "Permiso actividades aprendizaje eliminar"
  on public.actividades_resultados_aprendizaje
  for delete to authenticated
  using (
    exists (
      select 1
      from public.resultados_aprendizaje ra
      where ra.id = actividades_resultados_aprendizaje.resultado_aprendizaje_id
        and public.usuario_puede_accion_seccion(ra.seccion_id, 'curriculo_tecnico', 'eliminar')
    )
  );
create policy "Permiso actividades aprendizaje ver"
  on public.actividades_resultados_aprendizaje
  for select to authenticated
  using (
    exists (
      select 1
      from public.resultados_aprendizaje ra
      where ra.id = actividades_resultados_aprendizaje.resultado_aprendizaje_id
        and public.usuario_puede_accion_seccion(ra.seccion_id, 'curriculo_tecnico', 'ver')
    )
  );
