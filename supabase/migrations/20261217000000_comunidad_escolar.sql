create table public.comunidad_publicaciones (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  centro_id uuid not null references public.centros_educativos(id) on delete cascade,
  contenido text not null check (length(btrim(contenido)) between 1 and 3000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index comunidad_publicaciones_feed_idx
  on public.comunidad_publicaciones (created_at desc);
create index comunidad_publicaciones_centro_idx
  on public.comunidad_publicaciones (centro_id, created_at desc);

create table public.comunidad_comentarios (
  id uuid primary key default gen_random_uuid(),
  publicacion_id uuid not null references public.comunidad_publicaciones(id) on delete cascade,
  autor_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contenido text not null check (length(btrim(contenido)) between 1 and 1500),
  created_at timestamptz not null default now()
);

create index comunidad_comentarios_publicacion_idx
  on public.comunidad_comentarios (publicacion_id, created_at);

create table public.comunidad_reacciones (
  publicacion_id uuid not null references public.comunidad_publicaciones(id) on delete cascade,
  usuario_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (publicacion_id, usuario_id)
);

create table public.comunidad_grupos (
  id uuid primary key default gen_random_uuid(),
  centro_id uuid not null references public.centros_educativos(id) on delete cascade,
  nombre text not null check (length(btrim(nombre)) between 3 and 100),
  descripcion text not null default '' check (length(btrim(descripcion)) <= 1000),
  moderador_id uuid not null default auth.uid() references auth.users(id),
  moderado boolean not null default true check (moderado),
  created_at timestamptz not null default now()
);

create index comunidad_grupos_created_idx on public.comunidad_grupos (created_at desc);

create table public.comunidad_grupos_miembros (
  grupo_id uuid not null references public.comunidad_grupos(id) on delete cascade,
  usuario_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (grupo_id, usuario_id)
);

create table public.comunidad_mensajes_grupos (
  id uuid primary key default gen_random_uuid(),
  grupo_id uuid not null references public.comunidad_grupos(id) on delete cascade,
  autor_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contenido text not null check (length(btrim(contenido)) between 1 and 3000),
  created_at timestamptz not null default now()
);

create index comunidad_mensajes_grupos_feed_idx
  on public.comunidad_mensajes_grupos (grupo_id, created_at);

create table public.comunidad_eventos (
  id uuid primary key default gen_random_uuid(),
  centro_id uuid not null references public.centros_educativos(id) on delete cascade,
  grupo_id uuid references public.comunidad_grupos(id) on delete set null,
  creador_id uuid not null default auth.uid() references auth.users(id),
  titulo text not null check (length(btrim(titulo)) between 3 and 150),
  descripcion text not null default '' check (length(btrim(descripcion)) <= 2000),
  lugar text not null default '' check (length(btrim(lugar)) <= 200),
  inicia_en timestamptz not null,
  termina_en timestamptz,
  created_at timestamptz not null default now(),
  check (termina_en is null or termina_en >= inicia_en)
);

create index comunidad_eventos_inicio_idx on public.comunidad_eventos (inicia_en);

create table public.comunidad_solicitudes_mensaje (
  id uuid primary key default gen_random_uuid(),
  solicitante_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  destinatario_id uuid not null references auth.users(id) on delete cascade,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aceptada', 'rechazada')),
  created_at timestamptz not null default now(),
  respondida_en timestamptz,
  check (solicitante_id <> destinatario_id)
);

create unique index comunidad_solicitudes_par_unico_idx
  on public.comunidad_solicitudes_mensaje (
    least(solicitante_id, destinatario_id),
    greatest(solicitante_id, destinatario_id)
  )
  where estado <> 'rechazada';
create index comunidad_solicitudes_destinatario_idx
  on public.comunidad_solicitudes_mensaje (destinatario_id, estado, created_at desc);

create table public.comunidad_mensajes_privados (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null references public.comunidad_solicitudes_mensaje(id) on delete cascade,
  autor_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contenido text not null check (length(btrim(contenido)) between 1 and 3000),
  created_at timestamptz not null default now()
);

create index comunidad_mensajes_privados_solicitud_idx
  on public.comunidad_mensajes_privados (solicitud_id, created_at);

create table public.comunidad_reportes (
  id uuid primary key default gen_random_uuid(),
  publicacion_id uuid not null references public.comunidad_publicaciones(id) on delete cascade,
  reportante_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  motivo text not null check (motivo in ('acoso', 'contenido_inapropiado', 'spam', 'privacidad', 'otro')),
  detalle text not null default '' check (length(btrim(detalle)) <= 1000),
  created_at timestamptz not null default now(),
  unique (publicacion_id, reportante_id)
);

create function public.comunidad_es_usuario_verificado()
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select (select auth.uid()) is not null
    and (
      exists (
        select 1
        from public.miembros_centros m
        where m.user_id = (select auth.uid())
      )
      or exists (
        select 1
        from public.cuentas_estudiantes ce
        join public.estudiantes e on e.id = ce.estudiante_id
        join public.secciones s on s.id = e.seccion_id
        where ce.user_id = (select auth.uid())
      )
    );
$function$;

create function public.comunidad_es_personal()
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select exists (
    select 1
    from public.miembros_centros m
    where m.user_id = (select auth.uid())
  );
$function$;

create function public.comunidad_es_estudiante()
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select exists (
    select 1
    from public.cuentas_estudiantes ce
    join public.estudiantes e on e.id = ce.estudiante_id
    join public.secciones s on s.id = e.seccion_id
    where ce.user_id = (select auth.uid())
  );
$function$;

create function public.comunidad_tiene_acceso_centro(p_centro_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select p_centro_id is not null
    and (
      exists (
        select 1
        from public.miembros_centros m
        where m.user_id = (select auth.uid())
          and m.centro_id = p_centro_id
      )
      or exists (
        select 1
        from public.cuentas_estudiantes ce
        join public.estudiantes e on e.id = ce.estudiante_id
        join public.secciones s on s.id = e.seccion_id
        where ce.user_id = (select auth.uid())
          and s.centro_id = p_centro_id
      )
    );
$function$;

create function public.comunidad_es_estudiante_usuario(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select exists (
    select 1
    from public.cuentas_estudiantes ce
    join public.estudiantes e on e.id = ce.estudiante_id
    join public.secciones s on s.id = e.seccion_id
    where ce.user_id = p_user_id
  );
$function$;

create function public.comunidad_crear_grupo(
  p_centro_id uuid,
  p_nombre text,
  p_descripcion text default ''
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_grupo_id uuid;
begin
  if (select auth.uid()) is null
    or not public.comunidad_es_personal()
    or not public.comunidad_tiene_acceso_centro(p_centro_id) then
    raise exception using errcode = '42501',
      message = 'Solo el personal verificado del centro puede crear grupos moderados.';
  end if;

  if nullif(btrim(p_nombre), '') is null
    or length(btrim(p_nombre)) > 100
    or length(btrim(coalesce(p_descripcion, ''))) > 1000 then
    raise exception using errcode = '22023', message = 'El nombre o la descripción del grupo no son válidos.';
  end if;

  insert into public.comunidad_grupos (centro_id, nombre, descripcion, moderador_id)
  values (p_centro_id, btrim(p_nombre), btrim(coalesce(p_descripcion, '')), (select auth.uid()))
  returning id into v_grupo_id;

  insert into public.comunidad_grupos_miembros (grupo_id, usuario_id)
  values (v_grupo_id, (select auth.uid()));

  return v_grupo_id;
end;
$function$;

create function public.comunidad_validar_solicitud_mensaje()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if tg_op = 'INSERT' then
    if new.solicitante_id <> (select auth.uid())
      or not public.comunidad_es_usuario_verificado()
      or not public.comunidad_es_estudiante()
      or not public.comunidad_es_estudiante_usuario(new.destinatario_id) then
      raise exception using errcode = '42501',
        message = 'Las solicitudes de mensaje 1:1 solo están disponibles entre cuentas estudiantiles verificadas.';
    end if;
  elsif tg_op = 'UPDATE' then
    if old.destinatario_id <> (select auth.uid())
      or old.estado <> 'pendiente'
      or new.solicitante_id <> old.solicitante_id
      or new.destinatario_id <> old.destinatario_id
      or new.estado not in ('aceptada', 'rechazada') then
      raise exception using errcode = '42501',
        message = 'Solo el destinatario puede responder una solicitud pendiente.';
    end if;
    new.respondida_en := now();
  end if;

  return new;
end;
$function$;

create trigger comunidad_validar_solicitud_mensaje
  before insert or update on public.comunidad_solicitudes_mensaje
  for each row execute function public.comunidad_validar_solicitud_mensaje();

create function public.comunidad_validar_mensaje_privado()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_solicitud public.comunidad_solicitudes_mensaje%rowtype;
begin
  select *
  into v_solicitud
  from public.comunidad_solicitudes_mensaje
  where id = new.solicitud_id
    and estado = 'aceptada';

  if not found
    or new.autor_id <> (select auth.uid())
    or new.autor_id not in (v_solicitud.solicitante_id, v_solicitud.destinatario_id)
    or not public.comunidad_es_estudiante()
    or not public.comunidad_es_estudiante_usuario(v_solicitud.solicitante_id)
    or not public.comunidad_es_estudiante_usuario(v_solicitud.destinatario_id) then
    raise exception using errcode = '42501',
      message = 'Los mensajes privados requieren una solicitud aceptada entre dos cuentas estudiantiles.';
  end if;

  return new;
end;
$function$;

create trigger comunidad_validar_mensaje_privado
  before insert on public.comunidad_mensajes_privados
  for each row execute function public.comunidad_validar_mensaje_privado();

create function public.comunidad_perfil_actual(p_centro_id uuid default null)
returns table (
  user_id uuid,
  nombre text,
  rol text,
  centro_id uuid,
  centro_nombre text
)
language sql
stable
security definer
set search_path to ''
as $function$
  with personal as (
    select
      m.user_id,
      coalesce(nullif(btrim(concat_ws(' ', p.nombre, p.apellidos)), ''), 'Miembro del centro') as nombre,
      string_agg(distinct nullif(btrim(m.rol), ''), ' · ' order by nullif(btrim(m.rol), '')) as rol,
      m.centro_id,
      c.nombre as centro_nombre
    from public.miembros_centros m
    left join public.profiles p on p.id = m.user_id
    join public.centros_educativos c on c.id = m.centro_id
    where m.user_id = (select auth.uid())
    group by m.user_id, p.nombre, p.apellidos, m.centro_id, c.nombre
  ),
  estudiantes_red as (
    select
      ce.user_id,
      coalesce(nullif(btrim(concat_ws(' ', e.nombres, e.apellidos)), ''), 'Estudiante') as nombre,
      'Estudiante'::text as rol,
      s.centro_id,
      c.nombre as centro_nombre
    from public.cuentas_estudiantes ce
    join public.estudiantes e on e.id = ce.estudiante_id
    join public.secciones s on s.id = e.seccion_id
    join public.centros_educativos c on c.id = s.centro_id
    where ce.user_id = (select auth.uid())
  )
  select identidad.user_id, identidad.nombre, identidad.rol, identidad.centro_id, identidad.centro_nombre
  from (
    select * from personal
    union all
    select * from estudiantes_red
  ) identidad
  where public.comunidad_es_usuario_verificado()
    and (p_centro_id is null or identidad.centro_id = p_centro_id)
  order by identidad.centro_nombre
  limit 1;
$function$;

create function public.comunidad_directorio(
  p_query text default null,
  p_user_ids uuid[] default null,
  p_limit integer default 30
)
returns table (
  user_id uuid,
  nombre text,
  rol text,
  centro_id uuid,
  centro_nombre text
)
language sql
stable
security definer
set search_path to ''
as $function$
  with personal as (
    select
      m.user_id,
      coalesce(nullif(btrim(concat_ws(' ', p.nombre, p.apellidos)), ''), 'Miembro del centro') as nombre,
      string_agg(distinct nullif(btrim(m.rol), ''), ' · ' order by nullif(btrim(m.rol), '')) as rol,
      m.centro_id,
      c.nombre as centro_nombre
    from public.miembros_centros m
    left join public.profiles p on p.id = m.user_id
    join public.centros_educativos c on c.id = m.centro_id
    group by m.user_id, p.nombre, p.apellidos, m.centro_id, c.nombre
  ),
  estudiantes_red as (
    select
      ce.user_id,
      coalesce(nullif(btrim(concat_ws(' ', e.nombres, e.apellidos)), ''), 'Estudiante') as nombre,
      'Estudiante'::text as rol,
      s.centro_id,
      c.nombre as centro_nombre
    from public.cuentas_estudiantes ce
    join public.estudiantes e on e.id = ce.estudiante_id
    join public.secciones s on s.id = e.seccion_id
    join public.centros_educativos c on c.id = s.centro_id
  )
  select identidad.user_id, identidad.nombre, identidad.rol, identidad.centro_id, identidad.centro_nombre
  from (
    select * from personal
    union all
    select * from estudiantes_red
  ) identidad
  where public.comunidad_es_usuario_verificado()
    and (p_user_ids is null or identidad.user_id = any(p_user_ids))
    and (
      nullif(btrim(p_query), '') is null
      or identidad.nombre ilike '%' || btrim(p_query) || '%'
      or identidad.centro_nombre ilike '%' || btrim(p_query) || '%'
      or identidad.rol ilike '%' || btrim(p_query) || '%'
    )
  order by identidad.nombre, identidad.centro_nombre
  limit least(greatest(coalesce(p_limit, 30), 1), 50);
$function$;

create function public.comunidad_centros_red()
returns table (centro_id uuid, centro_nombre text)
language sql
stable
security definer
set search_path to ''
as $function$
  select distinct c.id, c.nombre
  from public.centros_educativos c
  where public.comunidad_es_usuario_verificado()
    and (
      exists (
        select 1
        from public.miembros_centros m
        where m.centro_id = c.id
      )
      or exists (
        select 1
        from public.estudiantes e
        join public.secciones s on s.id = e.seccion_id
        where s.centro_id = c.id
      )
    )
  order by c.nombre;
$function$;

create function public.comunidad_feed(p_limit integer default 30)
returns table (
  id uuid,
  autor_id uuid,
  centro_id uuid,
  nombre_autor text,
  rol_autor text,
  nombre_centro text,
  contenido text,
  created_at timestamptz,
  reacciones bigint,
  comentarios bigint,
  reaccion_usuario boolean
)
language sql
stable
security definer
set search_path to ''
as $function$
  select
    p.id,
    p.autor_id,
    p.centro_id,
    identidad.nombre,
    identidad.rol,
    identidad.centro_nombre,
    p.contenido,
    p.created_at,
    (select count(*) from public.comunidad_reacciones r where r.publicacion_id = p.id),
    (select count(*) from public.comunidad_comentarios c where c.publicacion_id = p.id),
    exists (
      select 1
      from public.comunidad_reacciones r
      where r.publicacion_id = p.id
        and r.usuario_id = (select auth.uid())
    )
  from public.comunidad_publicaciones p
  join lateral public.comunidad_directorio(
    null,
    array[p.autor_id],
    50
  ) identidad on identidad.centro_id = p.centro_id
  where public.comunidad_es_usuario_verificado()
  order by p.created_at desc, p.id
  limit least(greatest(coalesce(p_limit, 30), 1), 50);
$function$;

create function public.comunidad_perfiles_comentarios(p_autores uuid[])
returns table (
  user_id uuid,
  nombre text,
  rol text,
  centro_id uuid,
  centro_nombre text
)
language sql
stable
security definer
set search_path to ''
as $function$
  select *
  from public.comunidad_directorio(null, p_autores, 50)
  where public.comunidad_es_usuario_verificado();
$function$;

alter table public.comunidad_publicaciones enable row level security;
alter table public.comunidad_comentarios enable row level security;
alter table public.comunidad_reacciones enable row level security;
alter table public.comunidad_grupos enable row level security;
alter table public.comunidad_grupos_miembros enable row level security;
alter table public.comunidad_mensajes_grupos enable row level security;
alter table public.comunidad_eventos enable row level security;
alter table public.comunidad_solicitudes_mensaje enable row level security;
alter table public.comunidad_mensajes_privados enable row level security;
alter table public.comunidad_reportes enable row level security;

revoke all on public.comunidad_publicaciones,
  public.comunidad_comentarios,
  public.comunidad_reacciones,
  public.comunidad_grupos,
  public.comunidad_grupos_miembros,
  public.comunidad_mensajes_grupos,
  public.comunidad_eventos,
  public.comunidad_solicitudes_mensaje,
  public.comunidad_mensajes_privados,
  public.comunidad_reportes
from anon, public;

grant select, insert, update, delete on public.comunidad_publicaciones,
  public.comunidad_comentarios,
  public.comunidad_grupos,
  public.comunidad_grupos_miembros,
  public.comunidad_mensajes_grupos,
  public.comunidad_eventos,
  public.comunidad_solicitudes_mensaje,
  public.comunidad_mensajes_privados,
  public.comunidad_reportes
to authenticated;
grant select, insert, delete on public.comunidad_reacciones to authenticated;

create policy "Usuarios verificados consultan publicaciones"
  on public.comunidad_publicaciones for select to authenticated
  using (public.comunidad_es_usuario_verificado());
create policy "Usuarios verificados publican en sus centros"
  on public.comunidad_publicaciones for insert to authenticated
  with check (
    autor_id = (select auth.uid())
    and public.comunidad_es_usuario_verificado()
    and public.comunidad_tiene_acceso_centro(centro_id)
  );
create policy "Autores actualizan publicaciones"
  on public.comunidad_publicaciones for update to authenticated
  using (autor_id = (select auth.uid()) and public.comunidad_es_usuario_verificado())
  with check (autor_id = (select auth.uid()) and public.comunidad_tiene_acceso_centro(centro_id));
create policy "Autores eliminan publicaciones"
  on public.comunidad_publicaciones for delete to authenticated
  using (autor_id = (select auth.uid()) and public.comunidad_es_usuario_verificado());

create policy "Usuarios verificados consultan comentarios"
  on public.comunidad_comentarios for select to authenticated
  using (public.comunidad_es_usuario_verificado());
create policy "Usuarios verificados comentan"
  on public.comunidad_comentarios for insert to authenticated
  with check (autor_id = (select auth.uid()) and public.comunidad_es_usuario_verificado());
create policy "Autores eliminan comentarios"
  on public.comunidad_comentarios for delete to authenticated
  using (autor_id = (select auth.uid()) and public.comunidad_es_usuario_verificado());

create policy "Usuarios consultan su propia reacción"
  on public.comunidad_reacciones for select to authenticated
  using (usuario_id = (select auth.uid()) and public.comunidad_es_usuario_verificado());
create policy "Usuarios verificados reaccionan"
  on public.comunidad_reacciones for insert to authenticated
  with check (usuario_id = (select auth.uid()) and public.comunidad_es_usuario_verificado());
create policy "Usuarios quitan su reacción"
  on public.comunidad_reacciones for delete to authenticated
  using (usuario_id = (select auth.uid()) and public.comunidad_es_usuario_verificado());

create policy "Usuarios verificados consultan grupos"
  on public.comunidad_grupos for select to authenticated
  using (public.comunidad_es_usuario_verificado());
create policy "Personal verificado crea grupos moderados"
  on public.comunidad_grupos for insert to authenticated
  with check (
    moderado
    and moderador_id = (select auth.uid())
    and public.comunidad_es_personal()
    and public.comunidad_tiene_acceso_centro(centro_id)
  );
create policy "Moderadores actualizan sus grupos"
  on public.comunidad_grupos for update to authenticated
  using (moderador_id = (select auth.uid()) and public.comunidad_es_personal())
  with check (
    moderador_id = (select auth.uid())
    and moderado
    and public.comunidad_tiene_acceso_centro(centro_id)
  );
create policy "Moderadores eliminan sus grupos"
  on public.comunidad_grupos for delete to authenticated
  using (moderador_id = (select auth.uid()) and public.comunidad_es_personal());

create policy "Miembros consultan su membresía de grupo"
  on public.comunidad_grupos_miembros for select to authenticated
  using (
    public.comunidad_es_usuario_verificado()
    and (
      usuario_id = (select auth.uid())
      or exists (
        select 1 from public.comunidad_grupos g
        where g.id = grupo_id and g.moderador_id = (select auth.uid())
      )
    )
  );
create policy "Usuarios verificados se unen a grupos"
  on public.comunidad_grupos_miembros for insert to authenticated
  with check (usuario_id = (select auth.uid()) and public.comunidad_es_usuario_verificado());
create policy "Usuarios dejan grupos o moderadores retiran miembros"
  on public.comunidad_grupos_miembros for delete to authenticated
  using (
    usuario_id = (select auth.uid())
    or exists (
      select 1 from public.comunidad_grupos g
      where g.id = grupo_id and g.moderador_id = (select auth.uid())
    )
  );

create policy "Miembros y moderadores consultan mensajes de grupo"
  on public.comunidad_mensajes_grupos for select to authenticated
  using (
    public.comunidad_es_usuario_verificado()
    and (
      exists (
        select 1 from public.comunidad_grupos_miembros gm
        where gm.grupo_id = grupo_id and gm.usuario_id = (select auth.uid())
      )
      or exists (
        select 1 from public.comunidad_grupos g
        where g.id = grupo_id and g.moderador_id = (select auth.uid())
      )
    )
  );
create policy "Miembros escriben en grupos moderados"
  on public.comunidad_mensajes_grupos for insert to authenticated
  with check (
    autor_id = (select auth.uid())
    and public.comunidad_es_usuario_verificado()
    and exists (
      select 1 from public.comunidad_grupos_miembros gm
      where gm.grupo_id = grupo_id and gm.usuario_id = (select auth.uid())
    )
  );
create policy "Autores o moderadores eliminan mensajes de grupo"
  on public.comunidad_mensajes_grupos for delete to authenticated
  using (
    autor_id = (select auth.uid())
    or exists (
      select 1 from public.comunidad_grupos g
      where g.id = grupo_id and g.moderador_id = (select auth.uid())
    )
  );

create policy "Usuarios verificados consultan eventos"
  on public.comunidad_eventos for select to authenticated
  using (public.comunidad_es_usuario_verificado());
create policy "Personal verificado crea eventos de sus centros"
  on public.comunidad_eventos for insert to authenticated
  with check (
    creador_id = (select auth.uid())
    and public.comunidad_es_personal()
    and public.comunidad_tiene_acceso_centro(centro_id)
    and (
      grupo_id is null
      or exists (
        select 1 from public.comunidad_grupos g
        where g.id = grupo_id and g.moderador_id = (select auth.uid())
      )
    )
  );
create policy "Creadores actualizan sus eventos"
  on public.comunidad_eventos for update to authenticated
  using (creador_id = (select auth.uid()) and public.comunidad_es_personal())
  with check (creador_id = (select auth.uid()) and public.comunidad_tiene_acceso_centro(centro_id));
create policy "Creadores eliminan sus eventos"
  on public.comunidad_eventos for delete to authenticated
  using (creador_id = (select auth.uid()) and public.comunidad_es_personal());

create policy "Participantes consultan sus solicitudes"
  on public.comunidad_solicitudes_mensaje for select to authenticated
  using (
    public.comunidad_es_usuario_verificado()
    and (solicitante_id = (select auth.uid()) or destinatario_id = (select auth.uid()))
  );
create policy "Estudiantes solicitan mensajes a estudiantes"
  on public.comunidad_solicitudes_mensaje for insert to authenticated
  with check (
    solicitante_id = (select auth.uid())
    and estado = 'pendiente'
    and public.comunidad_es_estudiante()
    and public.comunidad_es_usuario_verificado()
  );
create policy "Destinatarios responden solicitudes pendientes"
  on public.comunidad_solicitudes_mensaje for update to authenticated
  using (destinatario_id = (select auth.uid()) and estado = 'pendiente')
  with check (
    destinatario_id = (select auth.uid())
    and estado in ('aceptada', 'rechazada')
    and public.comunidad_es_estudiante()
  );

create policy "Participantes consultan mensajes privados aceptados"
  on public.comunidad_mensajes_privados for select to authenticated
  using (
    public.comunidad_es_estudiante()
    and exists (
      select 1
      from public.comunidad_solicitudes_mensaje s
      where s.id = solicitud_id
        and s.estado = 'aceptada'
        and (s.solicitante_id = (select auth.uid()) or s.destinatario_id = (select auth.uid()))
    )
  );
create policy "Estudiantes escriben mensajes privados aceptados"
  on public.comunidad_mensajes_privados for insert to authenticated
  with check (
    autor_id = (select auth.uid())
    and public.comunidad_es_estudiante()
    and exists (
      select 1
      from public.comunidad_solicitudes_mensaje s
      where s.id = solicitud_id
        and s.estado = 'aceptada'
        and (s.solicitante_id = (select auth.uid()) or s.destinatario_id = (select auth.uid()))
    )
  );

create policy "Usuarios reportan publicaciones"
  on public.comunidad_reportes for insert to authenticated
  with check (reportante_id = (select auth.uid()) and public.comunidad_es_usuario_verificado());
create policy "Reportantes consultan sus reportes"
  on public.comunidad_reportes for select to authenticated
  using (
    reportante_id = (select auth.uid())
    or exists (
      select 1
      from public.comunidad_publicaciones p
      where p.id = publicacion_id
        and public.usuario_tiene_rol_centro(
          p.centro_id,
          array['administrador', 'director']::text[]
        )
    )
  );

revoke all on function public.comunidad_es_usuario_verificado() from public, anon;
revoke all on function public.comunidad_es_personal() from public, anon;
revoke all on function public.comunidad_es_estudiante() from public, anon;
revoke all on function public.comunidad_tiene_acceso_centro(uuid) from public, anon;
revoke all on function public.comunidad_es_estudiante_usuario(uuid) from public, anon, authenticated;
revoke all on function public.comunidad_crear_grupo(uuid, text, text) from public, anon;
revoke all on function public.comunidad_validar_solicitud_mensaje() from public, anon, authenticated;
revoke all on function public.comunidad_validar_mensaje_privado() from public, anon, authenticated;
revoke all on function public.comunidad_perfil_actual(uuid) from public, anon;
revoke all on function public.comunidad_directorio(text, uuid[], integer) from public, anon;
revoke all on function public.comunidad_centros_red() from public, anon;
revoke all on function public.comunidad_feed(integer) from public, anon;
revoke all on function public.comunidad_perfiles_comentarios(uuid[]) from public, anon;

grant execute on function public.comunidad_es_usuario_verificado() to authenticated;
grant execute on function public.comunidad_es_personal() to authenticated;
grant execute on function public.comunidad_es_estudiante() to authenticated;
grant execute on function public.comunidad_tiene_acceso_centro(uuid) to authenticated;
grant execute on function public.comunidad_crear_grupo(uuid, text, text) to authenticated;
grant execute on function public.comunidad_perfil_actual(uuid) to authenticated;
grant execute on function public.comunidad_directorio(text, uuid[], integer) to authenticated;
grant execute on function public.comunidad_centros_red() to authenticated;
grant execute on function public.comunidad_feed(integer) to authenticated;
grant execute on function public.comunidad_perfiles_comentarios(uuid[]) to authenticated;
