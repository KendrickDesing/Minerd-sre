alter table public.estudiantes
  add column if not exists correo_institucional text;

alter table public.estudiantes
  add constraint estudiantes_correo_institucional_check
  check (
    correo_institucional is null
    or (
      btrim(correo_institucional) = correo_institucional
      and correo_institucional ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    )
  );

create unique index if not exists estudiantes_correo_institucional_unique_idx
  on public.estudiantes (lower(btrim(correo_institucional)))
  where correo_institucional is not null and btrim(correo_institucional) <> '';

create table public.cuentas_estudiantes (
  estudiante_id uuid primary key references public.estudiantes(id) on delete cascade,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  vinculada_por uuid not null references auth.users(id),
  vinculada_en timestamptz not null default now()
);

alter table public.cuentas_estudiantes enable row level security;
revoke all on public.cuentas_estudiantes from anon, public, authenticated;
grant select (estudiante_id, user_id) on public.cuentas_estudiantes to authenticated;
grant all on public.cuentas_estudiantes to service_role;

create function public.usuario_puede_administrar_estudiante(p_estudiante_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select exists (
    select 1
    from public.estudiantes e
    join public.secciones s on s.id = e.seccion_id
    where e.id = p_estudiante_id
      and public.usuario_tiene_rol_centro(
        s.centro_id,
        array['administrador', 'director']::text[]
      )
  );
$function$;

revoke all on function public.usuario_puede_administrar_estudiante(uuid) from public, anon;
grant execute on function public.usuario_puede_administrar_estudiante(uuid) to authenticated;

create policy "Usuarios consultan vínculos autorizados"
  on public.cuentas_estudiantes
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.usuario_puede_administrar_estudiante(estudiante_id)
  );

create table public.avisos_estudiantes (
  id uuid primary key default gen_random_uuid(),
  incidencia_id uuid unique references public.incidencias(id) on delete cascade,
  asistencia_id uuid unique references public.asistencia(id) on delete cascade,
  estudiante_id uuid not null references public.estudiantes(id) on delete cascade,
  fecha date not null default current_date,
  titulo text not null default 'Aviso del centro',
  mensaje text not null check (length(btrim(mensaje)) > 0),
  registrado_por uuid not null default auth.uid() references auth.users(id),
  registrado_en timestamptz not null default now(),
  check ((incidencia_id is not null) <> (asistencia_id is not null))
);

create index avisos_estudiantes_estudiante_fecha_idx
  on public.avisos_estudiantes (estudiante_id, fecha desc);

create function public.validar_aviso_estudiante()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if new.incidencia_id is not null and not exists (
    select 1
    from public.incidencias i
    where i.id = new.incidencia_id
      and i.estudiante_id = new.estudiante_id
      and i.tipo_afectado = 'estudiante'
  ) then
    raise exception 'El aviso debe corresponder al estudiante afectado por la incidencia.'
      using errcode = '23514';
  end if;

  if new.asistencia_id is not null and not exists (
    select 1
    from public.asistencia a
    where a.id = new.asistencia_id
      and a.estudiante_id = new.estudiante_id
  ) then
    raise exception 'El aviso debe corresponder al estudiante del registro de asistencia.'
      using errcode = '23514';
  end if;

  return new;
end;
$function$;

create trigger validar_aviso_estudiante
  before insert or update of incidencia_id, estudiante_id
  on public.avisos_estudiantes
  for each row
  execute function public.validar_aviso_estudiante();

revoke all on public.avisos_estudiantes from anon, public;
grant select, insert, update, delete on public.avisos_estudiantes to authenticated;
alter table public.avisos_estudiantes enable row level security;

create policy "Personal autorizado consulta avisos"
  on public.avisos_estudiantes
  for select to authenticated
  using (
    public.usuario_puede_acceder_incidencia(incidencia_id, 'ver')
    or exists (
      select 1
      from public.asistencia a
      where a.id = avisos_estudiantes.asistencia_id
        and public.usuario_puede_accion_seccion(a.seccion_id, 'asistencia', 'ver')
    )
  );

create policy "Personal autorizado crea avisos"
  on public.avisos_estudiantes
  for insert to authenticated
  with check (
    registrado_por = (select auth.uid())
    and (
      public.usuario_puede_acceder_incidencia(incidencia_id, 'crear')
      or public.usuario_puede_acceder_incidencia(incidencia_id, 'editar')
      or exists (
        select 1
        from public.asistencia a
        where a.id = avisos_estudiantes.asistencia_id
          and (
            public.usuario_puede_accion_seccion(a.seccion_id, 'asistencia', 'crear')
            or public.usuario_puede_accion_seccion(a.seccion_id, 'asistencia', 'editar')
          )
      )
    )
  );

