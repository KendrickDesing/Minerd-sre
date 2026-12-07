import test from 'node:test'
import assert from 'node:assert/strict'
import { createOfflineSupabaseClient } from './offline-store.js'

test('kendri can sign in with password 2580 and load centers, sections, and students offline', async () => {
  const client = createOfflineSupabaseClient()

  const badLogin = await client.auth.signInWithPassword({ email: 'kendri', password: 'wrong' })
  assert.equal(badLogin.data.session, null)
  assert.ok(badLogin.error)

  const goodLogin = await client.auth.signInWithPassword({ email: 'kendri', password: '2580' })
  assert.equal(goodLogin.error, null)
  assert.equal(goodLogin.data.user.username, 'kendri')

  const { data: memberships, error: memErr } = await client
    .from('miembros_centros')
    .select('centro_id, rol')
    .eq('user_id', goodLogin.data.user.id)
  assert.equal(memErr, null)
  assert.ok(memberships.length >= 1)

  const centerId = memberships[0].centro_id
  const { data: sections } = await client
    .from('secciones')
    .select('*')
    .eq('centro_id', centerId)
  assert.ok(sections.length >= 3)

  const { data: students } = await client
    .from('estudiantes')
    .select('*')
    .in('seccion_id', sections.map((s) => s.id))
  assert.ok(students.length >= 5)
})

test('offline client supports insert, update, delete, and rpc calls', async () => {
  const client = createOfflineSupabaseClient()
  await client.auth.signInWithPassword({ email: 'kendri', password: '2580' })

  const { data: sections } = await client.from('secciones').select('id').limit(1)
  const sectionId = sections[0].id

  const { data: inserted, error: insertErr } = await client
    .from('estudiantes')
    .insert({ seccion_id: sectionId, nombres: 'Prueba', apellidos: 'Local', matricula: 'TEST-01' })
    .select()
    .single()
  assert.equal(insertErr, null)
  assert.equal(inserted.nombres, 'Prueba')

  const { data: updated, error: updateErr } = await client
    .from('estudiantes')
    .update({ apellidos: 'Actualizado' })
    .eq('id', inserted.id)
    .select()
    .maybeSingle()
  assert.equal(updateErr, null)
  assert.equal(updated.apellidos, 'Actualizado')

  const { data: delRpc } = await client.rpc('eliminar_inscripcion_erronea', {
    p_estudiante_id: inserted.id,
  })
  assert.equal(delRpc.deleted, true)
})
