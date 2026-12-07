import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: 'Falta configurar la conexión segura de Supabase.' }, 500)
  }

  const authorization = request.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) return json({ error: 'Se requiere una sesión autenticada.' }, 401)
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  })
  const { data: userResult, error: userError } = await userClient.auth.getUser()
  if (userError || !userResult.user) return json({ error: 'La sesión no es válida.' }, 401)

  let body: { centro_id?: unknown; estudiante_id?: unknown }
  try {
    body = await request.json()
  } catch {
    return json({ error: 'El cuerpo de la solicitud no es válido.' }, 400)
  }

  const centerId = typeof body.centro_id === 'string' ? body.centro_id : ''
  const studentId = typeof body.estudiante_id === 'string' ? body.estudiante_id : ''
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  if (!uuidPattern.test(centerId) || !uuidPattern.test(studentId)) {
    return json({ error: 'El centro o estudiante indicado no es válido.' }, 400)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })
  const { data: manager, error: managerError } = await userClient.from('miembros_centros')
    .select('user_id')
    .eq('centro_id', centerId)
    .eq('user_id', userResult.user.id)
    .in('rol', ['administrador', 'director'])
    .limit(1)
  if (managerError) return json({ error: 'No se pudo validar el acceso administrativo.' }, 500)
  if (!manager?.length) return json({ error: 'Solo administración o dirección puede habilitar el portal estudiantil.' }, 403)

  const { data: student, error: studentError } = await userClient.from('estudiantes')
    .select('id, seccion_id, correo_institucional')
    .eq('id', studentId)
    .maybeSingle()
  if (studentError) return json({ error: 'No se pudo validar el expediente del estudiante.' }, 500)
  if (!student) return json({ error: 'No se encontró el estudiante indicado.' }, 404)

  const { data: section, error: sectionError } = await userClient.from('secciones')
    .select('centro_id')
    .eq('id', student.seccion_id)
    .maybeSingle()
  if (sectionError) return json({ error: 'No se pudo validar la sección del estudiante.' }, 500)
  if (!section || section.centro_id !== centerId) {
    return json({ error: 'El estudiante no pertenece al centro activo.' }, 400)
  }

  const email = typeof student.correo_institucional === 'string'
    ? student.correo_institucional.trim().toLowerCase()
    : ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: 'Registra primero un correo institucional válido en la ficha del estudiante.' }, 400)
  }

  const { data: linkedAccount, error: linkError } = await admin.from('cuentas_estudiantes')
    .select('estudiante_id, user_id')
    .eq('estudiante_id', studentId)
    .maybeSingle()
  if (linkError) return json({ error: 'No se pudo verificar el acceso estudiantil existente.' }, 500)
  if (linkedAccount) return json({ already_linked: true })

  const { data: existingUserId, error: lookupError } = await admin.rpc('usuario_id_por_correo', { p_correo: email })
  if (lookupError) return json({ error: 'No se pudo verificar si la cuenta institucional ya existe.' }, 500)

  let studentUserId = typeof existingUserId === 'string' ? existingUserId : null
  let invited = false
  if (studentUserId) {
    const { data: existingUser, error: existingUserError } = await admin.auth.admin.getUserById(studentUserId)
    if (existingUserError) return json({ error: 'No se pudo validar la cuenta institucional existente.' }, 500)
    if (existingUser.user?.email?.trim().toLowerCase() !== email) {
      return json({ error: 'El correo de la cuenta existente no coincide con el correo institucional del estudiante.' }, 409)
    }

    const { data: staffMembership, error: membershipError } = await admin.from('miembros_centros')
      .select('user_id')
      .eq('user_id', studentUserId)
      .limit(1)
    if (membershipError) return json({ error: 'No se pudo validar el tipo de cuenta existente.' }, 500)
    if (staffMembership?.length) {
      return json({ error: 'El correo ya está asociado a una cuenta de personal; usa una cuenta institucional exclusiva del estudiante.' }, 409)
    }

    const { data: otherStudentLink, error: otherLinkError } = await admin.from('cuentas_estudiantes')
      .select('estudiante_id')
      .eq('user_id', studentUserId)
      .maybeSingle()
    if (otherLinkError) return json({ error: 'No se pudo validar la vinculación de la cuenta existente.' }, 500)
    if (otherStudentLink) {
      return json({ error: 'La cuenta institucional ya está vinculada a otro expediente estudiantil.' }, 409)
    }
  } else {
    const { data: invitation, error: invitationError } = await admin.auth.admin.inviteUserByEmail(email, {
      data: { student_password_setup_required: true },
    })
    if (invitationError) return json({ error: `No se pudo invitar la cuenta: ${invitationError.message}` }, 400)
    studentUserId = invitation.user?.id || null
    invited = true
  }

  if (!studentUserId) return json({ error: 'Supabase Auth no devolvió el identificador de la cuenta invitada.' }, 502)

  const { error: insertError } = await admin.from('cuentas_estudiantes').insert({
    estudiante_id: studentId,
    user_id: studentUserId,
    vinculada_por: userResult.user.id,
  })
  if (insertError) {
    return json({ error: 'La cuenta se preparó, pero no se pudo vincular al expediente. Solicita asistencia administrativa.' }, 500)
  }

  return json({ linked: true, invited })
})

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders })
}
