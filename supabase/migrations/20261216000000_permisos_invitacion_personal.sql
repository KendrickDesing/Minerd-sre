grant select (centro_id, user_id, rol)
  on table public.miembros_centros to service_role;

grant insert (centro_id, user_id, rol, assigned_by)
  on table public.miembros_centros to service_role;
