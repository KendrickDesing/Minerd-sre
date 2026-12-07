alter table public.comunidad_publicaciones
  add column imagen_path text;

alter table public.comunidad_publicaciones
  add constraint comunidad_publicaciones_imagen_path_check
  check (
    imagen_path is null
    or imagen_path ~ (
      '^' || autor_id::text
      || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
    )
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'comunidad-imagenes',
  'comunidad-imagenes',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
);

drop function public.comunidad_feed(integer);

create function public.comunidad_feed(p_limit integer default 30)
returns table (
  id uuid,
  autor_id uuid,
  centro_id uuid,
  nombre_autor text,
  rol_autor text,
  nombre_centro text,
  contenido text,
  imagen_path text,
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
    p.imagen_path,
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

revoke all on function public.comunidad_feed(integer) from public, anon;
grant execute on function public.comunidad_feed(integer) to authenticated;

create policy "Usuarios verificados consultan imágenes de comunidad"
  on storage.objects
  for select to authenticated
  using (
    bucket_id = 'comunidad-imagenes'
    and public.comunidad_es_usuario_verificado()
    and exists (
      select 1
      from public.comunidad_publicaciones p
      where p.imagen_path = storage.objects.name
    )
  );

create policy "Usuarios verificados suben sus imágenes de comunidad"
  on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'comunidad-imagenes'
    and public.comunidad_es_usuario_verificado()
    and name ~ (
      '^' || (select auth.uid())::text
      || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
    )
  );

create policy "Usuarios limpian sus imágenes huérfanas de comunidad"
  on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'comunidad-imagenes'
    and split_part(name, '/', 1) = (select auth.uid())::text
    and name ~ (
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
    )
    and not exists (
      select 1
      from public.comunidad_publicaciones p
      where p.imagen_path = storage.objects.name
    )
  );
