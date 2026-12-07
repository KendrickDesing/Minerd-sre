grant update on public.centros_educativos to authenticated;

drop policy if exists "Administradores actualizan datos del centro" on public.centros_educativos;
create policy "Administradores actualizan datos del centro"
  on public.centros_educativos
  for update
  to authenticated
  using (
    public.usuario_tiene_rol_centro(
      id,
      array['administrador', 'director']::text[]
    )
  )
  with check (
    public.usuario_tiene_rol_centro(
      id,
      array['administrador', 'director']::text[]
    )
  );

grant select on public.roles_personalizados_centro,
  public.permisos_roles_personalizados,
  public.asignaciones_roles_personalizados
to authenticated;

alter table public.roles_personalizados_centro enable row level security;
alter table public.permisos_roles_personalizados enable row level security;
alter table public.asignaciones_roles_personalizados enable row level security;

drop policy if exists "Administradores consultan puestos del centro" on public.roles_personalizados_centro;
create policy "Administradores consultan puestos del centro"
  on public.roles_personalizados_centro
  for select
  to authenticated
  using (
    public.usuario_tiene_rol_centro(
      centro_id,
      array['administrador', 'director']::text[]
    )
  );

drop policy if exists "Administradores consultan privilegios de puestos" on public.permisos_roles_personalizados;
create policy "Administradores consultan privilegios de puestos"
  on public.permisos_roles_personalizados
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.roles_personalizados_centro r
      where r.id = permisos_roles_personalizados.rol_id
        and public.usuario_tiene_rol_centro(
          r.centro_id,
          array['administrador', 'director']::text[]
        )
    )
  );

drop policy if exists "Administradores consultan asignaciones de puestos" on public.asignaciones_roles_personalizados;
create policy "Administradores consultan asignaciones de puestos"
  on public.asignaciones_roles_personalizados
  for select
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
        or exists (
          select 1
          from public.asignaciones_roles_personalizados a
          join public.permisos_roles_personalizados p on p.rol_id = a.rol_id
          join public.miembros_centros m
            on m.centro_id = a.centro_id
            and m.user_id = a.user_id
          where a.centro_id = s.centro_id
            and a.seccion_id = s.id
            and a.user_id = (select auth.uid())
            and p.modulo = p_modulo
            and p.accion = p_accion
        )
      )
  );
$function$;

create or replace function public.guardar_rol_personalizado(
  p_centro_id uuid,
  p_rol_id uuid,
  p_nombre text,
  p_descripcion text,
  p_permisos jsonb
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_rol_id uuid;
begin
  if not public.usuario_tiene_rol_centro(
    p_centro_id,
    array['administrador', 'director']::text[]
  ) then
    raise exception using errcode = '42501', message = 'Solo administración o dirección puede gestionar puestos.';
  end if;

  if nullif(btrim(p_nombre), '') is null then
    raise exception using errcode = '22023', message = 'El nombre del puesto es obligatorio.';
  end if;

  if p_permisos is null or jsonb_typeof(p_permisos) <> 'array' then
    raise exception using errcode = '22023', message = 'La lista de privilegios no es válida.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_permisos) as x(modulo text, accion text)
    where coalesce(x.modulo, '') not in (
      'secciones',
      'estudiantes',
      'asistencia',
      'curriculo',
      'calificaciones_academicas',
      'curriculo_tecnico',
      'calificaciones_tecnicas',
      'incidencias'
    )
    or coalesce(x.accion, '') not in ('ver', 'crear', 'editar', 'eliminar')
    or (x.modulo = 'incidencias' and x.accion = 'eliminar')
  ) then
    raise exception using errcode = '22023', message = 'Se recibió un privilegio no admitido.';
  end if;

  if p_rol_id is null then
    insert into public.roles_personalizados_centro (
      centro_id,
      nombre,
      descripcion,
      creado_por
    )
    values (
      p_centro_id,
      btrim(p_nombre),
      nullif(btrim(p_descripcion), ''),
      (select auth.uid())
    )
    returning id into v_rol_id;
  else
    update public.roles_personalizados_centro
    set nombre = btrim(p_nombre),
        descripcion = nullif(btrim(p_descripcion), '')
    where id = p_rol_id
      and centro_id = p_centro_id
    returning id into v_rol_id;

    if v_rol_id is null then
      raise exception using errcode = 'P0002', message = 'El puesto no existe en este centro.';
    end if;
  end if;

  delete from public.permisos_roles_personalizados
  where rol_id = v_rol_id;

  insert into public.permisos_roles_personalizados (rol_id, modulo, accion)
  select distinct v_rol_id, x.modulo, x.accion
  from jsonb_to_recordset(p_permisos) as x(modulo text, accion text);

  return v_rol_id;
