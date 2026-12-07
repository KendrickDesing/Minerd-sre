import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  Flag,
  Heart,
  ImagePlus,
  LockKeyhole,
  MessageCircle,
  MessagesSquare,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { supabase } from './lib/supabase'
import { COMMUNITY_IMAGE_BUCKET, communityImageExtension } from './lib/community-images'
import './CommunityPage.css'

const tabs = [
  { id: 'feed', label: 'Publicaciones', icon: MessageCircle },
  { id: 'groups', label: 'Grupos', icon: Users },
  { id: 'events', label: 'Eventos', icon: CalendarDays },
  { id: 'messages', label: 'Mensajes', icon: MessagesSquare },
]

const reportReasons = [
  ['acoso', 'Acoso o intimidación'],
  ['contenido_inapropiado', 'Contenido inapropiado'],
  ['spam', 'Spam'],
  ['privacidad', 'Problema de privacidad'],
  ['otro', 'Otro'],
]

function rowsOf(data) {
  return Array.isArray(data) ? data : data ? [data] : []
}

function profileMapOf(profiles) {
  return new Map(rowsOf(profiles).map((profile) => [profile.user_id, profile]))
}

function displayError(error) {
  if (['42P01', '42703', '42883', 'PGRST202', 'PGRST204', 'PGRST205'].includes(error?.code)) {
    return 'La Comunidad Escolar requiere aplicar la migración supabase/migrations/20261217000000_comunidad_escolar.sql.'
  }
  return error?.message || 'No se pudo completar la operación.'
}

