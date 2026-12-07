create or replace function public.gestionar_rol_miembro_centro(
  p_centro_id uuid,
  p_user_id uuid,
  p_rol text,
  p_asignar boolean
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_rol text := btrim(coalesce(p_rol, ''));
  v_rol_normalizado text;
  v_administradores integer;
  v_eliminados integer;
begin
  if (select auth.uid()) is null then
    raise exception using errcode = '42501', message = 'Se requiere una sesión autenticada.';
  end if;

  if p_centro_id is null or p_user_id is null or p_asignar is null then
    raise exception using errcode = '22023', message = 'Los datos del cambio de rol no son válidos.';
  end if;

  if v_rol = '' or length(v_rol) > 80 then
    raise exception using errcode = '22023', message = 'El rol indicado no es válido.';
  end if;

  if not exists (
    select 1
    from public.miembros_centros m
    where m.centro_id = p_centro_id
      and m.user_id = (select auth.uid())
      and lower(btrim(m.rol)) = 'administrador'
  ) then
    raise exception using errcode = '42501', message = 'Solo un administrador del centro puede cambiar roles.';
  end if;

  perform 1
  from public.centros_educativos c
  where c.id = p_centro_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'El centro indicado no existe.';
  end if;

  if not exists (
    select 1
    from public.miembros_centros m
    where m.centro_id = p_centro_id
      and m.user_id = (select auth.uid())
      and lower(btrim(m.rol)) = 'administrador'
  ) then
    raise exception using errcode = '42501', message = 'Solo un administrador del centro puede cambiar roles.';
  end if;

  if not exists (
    select 1
    from public.miembros_centros m
    where m.centro_id = p_centro_id
      and m.user_id = p_user_id
  ) then
    raise exception using errcode = '23503', message = 'El personal indicado no pertenece a este centro.';
  end if;

  v_rol_normalizado := lower(v_rol);
  if v_rol_normalizado in ('administrador', 'director', 'docente') then
    v_rol := v_rol_normalizado;
  elsif not exists (
    select 1
    from public.miembros_centros m
    where m.centro_id = p_centro_id
      and m.rol = v_rol
  ) then
    raise exception using errcode = '22023', message = 'El rol debe existir ya en este centro.';
  end if;

  if p_asignar then
    if exists (
      select 1
      from public.miembros_centros m
      where m.centro_id = p_centro_id
        and m.user_id = p_user_id
        and m.rol = v_rol
    ) then
      raise exception using errcode = '23505', message = 'El miembro ya tiene este rol.';
    end if;

    insert into public.miembros_centros (centro_id, user_id, rol, assigned_by)
    values (p_centro_id, p_user_id, v_rol, (select auth.uid()));

    insert into public.auditoria_miembros_centros (centro_id, target_user_id, actor_id, accion)
    values (p_centro_id, p_user_id, (select auth.uid()), 'autorizado');
  else
    if not exists (
      select 1
      from public.miembros_centros m
      where m.centro_id = p_centro_id
        and m.user_id = p_user_id
        and m.rol = v_rol
    ) then
      raise exception using errcode = 'P0002', message = 'El miembro no tiene este rol.';
    end if;

    if v_rol = 'administrador' then
      select count(*)
      into v_administradores
      from public.miembros_centros m
      where m.centro_id = p_centro_id
        and lower(btrim(m.rol)) = 'administrador';

      if v_administradores <= 1 then
        raise exception using errcode = '23514', message = 'El centro debe conservar al menos un administrador.';
      end if;
    end if;

    delete from public.miembros_centros m
    where m.centro_id = p_centro_id
      and m.user_id = p_user_id
      and m.rol = v_rol;

    get diagnostics v_eliminados = row_count;
    if v_eliminados = 0 then
      raise exception using errcode = 'P0002', message = 'El rol ya no está asignado al miembro.';
    end if;

    insert into public.auditoria_miembros_centros (centro_id, target_user_id, actor_id, accion)
    values (p_centro_id, p_user_id, (select auth.uid()), 'revocado');
  end if;
end;
$function$;

revoke all on function public.gestionar_rol_miembro_centro(uuid, uuid, text, boolean) from public, anon;
grant execute on function public.gestionar_rol_miembro_centro(uuid, uuid, text, boolean) to authenticated;
