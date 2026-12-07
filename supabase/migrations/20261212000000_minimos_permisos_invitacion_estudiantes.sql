revoke all on table public.cuentas_estudiantes from service_role;
grant select (estudiante_id, user_id)
  on table public.cuentas_estudiantes to service_role;
grant insert (estudiante_id, user_id, vinculada_por)
  on table public.cuentas_estudiantes to service_role;

grant select (user_id)
  on table public.miembros_centros to service_role;