function initials(name) {
  return String(name || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toLocaleUpperCase()
}

function dateLabel(value, options = {}) {
  if (!value) return 'Fecha por confirmar'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Fecha por confirmar'
    : new Intl.DateTimeFormat('es-DO', options).format(date)
}

function isStudentRole(role) {
  return String(role || '').toLocaleLowerCase().includes('estudiante')
}

export default function CommunityPage({ centerId = null }) {
  const [profile, setProfile] = useState(null)
  const [userId, setUserId] = useState('')
  const [activeTab, setActiveTab] = useState('feed')
  const [posts, setPosts] = useState([])
  const [groups, setGroups] = useState([])
  const [events, setEvents] = useState([])
  const [centers, setCenters] = useState([])
  const [joinedGroupIds, setJoinedGroupIds] = useState(() => new Set())
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [postText, setPostText] = useState('')
  const [postImage, setPostImage] = useState(null)
  const postImageInputRef = useRef(null)
  const [openComments, setOpenComments] = useState('')
  const [comments, setComments] = useState({})
  const [commentProfiles, setCommentProfiles] = useState({})
  const [commentDrafts, setCommentDrafts] = useState({})
  const [commentLoading, setCommentLoading] = useState('')
  const [reportTarget, setReportTarget] = useState('')
  const [reportReason, setReportReason] = useState('contenido_inapropiado')
  const [reportDetail, setReportDetail] = useState('')
  const [groupFormOpen, setGroupFormOpen] = useState(false)
  const [groupName, setGroupName] = useState('')
  const [groupDescription, setGroupDescription] = useState('')
  const [selectedGroup, setSelectedGroup] = useState(null)
  const [groupMessages, setGroupMessages] = useState([])
  const [groupMessageProfiles, setGroupMessageProfiles] = useState({})
  const [groupMessageText, setGroupMessageText] = useState('')
  const [groupMessagesLoading, setGroupMessagesLoading] = useState(false)
  const [eventFormOpen, setEventFormOpen] = useState(false)
  const [eventDraft, setEventDraft] = useState({ titulo: '', descripcion: '', lugar: '', inicia_en: '' })
  const [directorySearch, setDirectorySearch] = useState('')
  const [directoryResults, setDirectoryResults] = useState([])
  const [directoryLoading, setDirectoryLoading] = useState(false)
  const [selectedRequest, setSelectedRequest] = useState(null)
  const [privateMessages, setPrivateMessages] = useState([])
  const [privateMessageProfiles, setPrivateMessageProfiles] = useState({})
  const [privateMessageText, setPrivateMessageText] = useState('')
  const [privateMessagesLoading, setPrivateMessagesLoading] = useState(false)

  const isStudent = isStudentRole(profile?.rol)
  const centerNames = useMemo(() => new Map(centers.map((center) => [center.centro_id, center.centro_nombre])), [centers])
  const incomingRequests = requests.filter((request) => request.destinatario_id === userId && request.estado === 'pendiente')
  const outgoingRequests = requests.filter((request) => request.solicitante_id === userId && request.estado === 'pendiente')
  const acceptedRequests = requests.filter((request) => request.estado === 'aceptada')

  useEffect(() => () => {
    if (postImage?.previewUrl) URL.revokeObjectURL(postImage.previewUrl)
  }, [postImage])

  useEffect(() => {
    let active = true

    async function loadCommunity() {
      if (!supabase) {
        setError('Falta configurar la conexión con Supabase.')
        setLoading(false)
        return
      }

      setLoading(true)
      setError('')
      setNotice('')
      setProfile(null)
      try {
        const [{ data: authData, error: authError }, profileResult] = await Promise.all([
          supabase.auth.getUser(),
          supabase.rpc('comunidad_perfil_actual', { p_centro_id: centerId || null }),
        ])
        if (authError) throw authError
        if (profileResult.error) throw profileResult.error
        const currentProfile = rowsOf(profileResult.data)[0]
        if (!authData.user?.id || !currentProfile) {
          throw new Error('Esta cuenta no tiene una membresía o vínculo estudiantil verificado para acceder a la comunidad.')
        }

        const currentUserId = authData.user.id
        if (!active) return
        setUserId(currentUserId)
        setProfile(currentProfile)

        const [feedResult, groupsResult, membershipsResult, eventsResult, requestsResult, centersResult] = await Promise.all([
          supabase.rpc('comunidad_feed', { p_limit: 30 }),
          supabase.from('comunidad_grupos')
            .select('id, centro_id, nombre, descripcion, moderador_id, created_at')
            .order('created_at', { ascending: false })
            .limit(50),
          supabase.from('comunidad_grupos_miembros')
            .select('grupo_id')
            .eq('usuario_id', currentUserId),
          supabase.from('comunidad_eventos')
            .select('id, centro_id, grupo_id, creador_id, titulo, descripcion, lugar, inicia_en, termina_en')
            .gte('inicia_en', new Date().toISOString())
            .order('inicia_en')
            .limit(50),
          supabase.from('comunidad_solicitudes_mensaje')
            .select('id, solicitante_id, destinatario_id, estado, created_at, respondida_en')
            .order('created_at', { ascending: false })
            .limit(50),
          supabase.rpc('comunidad_centros_red'),
        ])

        for (const result of [feedResult, groupsResult, membershipsResult, eventsResult, requestsResult, centersResult]) {
          if (result.error) throw result.error
        }

        const nextPosts = rowsOf(feedResult.data)
        const imagePaths = [...new Set(nextPosts.map((post) => post.imagen_path).filter(Boolean))]
        let imageUrls = new Map()
        if (imagePaths.length) {
          const { data: signedImages, error: signedImagesError } = await supabase.storage
            .from(COMMUNITY_IMAGE_BUCKET)
            .createSignedUrls(imagePaths, 86400)
          if (signedImagesError) throw signedImagesError
          imageUrls = new Map(rowsOf(signedImages).map((image) => [image.path, image.signedUrl]))
          if (imagePaths.some((path) => !imageUrls.get(path))) {
            throw new Error('No se pudieron generar los enlaces privados de una o más imágenes.')
          }
        }

        const nextRequests = rowsOf(requestsResult.data)
        const otherUserIds = [...new Set(nextRequests.map((request) =>
          request.solicitante_id === currentUserId ? request.destinatario_id : request.solicitante_id))]
        let nextRequestProfiles = []
        if (otherUserIds.length) {
          const profilesResult = await supabase.rpc('comunidad_perfiles_comentarios', { p_autores: otherUserIds })
          if (profilesResult.error) throw profilesResult.error
          nextRequestProfiles = rowsOf(profilesResult.data)
        }
        const profileMap = profileMapOf(nextRequestProfiles)

        if (!active) return
        setPosts(nextPosts.map((post) => ({
          ...post,
          imagen_url: post.imagen_path ? imageUrls.get(post.imagen_path) : null,
        })))
        setGroups(rowsOf(groupsResult.data))
        setJoinedGroupIds(new Set(rowsOf(membershipsResult.data).map((membership) => membership.grupo_id)))
        setEvents(rowsOf(eventsResult.data))
        setRequests(nextRequests.map((request) => ({
          ...request,
          otherProfile: profileMap.get(
            request.solicitante_id === currentUserId ? request.destinatario_id : request.solicitante_id,
          ),
        })))
        setCenters(rowsOf(centersResult.data))
        setProfile(currentProfile)
      } catch (loadError) {
        if (active) setError(displayError(loadError))
      } finally {
        if (active) setLoading(false)
      }
    }

    loadCommunity()
    return () => { active = false }
  }, [centerId, refreshKey])

  useEffect(() => {
    let active = true
    const query = directorySearch.trim()
    if (activeTab !== 'messages' || !isStudent || query.length < 2 || !supabase) {
      return () => { active = false }
    }

    const timer = window.setTimeout(async () => {
      setDirectoryLoading(true)
      setError('')
      try {
        const { data, error: directoryError } = await supabase.rpc('comunidad_directorio', {
          p_query: query,
          p_user_ids: null,
          p_limit: 50,
        })
        if (directoryError) throw directoryError
        if (active) {
          setDirectoryResults(rowsOf(data)
            .filter((person) => person.user_id !== userId && isStudentRole(person.rol))
            .slice(0, 20))
        }
      } catch (searchError) {
        if (active) setError(displayError(searchError))
      } finally {
        if (active) setDirectoryLoading(false)
      }
    }, 250)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [activeTab, directorySearch, isStudent, userId])

  function selectTab(tabId) {
    setActiveTab(tabId)
    setSelectedGroup(null)
    setSelectedRequest(null)
    if (tabId !== 'messages') {
      setDirectoryResults([])
      setDirectoryLoading(false)
    }
  }

  function updateDirectorySearch(value) {
    setDirectorySearch(value)
    setDirectoryResults([])
    setDirectoryLoading(false)
  }

  async function performAction(action, successMessage) {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await action()
      if (successMessage) setNotice(successMessage)
    } catch (actionError) {
      setError(displayError(actionError))
    } finally {
      setSaving(false)
    }
  }

  async function createPost(event) {
    event.preventDefault()
    const contenido = postText.trim()
    if (!contenido || !profile?.centro_id) return
    await performAction(async () => {
      let imagenPath = null
      if (postImage) {
        imagenPath = `${userId}/${crypto.randomUUID()}.${postImage.extension}`
        const { error: uploadError } = await supabase.storage
          .from(COMMUNITY_IMAGE_BUCKET)
          .upload(imagenPath, postImage.file, {
            cacheControl: '3600',
            contentType: postImage.file.type,
            upsert: false,
          })
        if (uploadError) throw uploadError
      }

      try {
        const { error: insertError } = await supabase.from('comunidad_publicaciones').insert({
          centro_id: profile.centro_id,
          contenido,
          imagen_path: imagenPath,
        })
        if (insertError) throw insertError
      } catch (insertError) {
        if (imagenPath) {
          const { error: cleanupError } = await supabase.storage
            .from(COMMUNITY_IMAGE_BUCKET)
            .remove([imagenPath])
          if (cleanupError) {
            throw new Error(`${displayError(insertError)} No se pudo limpiar la imagen subida: ${displayError(cleanupError)}`)
          }
        }
        throw insertError
      }

      setPostText('')
      setPostImage(null)
      setRefreshKey((key) => key + 1)
    }, 'Publicación compartida con las cuentas verificadas de la red.')
  }

  function choosePostImage(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const extension = communityImageExtension(file)
      setError('')
      setPostImage({ file, extension, previewUrl: URL.createObjectURL(file) })
    } catch (validationError) {
      setError(validationError.message)
    }
  }

  async function toggleReaction(post) {
    await performAction(async () => {
      const query = supabase.from('comunidad_reacciones')
      const result = post.reaccion_usuario
        ? await query.delete().eq('publicacion_id', post.id).eq('usuario_id', userId)
        : await query.insert({ publicacion_id: post.id, usuario_id: userId })
      if (result.error) throw result.error
      setRefreshKey((key) => key + 1)
    })
  }

  async function loadComments(postId) {
    setCommentLoading(postId)
    setError('')
    try {
      const { data, error: commentsError } = await supabase.from('comunidad_comentarios')
        .select('id, publicacion_id, autor_id, contenido, created_at')
        .eq('publicacion_id', postId)
        .order('created_at')
        .limit(50)
      if (commentsError) throw commentsError
      const nextComments = rowsOf(data)
      const authorIds = [...new Set(nextComments.map((comment) => comment.autor_id))]
      let nextProfiles = []
      if (authorIds.length) {
        const profilesResult = await supabase.rpc('comunidad_perfiles_comentarios', { p_autores: authorIds })
        if (profilesResult.error) throw profilesResult.error
        nextProfiles = rowsOf(profilesResult.data)
      }
      const nextProfileMap = profileMapOf(nextProfiles)
      setComments((current) => ({ ...current, [postId]: nextComments }))
      setCommentProfiles((current) => ({ ...current, ...Object.fromEntries(nextProfileMap) }))
    } catch (commentsError) {
      setError(displayError(commentsError))
    } finally {
      setCommentLoading('')
    }
  }

  async function toggleComments(postId) {
    if (openComments === postId) {
      setOpenComments('')
      return
    }
    setOpenComments(postId)
    if (!comments[postId]) await loadComments(postId)
  }

  async function submitComment(event, postId) {
    event.preventDefault()
    const contenido = String(commentDrafts[postId] || '').trim()
    if (!contenido) return
    await performAction(async () => {
      const { error: insertError } = await supabase.from('comunidad_comentarios').insert({
        publicacion_id: postId,
        contenido,
      })
      if (insertError) throw insertError
      setCommentDrafts((current) => ({ ...current, [postId]: '' }))
      await loadComments(postId)
      setRefreshKey((key) => key + 1)
    }, 'Comentario añadido.')
  }

  async function submitReport(event) {
    event.preventDefault()
    if (!reportTarget) return
    await performAction(async () => {
      const { error: insertError } = await supabase.from('comunidad_reportes').insert({
        publicacion_id: reportTarget,
        motivo: reportReason,
        detalle: reportDetail.trim(),
      })
      if (insertError) throw insertError
      setReportTarget('')
      setReportDetail('')
    }, 'El reporte fue enviado para revisión.')
  }

  async function createGroup(event) {
    event.preventDefault()
    if (!profile?.centro_id) return
    await performAction(async () => {
      const { error: createError } = await supabase.rpc('comunidad_crear_grupo', {
        p_centro_id: profile.centro_id,
        p_nombre: groupName.trim(),
        p_descripcion: groupDescription.trim(),
      })
      if (createError) throw createError
      setGroupName('')
      setGroupDescription('')
      setGroupFormOpen(false)
      setRefreshKey((key) => key + 1)
    }, 'Grupo moderado creado.')
  }

  async function joinGroup(group) {
    const isJoined = joinedGroupIds.has(group.id)
    await performAction(async () => {
      const result = isJoined
        ? await supabase.from('comunidad_grupos_miembros')
          .delete().eq('grupo_id', group.id).eq('usuario_id', userId)
        : await supabase.from('comunidad_grupos_miembros')
          .insert({ grupo_id: group.id, usuario_id: userId })
      if (result.error) throw result.error
      setJoinedGroupIds((current) => {
        const next = new Set(current)
        if (isJoined) next.delete(group.id)
        else next.add(group.id)
        return next
      })
      if (isJoined && selectedGroup?.id === group.id) setSelectedGroup(null)
    }, isJoined ? 'Saliste del grupo.' : 'Te uniste al grupo moderado.')
  }

  async function loadGroupMessages(group) {
    setGroupMessagesLoading(true)
    setError('')
    try {
      const { data, error: messagesError } = await supabase.from('comunidad_mensajes_grupos')
        .select('id, grupo_id, autor_id, contenido, created_at')
        .eq('grupo_id', group.id)
        .order('created_at')
        .limit(100)
      if (messagesError) throw messagesError
      const nextMessages = rowsOf(data)
      const authorIds = [...new Set(nextMessages.map((message) => message.autor_id))]
      let profileData = []
      if (authorIds.length) {
        const { data: profiles, error: profilesError } = await supabase.rpc('comunidad_perfiles_comentarios', {
          p_autores: authorIds,
        })
        if (profilesError) throw profilesError
        profileData = rowsOf(profiles)
      }
      setGroupMessages(nextMessages)
      setGroupMessageProfiles(Object.fromEntries(profileMapOf(profileData)))
    } catch (loadError) {
      setError(displayError(loadError))
    } finally {
      setGroupMessagesLoading(false)
    }
  }

  async function sendGroupMessage(event) {
    event.preventDefault()
    const contenido = groupMessageText.trim()
    if (!contenido || !selectedGroup) return
    await performAction(async () => {
      const { error: insertError } = await supabase.from('comunidad_mensajes_grupos').insert({
        grupo_id: selectedGroup.id,
        contenido,
      })
      if (insertError) throw insertError
      setGroupMessageText('')
      await loadGroupMessages(selectedGroup)
    })
  }

  async function createEvent(event) {
    event.preventDefault()
    if (!profile?.centro_id) return
    await performAction(async () => {
      const start = new Date(eventDraft.inicia_en)
      if (Number.isNaN(start.getTime())) throw new Error('Indica una fecha y hora válidas para el evento.')
      const { error: insertError } = await supabase.from('comunidad_eventos').insert({
        centro_id: profile.centro_id,
        titulo: eventDraft.titulo.trim(),
        descripcion: eventDraft.descripcion.trim(),
        lugar: eventDraft.lugar.trim(),
        inicia_en: start.toISOString(),
      })
      if (insertError) throw insertError
      setEventDraft({ titulo: '', descripcion: '', lugar: '', inicia_en: '' })
      setEventFormOpen(false)
      setRefreshKey((key) => key + 1)
    }, 'Evento publicado para la comunidad verificada.')
  }

  async function sendMessageRequest(person) {
    await performAction(async () => {
      const { error: insertError } = await supabase.from('comunidad_solicitudes_mensaje').insert({
        solicitante_id: userId,
        destinatario_id: person.user_id,
      })
      if (insertError) throw insertError
      setDirectoryResults((current) => current.filter((entry) => entry.user_id !== person.user_id))
      setRefreshKey((key) => key + 1)
    }, 'Solicitud de mensaje enviada. La conversación se habilitará si la aceptan.')
  }

  async function respondToRequest(request, estado) {
    await performAction(async () => {
      const { error: updateError } = await supabase.from('comunidad_solicitudes_mensaje')
        .update({ estado })
        .eq('id', request.id)
      if (updateError) throw updateError
      setRefreshKey((key) => key + 1)
    }, estado === 'aceptada' ? 'Solicitud aceptada; ya pueden mensajearse.' : 'Solicitud rechazada.')
  }

  async function loadPrivateMessages(request) {
    setPrivateMessagesLoading(true)
    setError('')
    try {
      const { data, error: messagesError } = await supabase.from('comunidad_mensajes_privados')
        .select('id, solicitud_id, autor_id, contenido, created_at')
        .eq('solicitud_id', request.id)
        .order('created_at')
        .limit(100)
      if (messagesError) throw messagesError
      const nextMessages = rowsOf(data)
      const authorIds = [...new Set(nextMessages.map((message) => message.autor_id))]
      let profileData = []
      if (authorIds.length) {
        const { data: profiles, error: profilesError } = await supabase.rpc('comunidad_perfiles_comentarios', {
          p_autores: authorIds,
        })
        if (profilesError) throw profilesError
        profileData = rowsOf(profiles)
      }
      setPrivateMessages(nextMessages)
      setPrivateMessageProfiles(Object.fromEntries(profileMapOf(profileData)))
    } catch (loadError) {
      setError(displayError(loadError))
    } finally {
      setPrivateMessagesLoading(false)
    }
  }

  async function sendPrivateMessage(event) {
    event.preventDefault()
    const contenido = privateMessageText.trim()
    if (!contenido || !selectedRequest || selectedRequest.estado !== 'aceptada') return
    await performAction(async () => {
      const { error: insertError } = await supabase.from('comunidad_mensajes_privados').insert({
        solicitud_id: selectedRequest.id,
        contenido,
      })
      if (insertError) throw insertError
      setPrivateMessageText('')
      await loadPrivateMessages(selectedRequest)
    })
  }

  const requestAlreadySent = (personId) => requests.some((request) =>
    request.estado !== 'rechazada'
      && ((request.solicitante_id === userId && request.destinatario_id === personId)
        || (request.destinatario_id === userId && request.solicitante_id === personId)))

  if (loading) {
    return <section className="community-page"><div className="community-loading">Cargando Comunidad Escolar…</div></section>
  }

  if (error && !profile) {
    return <section className="community-page"><div className="community-alert error" role="alert">{error}</div></section>
  }

  return (
    <section className="community-page">
      <header className="community-heading">
        <div>
          <p className="community-eyebrow"><ShieldCheck size={14} /> Red de cuentas verificadas</p>
          <h2>Comunidad Escolar</h2>
          <p>Conecta con estudiantes y docentes de los centros educativos de la red.</p>
        </div>
        <div className="community-identity">
          <span className="community-avatar">{initials(profile?.nombre)}</span>
          <span><strong>{profile?.nombre}</strong><small>{profile?.rol} · {profile?.centro_nombre}</small></span>
          <BadgeCheck size={18} aria-label="Cuenta verificada" />
        </div>
      </header>

      <div className="community-safety-note">
        <LockKeyhole size={18} />
        <p><strong>Privacidad y comunicación segura.</strong> Esta comunidad no muestra expedientes ni datos de contacto. Los mensajes privados solo se habilitan entre estudiantes después de aceptar una solicitud; la comunicación docente-estudiante ocurre en grupos moderados.</p>
      </div>

      {error && <div className="community-alert error" role="alert">{error}<button type="button" onClick={() => setError('')} aria-label="Cerrar aviso"><X size={15} /></button></div>}
      {notice && <div className="community-alert success" role="status">{notice}<button type="button" onClick={() => setNotice('')} aria-label="Cerrar aviso"><X size={15} /></button></div>}

      <nav className="community-tabs" aria-label="Secciones de Comunidad Escolar">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button type="button" key={id} className={activeTab === id ? 'active' : ''} onClick={() => selectTab(id)}>
            <Icon size={16} /><span>{label}</span>
            {id === 'messages' && incomingRequests.length > 0 && <b>{incomingRequests.length}</b>}
          </button>
        ))}
      </nav>

      {activeTab === 'feed' && (
        <div className="community-layout">
          <div className="community-feed">
            <form className="community-composer" onSubmit={createPost}>
              <div className="community-composer-top">
                <span className="community-avatar">{initials(profile?.nombre)}</span>
                <textarea
                  aria-label="Escribe una publicación"
                  placeholder="Comparte una iniciativa, proyecto o convocatoria intercentros…"
                  value={postText}
                  onChange={(event) => setPostText(event.target.value)}
                  maxLength={3000}
                  required
                />
              </div>
              <input
                ref={postImageInputRef}
                className="community-image-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-label="Selecciona una imagen para la publicación"
                onChange={choosePostImage}
              />
              {postImage && <div className="community-image-preview">
                <img src={postImage.previewUrl} alt="Vista previa de la imagen" />
                <div>
                  <span>{postImage.file.name} · {(postImage.file.size / (1024 * 1024)).toFixed(1)} MB</span>
                  <button type="button" className="community-secondary" onClick={() => setPostImage(null)} disabled={saving}>
                    <X size={14} /> Quitar imagen
                  </button>
                </div>
              </div>}
              <div className="community-composer-bottom">
                <span>Visible para cuentas verificadas de los centros participantes.</span>
                <div className="community-composer-actions">
                  <button type="button" className="community-secondary" onClick={() => postImageInputRef.current?.click()} disabled={saving} aria-label="Añadir imagen" title="Añadir imagen">
                    <ImagePlus size={15} />
                  </button>
                  <button className="community-primary" type="submit" disabled={saving || !postText.trim()}>
                    <Send size={15} /> Publicar
                  </button>
                </div>
              </div>
            </form>

            {posts.map((post) => (
              <article className="community-post" key={post.id}>
                <div className="community-post-header">
                  <span className="community-avatar">{initials(post.nombre_autor)}</span>
                  <div className="community-post-author">
                    <strong>{post.nombre_autor} <BadgeCheck size={14} aria-label="Cuenta verificada" /></strong>
                    <span>{post.rol_autor} · {post.nombre_centro}</span>
                    <time>{dateLabel(post.created_at, { dateStyle: 'medium', timeStyle: 'short' })}</time>
                  </div>
                  <button type="button" className="community-icon-action" aria-label="Reportar publicación" onClick={() => {
                    setReportTarget(reportTarget === post.id ? '' : post.id)
                    setReportReason('contenido_inapropiado')
                  }}><Flag size={17} /></button>
                </div>
                <p className="community-post-content">{post.contenido}</p>
                {post.imagen_url && <img className="community-post-image" src={post.imagen_url} alt={`Imagen compartida por ${post.nombre_autor}`} loading="lazy" />}
                {reportTarget === post.id && (
                  <form className="community-report-form" onSubmit={submitReport}>
                    <label>Motivo del reporte
                      <select value={reportReason} onChange={(event) => setReportReason(event.target.value)}>
                        {reportReasons.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                      </select>
                    </label>
                    <label>Detalle opcional
                      <input value={reportDetail} onChange={(event) => setReportDetail(event.target.value)} maxLength={1000} />
                    </label>
                    <button className="community-secondary" type="submit" disabled={saving}>Enviar reporte</button>
                  </form>
                )}
                <div className="community-post-actions">
                  <button type="button" className={post.reaccion_usuario ? 'reacted' : ''} onClick={() => toggleReaction(post)} disabled={saving}>
                    <Heart size={16} /> {post.reaccion_usuario ? 'Te gusta' : 'Me gusta'} <span>{post.reacciones}</span>
                  </button>
                  <button type="button" onClick={() => toggleComments(post.id)}>
                    <MessageCircle size={16} /> Comentarios <span>{post.comentarios}</span>
                  </button>
                </div>
                {openComments === post.id && (
                  <div className="community-comments">
                    {commentLoading === post.id && <p className="community-muted">Cargando comentarios…</p>}
                    {(comments[post.id] || []).map((comment) => {
                      const author = commentProfiles[comment.autor_id]
                      return <article className="community-comment" key={comment.id}>
                        <span className="community-avatar small">{initials(author?.nombre)}</span>
                        <div><strong>{author?.nombre || 'Miembro verificado'}</strong><small>{author ? `${author.rol} · ${author.centro_nombre}` : ''}</small><p>{comment.contenido}</p></div>
                      </article>
                    })}
                    <form className="community-comment-form" onSubmit={(event) => submitComment(event, post.id)}>
                      <input
                        aria-label="Escribe un comentario"
                        placeholder="Escribe un comentario…"
                        value={commentDrafts[post.id] || ''}
                        onChange={(event) => setCommentDrafts((current) => ({ ...current, [post.id]: event.target.value }))}
                        maxLength={1500}
                        required
                      />
                      <button type="submit" disabled={saving || !String(commentDrafts[post.id] || '').trim()} aria-label="Enviar comentario"><Send size={16} /></button>
                    </form>
                  </div>
                )}
              </article>
            ))}
            {!posts.length && <div className="community-empty"><MessageCircle size={24} /><strong>Aún no hay publicaciones</strong><span>Comparte una iniciativa para iniciar la conversación entre centros.</span></div>}
          </div>

          <aside className="community-side">
            <CommunityGroupSummary groups={groups} joinedGroupIds={joinedGroupIds} centerNames={centerNames} onJoin={joinGroup} saving={saving} />
            <CommunityEventSummary events={events} centerNames={centerNames} />
          </aside>
        </div>
      )}

      {activeTab === 'groups' && (
        <section className="community-section">
          <div className="community-section-heading">
            <div><h3>Grupos moderados</h3><p>El diálogo entre docentes y estudiantes se mantiene dentro de estos espacios.</p></div>
            {!isStudent && <button className="community-primary" type="button" onClick={() => setGroupFormOpen((open) => !open)}><Plus size={16} /> Crear grupo</button>}
          </div>
          {groupFormOpen && <form className="community-inline-form" onSubmit={createGroup}>
            <label>Nombre del grupo<input value={groupName} onChange={(event) => setGroupName(event.target.value)} maxLength={100} required minLength={3} /></label>
            <label>Descripción<textarea value={groupDescription} onChange={(event) => setGroupDescription(event.target.value)} maxLength={1000} /></label>
            <div className="community-form-actions"><button className="community-secondary" type="button" onClick={() => setGroupFormOpen(false)}>Cancelar</button><button className="community-primary" type="submit" disabled={saving}>Crear grupo moderado</button></div>
          </form>}
          {selectedGroup ? (
            <GroupConversation
              group={selectedGroup}
              messages={groupMessages}
              profiles={groupMessageProfiles}
              userId={userId}
              loading={groupMessagesLoading}
              saving={saving}
              text={groupMessageText}
              setText={setGroupMessageText}
              onBack={() => setSelectedGroup(null)}
              onSubmit={sendGroupMessage}
            />
          ) : <div className="community-group-grid">
            {groups.map((group) => {
              const joined = joinedGroupIds.has(group.id)
              return <article className="community-group-card" key={group.id}>
                <div className="community-group-icon"><Users size={20} /></div>
                <span className="community-moderated">Grupo moderado</span>
                <h4>{group.nombre}</h4>
                <p>{group.descripcion || 'Espacio de intercambio intercentros.'}</p>
                <small>{centerNames.get(group.centro_id) || 'Centro de la red'}</small>
                <div className="community-card-actions">
                  <button type="button" className={joined ? 'community-secondary' : 'community-primary'} onClick={() => joinGroup(group)} disabled={saving}>
                    {joined ? 'Salir del grupo' : 'Unirme'}
                  </button>
                  {joined && <button type="button" className="community-secondary" onClick={() => {
                    setSelectedGroup(group)
                    loadGroupMessages(group)
                  }}>Abrir conversación</button>}
                </div>
              </article>
            })}
            {!groups.length && <div className="community-empty"><Users size={24} /><strong>No hay grupos creados todavía</strong><span>{isStudent ? 'El personal verificado puede crear grupos moderados para la comunidad.' : 'Crea el primer grupo moderado de tu centro.'}</span></div>}
          </div>}
        </section>
      )}

      {activeTab === 'events' && (
        <section className="community-section">
          <div className="community-section-heading">
            <div><h3>Eventos intercentros</h3><p>Convocatorias compartidas por personal verificado de la red.</p></div>
            {!isStudent && <button className="community-primary" type="button" onClick={() => setEventFormOpen((open) => !open)}><Plus size={16} /> Crear evento</button>}
          </div>
          {eventFormOpen && <form className="community-inline-form community-event-form" onSubmit={createEvent}>
            <label>Título<input value={eventDraft.titulo} onChange={(event) => setEventDraft((draft) => ({ ...draft, titulo: event.target.value }))} maxLength={150} required minLength={3} /></label>
            <label>Fecha y hora<input type="datetime-local" value={eventDraft.inicia_en} onChange={(event) => setEventDraft((draft) => ({ ...draft, inicia_en: event.target.value }))} required /></label>
            <label>Lugar<input value={eventDraft.lugar} onChange={(event) => setEventDraft((draft) => ({ ...draft, lugar: event.target.value }))} maxLength={200} /></label>
            <label>Descripción<textarea value={eventDraft.descripcion} onChange={(event) => setEventDraft((draft) => ({ ...draft, descripcion: event.target.value }))} maxLength={2000} /></label>
            <div className="community-form-actions"><button className="community-secondary" type="button" onClick={() => setEventFormOpen(false)}>Cancelar</button><button className="community-primary" type="submit" disabled={saving}>Publicar evento</button></div>
          </form>}
          <div className="community-event-grid">
            {events.map((event) => <article className="community-event-card" key={event.id}>
              <div className="community-event-date"><CalendarDays size={18} /><span>{dateLabel(event.inicia_en, { day: '2-digit', month: 'short' })}</span></div>
              <div><h4>{event.titulo}</h4><p>{event.descripcion || 'Evento comunitario intercentros.'}</p><small>{centerNames.get(event.centro_id) || 'Centro de la red'}{event.lugar ? ` · ${event.lugar}` : ''}</small><time>{dateLabel(event.inicia_en, { dateStyle: 'full', timeStyle: 'short' })}</time></div>
            </article>)}
            {!events.length && <div className="community-empty"><CalendarDays size={24} /><strong>No hay eventos próximos</strong><span>{isStudent ? 'El personal verificado puede publicar eventos para los centros participantes.' : 'Crea una convocatoria para compartirla con la red.'}</span></div>}
          </div>
        </section>
      )}

      {activeTab === 'messages' && (
        <section className="community-section">
          {isStudent ? (
            <div className="community-messages-layout">
              <aside className="community-message-list">
                <h3>Mensajes entre estudiantes</h3>
                <p>Las conversaciones se habilitan solo después de aceptar una solicitud.</p>
                <label className="community-search"><Search size={16} /><input value={directorySearch} onChange={(event) => updateDirectorySearch(event.target.value)} placeholder="Buscar estudiante verificado" /></label>
                {directoryLoading && <p className="community-muted">Buscando…</p>}
                {directoryResults.map((person) => <div className="community-person-result" key={`${person.user_id}-${person.centro_id}`}>
                  <span className="community-avatar small">{initials(person.nombre)}</span>
                  <span><strong>{person.nombre}</strong><small>Estudiante · {person.centro_nombre}</small></span>
                  <button type="button" className="community-secondary" disabled={saving || requestAlreadySent(person.user_id)} onClick={() => sendMessageRequest(person)}>
                    {requestAlreadySent(person.user_id) ? 'Solicitado' : 'Solicitar'}
                  </button>
                </div>)}
                {!directoryLoading && directorySearch.trim().length >= 2 && !directoryResults.length && <p className="community-muted">No se encontraron estudiantes verificados.</p>}
                {incomingRequests.length > 0 && <div className="community-request-section"><h4>Solicitudes recibidas</h4>
                  {incomingRequests.map((request) => <RequestRow key={request.id} request={request} onAccept={() => respondToRequest(request, 'aceptada')} onDecline={() => respondToRequest(request, 'rechazada')} saving={saving} />)}
                </div>}
                {outgoingRequests.length > 0 && <div className="community-request-section"><h4>Solicitudes enviadas</h4>
                  {outgoingRequests.map((request) => <div className="community-request-row" key={request.id}><span>{request.otherProfile?.nombre || 'Estudiante'}</span><small>Pendiente de aceptación</small></div>)}
                </div>}
                <div className="community-request-section"><h4>Conversaciones aceptadas</h4>
                  {acceptedRequests.map((request) => <button type="button" className={`community-thread-button ${selectedRequest?.id === request.id ? 'active' : ''}`} key={request.id} onClick={() => {
                    setSelectedRequest(request)
                    loadPrivateMessages(request)
                  }}>
                    <span className="community-avatar small">{initials(request.otherProfile?.nombre)}</span>
                    <span>{request.otherProfile?.nombre || 'Estudiante'}<small>{request.otherProfile?.centro_nombre || 'Cuenta verificada'}</small></span>
                  </button>)}
                  {!acceptedRequests.length && <p className="community-muted">Aún no hay conversaciones aceptadas.</p>}
                </div>
              </aside>
              <div className="community-chat">
                {selectedRequest ? <PrivateConversation
                  request={selectedRequest}
                  currentUserId={userId}
                  messages={privateMessages}
                  profiles={privateMessageProfiles}
                  loading={privateMessagesLoading}
                  saving={saving}
                  text={privateMessageText}
                  setText={setPrivateMessageText}
                  onSubmit={sendPrivateMessage}
                /> : <div className="community-empty"><MessagesSquare size={24} /><strong>Elige una conversación</strong><span>Los mensajes privados solo están disponibles entre estudiantes con solicitud aceptada.</span></div>}
              </div>
            </div>
          ) : (
            <div className="community-empty community-teacher-message">
              <LockKeyhole size={25} /><strong>Mensajes 1:1 no disponibles para personal</strong>
              <span>La comunicación entre docentes y estudiantes se realiza únicamente en grupos moderados. Usa la sección Grupos para continuar.</span>
              <button type="button" className="community-secondary" onClick={() => selectTab('groups')}>Ir a grupos moderados</button>
            </div>
          )}
        </section>
      )}
    </section>
  )
}

