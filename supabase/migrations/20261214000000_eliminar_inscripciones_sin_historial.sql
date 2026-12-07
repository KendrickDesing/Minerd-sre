create or replace function public.eliminar_inscripcion_erronea(p_estudiante_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_centro_id uuid;
  v_registros_relacionados text[];
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Se requiere una sesión autenticada.';
  end if;

  select s.centro_id
  into v_centro_id
  from public.estudiantes e
  join public.secciones s on s.id = e.seccion_id
  where e.id = p_estudiante_id
  for update of e;

  if not found then
    return jsonb_build_object('deleted', false, 'reason', 'not_found');
  end if;

  if not public.usuario_tiene_rol_centro(
    v_centro_id,
    array['administrador', 'director']::text[]
  ) then
    raise exception using errcode = '42501', message = 'Solo administración o dirección puede eliminar inscripciones.';
  end if;

  v_registros_relacionados := array_remove(array[
    case when exists (select 1 from public.asistencia where estudiante_id = p_estudiante_id) then 'asistencias'::text end,
    case when exists (select 1 from public.avisos_estudiantes where estudiante_id = p_estudiante_id) then 'avisos de seguimiento'::text end,
    case when exists (select 1 from public.calificaciones_actividades_resultados where estudiante_id = p_estudiante_id) then 'calificaciones técnicas'::text end,
    case when exists (select 1 from public.calificaciones_competencias where estudiante_id = p_estudiante_id) then 'calificaciones por competencias'::text end,
    case when exists (select 1 from public.calificaciones_periodo where estudiante_id = p_estudiante_id) then 'calificaciones por período'::text end,
    case when exists (select 1 from public.calificaciones_resultados_casillas where estudiante_id = p_estudiante_id) then 'casillas de calificaciones'::text end,
    case when exists (select 1 from public.cierres_anuales where estudiante_id = p_estudiante_id) then 'cierres anuales'::text end,
    case when exists (select 1 from public.cuentas_estudiantes where estudiante_id = p_estudiante_id) then 'vinculación al portal estudiantil'::text end,
    case when exists (select 1 from public.evaluaciones_especiales where estudiante_id = p_estudiante_id) then 'evaluaciones especiales'::text end,
    case when exists (select 1 from public.incidencias where estudiante_id = p_estudiante_id) then 'incidencias'::text end,
    case when exists (select 1 from public.solicitudes_cambio_calificacion where estudiante_id = p_estudiante_id) then 'solicitudes de cambio de calificación'::text end
  ], null);

  if cardinality(v_registros_relacionados) > 0 then
    return jsonb_build_object('deleted', false, 'related', to_jsonb(v_registros_relacionados));
  end if;

  delete from public.estudiantes
  where id = p_estudiante_id;

  return jsonb_build_object('deleted', true);
end;
$function$;

revoke all on function public.eliminar_inscripcion_erronea(uuid) from public, anon;
grant execute on function public.eliminar_inscripcion_erronea(uuid) to authenticated;
