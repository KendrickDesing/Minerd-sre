create table public.seguimientos_tardanzas (
  id uuid primary key default gen_random_uuid(),
  asistencia_id uuid not null unique references public.asistencia(id) on delete cascade,
  centro_id uuid not null references public.centros_educativos(id) on delete cascade,
  seccion_id uuid not null references public.secciones(id) on delete cascade,
  estudiante_id uuid not null references public.estudiantes(id) on delete cascade,
  motivo text not null check (length(btrim(motivo)) > 0),
  acuerdos text not null check (length(btrim(acuerdos)) > 0),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'atendido')),
  registrado_por uuid not null default auth.uid() references auth.users(id),
  atendido_por uuid references auth.users(id),
  atendido_en timestamptz,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  check (
    (estado = 'atendido' and atendido_por is not null and atendido_en is not null)
    or (estado = 'pendiente' and atendido_por is null and atendido_en is null)
  )
);

create index seguimientos_tardanzas_seccion_estado_idx
  on public.seguimientos_tardanzas (seccion_id, estado, creado_en desc);
create index seguimientos_tardanzas_estudiante_idx
  on public.seguimientos_tardanzas (estudiante_id, creado_en desc);

revoke all on public.seguimientos_tardanzas from anon, public;
grant select, insert, update on public.seguimientos_tardanzas to authenticated;

alter table public.seguimientos_tardanzas enable row level security;

create function public.validar_seguimiento_tardanza()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  asistencia_seccion_id uuid;
  asistencia_estudiante_id uuid;
  asistencia_estado text;
begin
  if tg_op = 'UPDATE' and (
    new.id is distinct from old.id
    or new.asistencia_id is distinct from old.asistencia_id
    or new.centro_id is distinct from old.centro_id
    or new.seccion_id is distinct from old.seccion_id
    or new.estudiante_id is distinct from old.estudiante_id
    or new.registrado_por is distinct from old.registrado_por
    or new.creado_en is distinct from old.creado_en
  ) then
    raise exception 'La asociación del seguimiento y su autor original no se pueden cambiar.'
      using errcode = '23514';
  end if;

  select a.seccion_id, a.estudiante_id, lower(a.estado)
    into asistencia_seccion_id, asistencia_estudiante_id, asistencia_estado
  from public.asistencia a
  where a.id = new.asistencia_id;

  if not found or asistencia_estado not in ('tardanza', 'tarde', 'retraso') then
    raise exception 'El seguimiento debe pertenecer a un registro de tardanza.'
      using errcode = '23514';
  end if;

  if asistencia_seccion_id is distinct from new.seccion_id
    or asistencia_estudiante_id is distinct from new.estudiante_id
    or not exists (
      select 1
      from public.secciones s
      where s.id = new.seccion_id
        and s.centro_id = new.centro_id
    )
    or not exists (
      select 1
      from public.estudiantes e
      where e.id = new.estudiante_id
        and e.seccion_id = new.seccion_id
    )
  then
    raise exception 'El estudiante, la sección y el centro deben coincidir con la asistencia.'
      using errcode = '23514';
  end if;

  if new.estado = 'atendido' then
    if tg_op = 'UPDATE' and old.estado = 'atendido' then
      new.atendido_en = old.atendido_en;
      new.atendido_por = old.atendido_por;
    else
      new.atendido_en = now();
      new.atendido_por = auth.uid();
    end if;
  else
    new.atendido_en = null;
    new.atendido_por = null;
  end if;

  new.actualizado_en = now();
  return new;
end;
$function$;

revoke all on function public.validar_seguimiento_tardanza() from public, anon, authenticated;

create trigger validar_seguimiento_tardanza
  before insert or update on public.seguimientos_tardanzas
  for each row
  execute function public.validar_seguimiento_tardanza();

create policy "Ver seguimientos de tardanzas autorizados"
  on public.seguimientos_tardanzas
  for select to authenticated
  using (public.usuario_puede_accion_seccion(seccion_id, 'asistencia', 'ver'));

create policy "Crear seguimientos de tardanzas autorizados"
  on public.seguimientos_tardanzas
  for insert to authenticated
  with check (
    registrado_por = (select auth.uid())
    and public.usuario_puede_accion_seccion(seccion_id, 'asistencia', 'crear')
  );

create policy "Actualizar seguimientos de tardanzas autorizados"
  on public.seguimientos_tardanzas
  for update to authenticated
  using (public.usuario_puede_accion_seccion(seccion_id, 'asistencia', 'editar'))
  with check (public.usuario_puede_accion_seccion(seccion_id, 'asistencia', 'editar'));

notify pgrst, 'reload schema';