function CommunityGroupSummary({ groups, joinedGroupIds, centerNames, onJoin, saving }) {
  return <section className="community-side-card">
    <div className="community-side-title"><div><p>Participa</p><h3>Grupos recomendados</h3></div><Users size={17} /></div>
    {!groups.length && <p className="community-muted">Los grupos aparecerán aquí cuando el personal los cree.</p>}
    {groups.slice(0, 3).map((group) => {
      const joined = joinedGroupIds.has(group.id)
      return <article className="community-side-item" key={group.id}>
        <strong>{group.nombre}</strong><small>Moderado · {centerNames.get(group.centro_id) || 'Red escolar'}</small>
        <button type="button" onClick={() => onJoin(group)} disabled={saving || joined}>{joined ? 'Miembro' : 'Unirme'}</button>
      </article>
    })}
  </section>
}

function CommunityEventSummary({ events, centerNames }) {
  return <section className="community-side-card">
    <div className="community-side-title"><div><p>Agenda compartida</p><h3>Próximos eventos</h3></div><CalendarDays size={17} /></div>
    {!events.length && <p className="community-muted">No hay eventos próximos.</p>}
    {events.slice(0, 3).map((event) => <article className="community-side-event" key={event.id}>
      <time>{dateLabel(event.inicia_en, { day: '2-digit', month: 'short' })}</time>
      <div><strong>{event.titulo}</strong><small>{centerNames.get(event.centro_id) || 'Centro de la red'}</small></div>
    </article>)}
  </section>
}