create policy "Personal autorizado actualiza avisos"
  on public.avisos_estudiantes
  for update to authenticated
  using (
    public.usuario_puede_acceder_incidencia(incidencia_id, 'editar')
    or exists (
      select 1 from public.asistencia a
      where a.id = avisos_estudiantes.asistencia_id
        and public.usuario_puede_accion_seccion(a.seccion_id, 'asistencia', 'editar')
    )
  )
  with check (
    public.usuario_puede_acceder_incidencia(incidencia_id, 'editar')
    or exists (
      select 1 from public.asistencia a
      where a.id = avisos_estudiantes.asistencia_id
        and public.usuario_puede_accion_seccion(a.seccion_id, 'asistencia', 'editar')
    )
  );

create policy "Personal autorizado elimina avisos"
  on public.avisos_estudiantes
  for delete to authenticated
  using (
    public.usuario_puede_acceder_incidencia(incidencia_id, 'editar')
    or exists (
      select 1 from public.asistencia a
      where a.id = avisos_estudiantes.asistencia_id
        and public.usuario_puede_accion_seccion(a.seccion_id, 'asistencia', 'editar')
    )
  );

create or replace function public.portal_estudiante_resumen()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select jsonb_build_object(
    'student', (
      select jsonb_build_object(
        'id', e.id,
        'nombres', e.nombres,
        'apellidos', e.apellidos,
        'matricula', e.matricula,
        'numero_lista', e.numero_lista
      )
      from public.estudiantes e
      where e.id = ce.estudiante_id
    ),
    'section', (
      select jsonb_build_object(
        'id', s.id,
        'grado', s.grado,
        'seccion', s.seccion,
        'anio_escolar', s.anio_escolar,
        'modulo_formativo', s.modulo_formativo
      )
      from public.estudiantes e
      join public.secciones s on s.id = e.seccion_id
      where e.id = ce.estudiante_id
    ),
    'center', (
      select jsonb_build_object(
        'nombre', c.nombre,
        'codigo_institucional', c.codigo_institucional
      )
      from public.estudiantes e
      join public.secciones s on s.id = e.seccion_id
      join public.centros_educativos c on c.id = s.centro_id
      where e.id = ce.estudiante_id
    ),
    'attendance', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id,
        'fecha', a.fecha,
        'estado', a.estado
      ) order by a.fecha desc, a.id)
      from public.asistencia a
      where a.estudiante_id = ce.estudiante_id
    ), '[]'::jsonb),
    'periodGrades', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id,
        'periodo', g.periodo,
        'resultado', g.resultado_aprendizaje,
        'nota', g.nota,
        'fecha', g.created_at
      ) order by g.created_at desc)
      from public.calificaciones_periodo g
      where g.estudiante_id = ce.estudiante_id
    ), '[]'::jsonb),
    'academicGrades', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id,
        'periodo', g.periodo,
        'nota', g.nota,
        'recuperacion', g.recuperacion_pedagogica,
        'competencia', coalesce(c.nombre, 'Competencia'),
        'asignatura', a.nombre,
        'fecha', g.created_at
      ) order by g.created_at desc)
      from public.calificaciones_competencias g
      join public.competencias_academicas c on c.id = g.competencia_id
      left join public.asignaturas_centro a on a.id = c.asignatura_id
      where g.estudiante_id = ce.estudiante_id
    ), '[]'::jsonb),
    'technicalGrades', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id,
        'puntos', g.puntos,
        'puntos_maximos', act.puntos_maximos,
        'actividad', act.nombre,
        'resultado', ra.nombre,
        'asignatura', a.nombre,
        'fecha', g.created_at
      ) order by g.created_at desc)
      from public.calificaciones_actividades_resultados g
      join public.actividades_resultados_aprendizaje act on act.id = g.actividad_id
      join public.resultados_aprendizaje ra on ra.id = act.resultado_aprendizaje_id
      left join public.asignaturas_centro a on a.id = ra.asignatura_id
      where g.estudiante_id = ce.estudiante_id
    ), '[]'::jsonb),
    'specialEvaluations', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', ev.id,
        'area', ev.area,
        'tipo', ev.tipo,
        'anio_escolar', ev.anio_escolar,
        'fecha', ev.fecha,
        'asistencia', ev.asistencia,
        'calificacion', ev.calificacion,
        'asignatura', a.nombre
      ) order by ev.fecha desc)
      from public.evaluaciones_especiales ev
      join public.asignaturas_centro a on a.id = ev.asignatura_id
      where ev.estudiante_id = ce.estudiante_id
    ), '[]'::jsonb),
    'notices', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', av.id,
        'fecha', av.fecha,
        'titulo', av.titulo,
        'mensaje', av.mensaje
      ) order by av.fecha desc, av.registrado_en desc)
      from public.avisos_estudiantes av
      where av.estudiante_id = ce.estudiante_id
    ), '[]'::jsonb)
  )
  from public.cuentas_estudiantes ce
  where ce.user_id = (select auth.uid())
  limit 1;
$function$;

revoke all on function public.portal_estudiante_resumen() from public, anon;
grant execute on function public.portal_estudiante_resumen() to authenticated;
