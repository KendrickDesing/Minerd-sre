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
  const resendApiKey = Deno.env.get('RESEND_API_KEY')
  const emailFrom = Deno.env.get('EMAIL_FROM')
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: 'Falta configurar la conexión segura de Supabase.' }, 500)
  }
  if (!resendApiKey || !emailFrom) {
    return json({ error: 'Faltan RESEND_API_KEY o EMAIL_FROM en los secretos de la función.' }, 503)
  }

  const authorization = request.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) return json({ error: 'Se requiere una sesión autenticada.' }, 401)

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  })
  const { data: userResult, error: userError } = await userClient.auth.getUser()
  if (userError || !userResult.user) return json({ error: 'La sesión no es válida.' }, 401)

  let body: { centro_id?: unknown }
  try {
    body = await request.json()
  } catch {
    return json({ error: 'El cuerpo de la solicitud no es válido.' }, 400)
  }
  const centroId = typeof body.centro_id === 'string' ? body.centro_id : ''
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(centroId)) {
    return json({ error: 'El centro indicado no es válido.' }, 400)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })
  const { data: membership, error: membershipError } = await admin.from('miembros_centros')
    .select('user_id')
    .eq('centro_id', centroId)
    .eq('user_id', userResult.user.id)
    .in('rol', ['administrador', 'director'])
    .limit(1)
  if (membershipError) return json({ error: 'No se pudo validar el acceso administrativo.' }, 500)
  if (!membership?.length) return json({ error: 'Solo administración o dirección puede enviar notificaciones.' }, 403)

  const { data: pending, error: pendingError } = await admin.from('notificaciones_centro')
    .select('id, destinatario_id, titulo, mensaje')
    .eq('centro_id', centroId)
    .eq('email_estado', 'pendiente')
    .order('creado_en')
    .limit(50)
  if (pendingError) return json({ error: 'No se pudieron consultar los correos pendientes.' }, 500)

  let sent = 0
  let failed = 0
  for (const notification of pending || []) {
    const { data: userData, error: recipientError } = await admin.auth.admin.getUserById(notification.destinatario_id)
    const recipient = userData.user?.email
    if (recipientError || !recipient) {
      await updateEmailState(admin, notification.id, 'fallida', 'No se encontró un correo para el destinatario.')
      failed += 1
      continue
    }

    try {
      const emailResponse = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': notification.id,
        },
        body: JSON.stringify({
          from: emailFrom,
          to: [recipient],
          subject: notification.titulo,
          text: notification.mensaje,
        }),
      })
      if (!emailResponse.ok) {
        await updateEmailState(admin, notification.id, 'fallida', `Resend respondió con HTTP ${emailResponse.status}.`)
        failed += 1
        continue
      }
      await updateEmailState(admin, notification.id, 'enviada', null)
      sent += 1
    } catch (sendError) {
      const message = sendError instanceof Error ? sendError.message : 'Error desconocido al enviar el correo.'
      await updateEmailState(admin, notification.id, 'fallida', message.slice(0, 300))
      failed += 1
    }
  }

  return json({ sent, failed })
})

async function updateEmailState(
  admin: ReturnType<typeof createClient>,
  notificationId: string,
  state: 'enviada' | 'fallida',
  error: string | null,
) {
  const { error: updateError } = await admin.from('notificaciones_centro')
    .update({ email_estado: state, email_error: error })
    .eq('id', notificationId)
  if (updateError) throw updateError
}

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders })
}