function GroupConversation({ group, messages, profiles, userId, loading, saving, text, setText, onBack, onSubmit }) {
  return <section className="community-conversation">
    <header><button type="button" className="community-secondary" onClick={onBack}><ArrowLeft size={15} /> Grupos</button><div><h4>{group.nombre}</h4><span><ShieldCheck size={13} /> Grupo moderado</span></div></header>
    <p className="community-moderated-notice">Este espacio es moderado. La comunicación entre docentes y estudiantes debe permanecer aquí; no se permiten mensajes privados entre ambos.</p>
    <div className="community-chat-messages">
      {loading && <p className="community-muted">Cargando conversación…</p>}
      {!loading && !messages.length && <p className="community-muted">Sé la primera persona en compartir un mensaje en este grupo.</p>}
      {messages.map((message) => {
        const author = profiles[message.autor_id]
        return <article className={`community-chat-message ${message.autor_id === userId ? 'mine' : ''}`} key={message.id}>
          <strong>{message.autor_id === userId ? 'Tú' : author?.nombre || 'Miembro verificado'}<small>{author ? ` · ${author.rol} · ${author.centro_nombre}` : ''}</small></strong>
          <p>{message.contenido}</p><time>{dateLabel(message.created_at, { dateStyle: 'short', timeStyle: 'short' })}</time>
        </article>
      })}
    </div>
    <form className="community-chat-form" onSubmit={onSubmit}>
      <input value={text} onChange={(event) => setText(event.target.value)} placeholder="Escribe un mensaje para el grupo…" maxLength={3000} required />
      <button type="submit" className="community-primary" disabled={saving || !text.trim()}><Send size={15} /> Enviar</button>
    </form>
  </section>
}

