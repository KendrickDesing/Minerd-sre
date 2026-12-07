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

  let body: { centro_id?: unknown; email?: unknown; rol?: unknown }
  try {
    body = await request.json()
  } catch {
    return json({ error: 'El cuerpo de la solicitud no es válido.' }, 400)
  }
  const centroId = typeof body.centro_id === 'string' ? body.centro_id : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const rol = typeof body.rol === 'string' ? body.rol.trim() : ''
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(centroId)) {
    return json({ error: 'El centro indicado no es válido.' }, 400)
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'El correo electrónico no es válido.' }, 400)
  if (!rol || ['administrador', 'director'].includes(rol.toLocaleLowerCase())) {
    return json({ error: 'No se permite asignar administración o dirección desde una invitación.' }, 400)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })
  const { data: manager, error: managerError } = await admin.from('miembros_centros')
    .select('user_id')
    .eq('centro_id', centroId)
    .eq('user_id', userResult.user.id)
    .in('rol', ['administrador', 'director'])
    .limit(1)
  if (managerError) return json({ error: 'No se pudo validar el acceso administrativo.' }, 500)
  if (!manager?.length) return json({ error: 'Solo administración o dirección puede invitar personal.' }, 403)

  const { data: existingRoles, error: rolesError } = await admin.from('miembros_centros')
    .select('rol')
    .eq('centro_id', centroId)
    .not('rol', 'in', '("administrador","director")')
  if (rolesError) return json({ error: 'No se pudieron validar las categorías existentes en el centro.' }, 500)
  const validRoles = new Set((existingRoles || []).map((membership) => membership.rol).filter(Boolean))
  if (!validRoles.has(rol)) {
    return json({ error: 'La categoría debe existir ya en el personal de este centro y no puede conceder privilegios administrativos.' }, 400)
  }

  const { data: existingUserId, error: lookupError } = await admin.rpc('usuario_id_por_correo', { p_correo: email })
  if (lookupError) return json({ error: 'No se pudo verificar si la cuenta ya existe.' }, 500)

  let invitedUserId = typeof existingUserId === 'string' ? existingUserId : null
  const wasExisting = Boolean(invitedUserId)
  if (!invitedUserId) {
    const { data: invitation, error: invitationError } = await admin.auth.admin.inviteUserByEmail(email)
    if (invitationError) return json({ error: `No se pudo invitar la cuenta: ${invitationError.message}` }, 400)
    invitedUserId = invitation.user?.id || null
  }
  if (!invitedUserId) return json({ error: 'Supabase Auth no devolvió el identificador de la cuenta invitada.' }, 502)

  const { data: existingMembership, error: membershipLookupError } = await admin.from('miembros_centros')
    .select('user_id')
    .eq('centro_id', centroId)
    .eq('user_id', invitedUserId)
    .eq('rol', rol)
    .limit(1)
  if (membershipLookupError) return json({ error: 'No se pudo verificar la membresía existente.' }, 500)
  if (existingMembership?.length) return json({ already_member: true })

  const { error: membershipError } = await admin.from('miembros_centros').insert({
    centro_id: centroId,
    user_id: invitedUserId,
    rol,
    assigned_by: userResult.user.id,
  })
  if (membershipError) {
    return json({ error: `La invitación se envió, pero no se pudo asignar la cuenta al centro: ${membershipError.message}` }, 500)
  }

  return json({ invited: !wasExisting, was_existing: wasExisting })
})

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders })
}