end;
$function$;

create or replace function public.asignar_rol_personalizado(
  p_centro_id uuid,
  p_rol_id uuid,
  p_user_id uuid,
  p_seccion_id uuid
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not public.usuario_tiene_rol_centro(
    p_centro_id,
    array['administrador', 'director']::text[]
  ) then
    raise exception using errcode = '42501', message = 'Solo administración o dirección puede asignar puestos.';
  end if;

  if not exists (
    select 1
    from public.roles_personalizados_centro r
    where r.id = p_rol_id
      and r.centro_id = p_centro_id
  ) then
    raise exception using errcode = '23503', message = 'El puesto seleccionado no pertenece a este centro.';
  end if;

  if not exists (
    select 1
    from public.miembros_centros m
    where m.centro_id = p_centro_id
      and m.user_id = p_user_id
  ) then
    raise exception using errcode = '23503', message = 'El personal seleccionado no pertenece a este centro.';
  end if;

  if not exists (
    select 1
    from public.secciones s
    where s.id = p_seccion_id
      and s.centro_id = p_centro_id
  ) then
    raise exception using errcode = '23503', message = 'La sección seleccionada no pertenece a este centro.';
  end if;

  if not exists (
    select 1
    from public.asignaciones_roles_personalizados a
    where a.centro_id = p_centro_id
      and a.rol_id = p_rol_id
      and a.user_id = p_user_id
      and a.seccion_id = p_seccion_id
  ) then
    insert into public.asignaciones_roles_personalizados (
      centro_id,
      rol_id,
      user_id,
      seccion_id,
      asignado_por
    )
    values (
      p_centro_id,
      p_rol_id,
      p_user_id,
      p_seccion_id,
      (select auth.uid())
    );
  end if;
end;
$function$;

create or replace function public.retirar_asignacion_rol_personalizado(
  p_centro_id uuid,
  p_rol_id uuid,
  p_user_id uuid,
  p_seccion_id uuid
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_deleted integer;
begin
  if not public.usuario_tiene_rol_centro(
    p_centro_id,
    array['administrador', 'director']::text[]
  ) then
    raise exception using errcode = '42501', message = 'Solo administración o dirección puede retirar puestos.';
  end if;

  delete from public.asignaciones_roles_personalizados a
  where a.centro_id = p_centro_id
    and a.rol_id = p_rol_id
    and a.user_id = p_user_id
    and a.seccion_id = p_seccion_id;

  get diagnostics v_deleted = row_count;
  if v_deleted = 0 then
    raise exception using errcode = 'P0002', message = 'La asignación ya no existe.';
  end if;
end;
$function$;

revoke all on function public.guardar_rol_personalizado(uuid, uuid, text, text, jsonb) from public, anon;
revoke all on function public.asignar_rol_personalizado(uuid, uuid, uuid, uuid) from public, anon;
revoke all on function public.retirar_asignacion_rol_personalizado(uuid, uuid, uuid, uuid) from public, anon;

grant execute on function public.guardar_rol_personalizado(uuid, uuid, text, text, jsonb) to authenticated;
grant execute on function public.asignar_rol_personalizado(uuid, uuid, uuid, uuid) to authenticated;
grant execute on function public.retirar_asignacion_rol_personalizado(uuid, uuid, uuid, uuid) to authenticated;
