alter table public.estudiantes
  add column if not exists fecha_nacimiento date,
  add column if not exists lugar_nacimiento text,
  add column if not exists nacionalidad text,
  add column if not exists domicilio text,
  add column if not exists telefono_contacto text,
  add column if not exists contacto_emergencia text,
  add column if not exists parentesco_emergencia text;

create table public.especificaciones_curriculares (
  id uuid primary key default gen_random_uuid(),
  seccion_id uuid not null references public.secciones(id) on delete cascade,
  asignatura_id uuid not null references public.asignaturas_centro(id) on delete cascade,
  area text not null check (area in ('academica', 'tecnica')),
  periodo text not null check (periodo in ('P1', 'P2', 'P3', 'P4')),
  contenidos text not null check (length(btrim(contenidos)) > 0),
  competencias_resultados text,
  estrategias text,
  evidencias text,
  observaciones text,
  registrado_por uuid not null default auth.uid() references auth.users(id),
  registrado_en timestamptz not null default now()
);

create index especificaciones_curriculares_scope_idx
  on public.especificaciones_curriculares (seccion_id, area, periodo);

create table public.registros_experiencia_docente (
  id uuid primary key default gen_random_uuid(),
  seccion_id uuid not null references public.secciones(id) on delete cascade,
  asignatura_id uuid references public.asignaturas_centro(id) on delete set null,
  area text not null check (area in ('academica', 'tecnica')),
  tipo text not null check (tipo in ('practica_docente', 'experiencia')),
  fecha date not null,
  periodo text check (periodo in ('P1', 'P2', 'P3', 'P4')),
  titulo text not null check (length(btrim(titulo)) > 0),
  descripcion text not null check (length(btrim(descripcion)) > 0),
  estrategias text,
  evidencias text,
  reflexion text,
  registrado_por uuid not null default auth.uid() references auth.users(id),
  registrado_en timestamptz not null default now()
);

create index registros_experiencia_docente_scope_idx
  on public.registros_experiencia_docente (seccion_id, area, tipo, fecha desc);

create table public.evaluaciones_especiales (
  id uuid primary key default gen_random_uuid(),
  seccion_id uuid not null references public.secciones(id) on delete cascade,
  estudiante_id uuid not null references public.estudiantes(id) on delete cascade,
  asignatura_id uuid not null references public.asignaturas_centro(id),
  area text not null check (area in ('academica', 'tecnica')),
  tipo text not null check (tipo in ('completiva', 'extraordinaria')),
  anio_escolar text not null check (length(btrim(anio_escolar)) > 0),
  fecha date not null,
  asistencia text not null check (asistencia in ('presente', 'ausente', 'excusa')),
  calificacion numeric(5,2) check (calificacion between 0 and 100),
  observaciones text,
  registrado_por uuid not null default auth.uid() references auth.users(id),
  registrado_en timestamptz not null default now()
);

create index evaluaciones_especiales_scope_idx
  on public.evaluaciones_especiales (seccion_id, anio_escolar, tipo, fecha);

create function public.validar_registro_curricular()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not exists (
    select 1
    from public.asignaturas_centro a
    where a.id = new.asignatura_id
      and a.seccion_id = new.seccion_id
      and a.area = new.area
  ) then
    raise exception 'La asignatura debe pertenecer a la misma sección y área del registro.'
      using errcode = '23514';
  end if;
  return new;
end;
$function$;

create trigger validar_especificacion_curricular
  before insert or update of seccion_id, asignatura_id, area
  on public.especificaciones_curriculares
  for each row
  execute function public.validar_registro_curricular();

create trigger validar_experiencia_docente
  before insert or update of seccion_id, asignatura_id, area
  on public.registros_experiencia_docente
  for each row
  when (new.asignatura_id is not null)
  execute function public.validar_registro_curricular();

create function public.validar_alcance_evaluacion_especial()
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

  if new.asignatura_id is not null and not exists (
    select 1
    from public.asignaturas_centro a
    where a.id = new.asignatura_id
      and a.seccion_id = new.seccion_id
      and a.area = new.area
  ) then
    raise exception 'La asignatura debe pertenecer a la misma sección y área de la evaluación.'
      using errcode = '23514';
  end if;

  return new;
end;
$function$;

create trigger validar_evaluacion_especial
  before insert or update of seccion_id, estudiante_id, asignatura_id, area
  on public.evaluaciones_especiales
  for each row
  execute function public.validar_alcance_evaluacion_especial();

revoke all on public.especificaciones_curriculares,
  public.registros_experiencia_docente,
  public.evaluaciones_especiales from anon, public;
grant select, insert, update, delete on public.especificaciones_curriculares,
  public.registros_experiencia_docente,
  public.evaluaciones_especiales to authenticated;