function RequestRow({ request, onAccept, onDecline, saving }) {
  return <div className="community-request-row">
    <span>{request.otherProfile?.nombre || 'Estudiante verificado'}<small>{request.otherProfile?.centro_nombre || 'Cuenta verificada'}</small></span>
    <div><button type="button" className="community-primary" onClick={onAccept} disabled={saving}>Aceptar</button><button type="button" className="community-secondary" onClick={onDecline} disabled={saving}>Rechazar</button></div>
  </div>
}

function PrivateConversation({ request, currentUserId, messages, profiles, loading, saving, text, setText, onSubmit }) {
  const otherId = request.solicitante_id === currentUserId ? request.destinatario_id : request.solicitante_id
  const otherProfile = request.otherProfile
  return <section className="community-conversation">
    <header><div className="community-avatar">{initials(otherProfile?.nombre)}</div><div><h4>{otherProfile?.nombre || 'Estudiante'}</h4><span>Conversación entre estudiantes verificados</span></div></header>
    <div className="community-chat-messages">
      {loading && <p className="community-muted">Cargando conversación…</p>}
      {!loading && !messages.length && <p className="community-muted">Solicitud aceptada. Puedes iniciar la conversación.</p>}
      {messages.map((message) => {
        const author = profiles[message.autor_id]
        return <article className={`community-chat-message ${message.autor_id === currentUserId ? 'mine' : ''}`} key={message.id}>
          <strong>{message.autor_id === currentUserId ? 'Tú' : author?.nombre || 'Estudiante'}</strong>
          <p>{message.contenido}</p><time>{dateLabel(message.created_at, { dateStyle: 'short', timeStyle: 'short' })}</time>
        </article>
      })}
      {!otherId && <p className="community-muted">No se pudo cargar la otra cuenta de esta conversación.</p>}
    </div>
    <form className="community-chat-form" onSubmit={onSubmit}>
      <input value={text} onChange={(event) => setText(event.target.value)} placeholder="Escribe un mensaje privado…" maxLength={3000} required />
      <button type="submit" className="community-primary" disabled={saving || loading || !text.trim()}><Send size={15} /> Enviar</button>
    </form>
  </section>
}