alter table public.especificaciones_curriculares enable row level security;
alter table public.registros_experiencia_docente enable row level security;
alter table public.evaluaciones_especiales enable row level security;

create policy "Ver especificaciones curriculares autorizadas"
  on public.especificaciones_curriculares
  for select to authenticated
  using (
    public.usuario_puede_accion_seccion(
      seccion_id,
      case area when 'academica' then 'curriculo' else 'curriculo_tecnico' end,
      'ver'
    )
  );

create policy "Crear especificaciones curriculares autorizadas"
  on public.especificaciones_curriculares
  for insert to authenticated
  with check (
    registrado_por = (select auth.uid())
    and
    public.usuario_puede_accion_seccion(
      seccion_id,
      case area when 'academica' then 'curriculo' else 'curriculo_tecnico' end,
      'crear'
    )
  );

create policy "Editar especificaciones curriculares autorizadas"
  on public.especificaciones_curriculares
  for update to authenticated
  using (public.usuario_puede_accion_seccion(
    seccion_id,
    case area when 'academica' then 'curriculo' else 'curriculo_tecnico' end,
    'editar'
  ))
  with check (public.usuario_puede_accion_seccion(
    seccion_id,
    case area when 'academica' then 'curriculo' else 'curriculo_tecnico' end,
    'editar'
  ));

create policy "Eliminar especificaciones curriculares autorizadas"
  on public.especificaciones_curriculares
  for delete to authenticated
  using (public.usuario_puede_accion_seccion(
    seccion_id,
    case area when 'academica' then 'curriculo' else 'curriculo_tecnico' end,
    'eliminar'
  ));

create policy "Ver registros de experiencia docente autorizados"
  on public.registros_experiencia_docente
  for select to authenticated
  using (
    public.usuario_puede_accion_seccion(
      seccion_id,
      case area when 'academica' then 'curriculo' else 'curriculo_tecnico' end,
      'ver'
    )
  );

create policy "Crear registros de experiencia docente autorizados"
  on public.registros_experiencia_docente
  for insert to authenticated
  with check (
    registrado_por = (select auth.uid())
    and
    public.usuario_puede_accion_seccion(
      seccion_id,
      case area when 'academica' then 'curriculo' else 'curriculo_tecnico' end,
      'crear'
    )
  );

create policy "Editar registros de experiencia docente autorizados"
  on public.registros_experiencia_docente
  for update to authenticated
  using (public.usuario_puede_accion_seccion(
    seccion_id,
    case area when 'academica' then 'curriculo' else 'curriculo_tecnico' end,
    'editar'
  ))
  with check (public.usuario_puede_accion_seccion(
    seccion_id,
    case area when 'academica' then 'curriculo' else 'curriculo_tecnico' end,
    'editar'
  ));

create policy "Eliminar registros de experiencia docente autorizados"
  on public.registros_experiencia_docente
  for delete to authenticated
  using (public.usuario_puede_accion_seccion(
    seccion_id,
    case area when 'academica' then 'curriculo' else 'curriculo_tecnico' end,
    'eliminar'
  ));

create policy "Ver evaluaciones especiales autorizadas"
  on public.evaluaciones_especiales
  for select to authenticated
  using (
    public.usuario_puede_accion_seccion(
      seccion_id,
      case area when 'academica' then 'calificaciones_academicas' else 'calificaciones_tecnicas' end,
      'ver'
    )
  );

create policy "Crear evaluaciones especiales autorizadas"
  on public.evaluaciones_especiales
  for insert to authenticated
  with check (
    registrado_por = (select auth.uid())
    and
    public.usuario_puede_accion_seccion(
      seccion_id,
      case area when 'academica' then 'calificaciones_academicas' else 'calificaciones_tecnicas' end,
      'crear'
    )
  );

create policy "Editar evaluaciones especiales autorizadas"
  on public.evaluaciones_especiales
  for update to authenticated
  using (public.usuario_puede_accion_seccion(
    seccion_id,
    case area when 'academica' then 'calificaciones_academicas' else 'calificaciones_tecnicas' end,
    'editar'
  ))
  with check (public.usuario_puede_accion_seccion(
    seccion_id,
    case area when 'academica' then 'calificaciones_academicas' else 'calificaciones_tecnicas' end,
    'editar'
  ));

create policy "Eliminar evaluaciones especiales autorizadas"
  on public.evaluaciones_especiales
  for delete to authenticated
  using (public.usuario_puede_accion_seccion(
    seccion_id,
    case area when 'academica' then 'calificaciones_academicas' else 'calificaciones_tecnicas' end,
    'eliminar'
  ));
