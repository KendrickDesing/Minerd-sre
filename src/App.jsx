import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Bell,
  BookOpen,
  Building2,
  Camera,
  CalendarDays,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileClock,
  FileText,
  GraduationCap,
  Clock3,
  History,
  Home,
  Layers,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Printer,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Sun,
  Trash2,
  UserRoundCog,
  Users,
  Wrench,
  X,
} from 'lucide-react'
import { supabase } from './lib/supabase'
import { formatDate, today } from './lib/dates'
import { fetchAllRows } from './lib/pagination'
import { buildAnnualRegisterRows } from './lib/annual-register'
import { summarizeAnnualAttendance } from './lib/annual-report'
import AttendanceRollDialog from './components/AttendanceRollDialog'
import StudentPortal from './StudentPortal'
import CommunityPage from './CommunityPage'
import './App.css'

const navigation = [
  { group: 'Centro educativo', items: [
    { id: 'home', label: 'Inicio del Centro', icon: Home },
    { id: 'team', label: 'Personal / Equipo', icon: Users },
    { id: 'students', label: 'Estudiantes', icon: GraduationCap },
    { id: 'sections', label: 'Secciones', icon: Layers },
    { id: 'attendance', label: 'Asistencia', icon: ClipboardCheck },
    { id: 'grades', label: 'Calificaciones', icon: BookOpen },
    { id: 'evaluations', label: 'Evaluaciones especiales', icon: CalendarDays },
    { id: 'requests', label: 'Solicitudes / Rectoría', icon: ClipboardList },
  ] },
  { group: 'Gestión', items: [
    { id: 'academic', label: 'Área Académica', icon: FileText },
    { id: 'technical', label: 'Área Técnica', icon: Wrench },
    { id: 'audit', label: 'Auditoría', icon: History },
    { id: 'annual', label: 'Cierre anual', icon: FileClock },
    { id: 'incidents', label: 'Incidencias', icon: AlertCircle },
  ] },
  { group: 'Comunidad', items: [
    { id: 'community', label: 'Comunidad Escolar', icon: MessageSquare },
  ] },
  { group: 'Administración', items: [
    { id: 'settings', label: 'Configuración', icon: Settings },
    { id: 'subscription', label: 'Suscripción y facturación', icon: CreditCard },
    { id: 'profile', label: 'Mi perfil', icon: UserRoundCog },
  ] },
]

const statusLabels = {
  presente: 'Presente',
  ausente: 'Ausente',
  tardanza: 'Tardanza',
  tarde: 'Tardanza',
  atendido: 'Atendido',
  excusa: 'Excusa',
  retiro: 'Retiro',
  pendiente: 'Pendiente',
  en_proceso: 'En proceso',
  resuelto: 'Resuelto',
}

async function markNotificationsRead(ids) {
  if (!ids.length) return
  setSaving(true)
  setError('')
  try {
    const { error: updateError } = await supabase.rpc('marcar_notificaciones_leidas', { p_ids: ids })
    if (updateError) throw updateError
    setNotice('Notificación marcada como leída.')
    setReloadToken((token) => token + 1)
  } catch (updateError) {
    setError(messageFor(updateError))
  } finally {
    setSaving(false)
  }
}

async function sendPendingNotifications() {
  setSaving(true)
  setError('')
  try {
    const { data, error: sendError } = await supabase.functions.invoke('send-notifications', {
      body: { centro_id: centerId },
    })
    if (sendError) throw sendError
    setNotice(`Correo enviados: ${data?.sent || 0}. Fallidos: ${data?.failed || 0}.`)
    setReloadToken((token) => token + 1)
  } catch (sendError) {
    setError(await functionMessageFor(sendError))
  } finally {
    setSaving(false)
  }
}

const rolePermissionActions = [
  { value: 'ver', label: 'Ver' },
  { value: 'crear', label: 'Crear' },
  { value: 'editar', label: 'Editar' },
  { value: 'eliminar', label: 'Eliminar' },
]

const rolePermissionModules = [
  { value: 'secciones', label: 'Secciones' },
  { value: 'estudiantes', label: 'Estudiantes' },
  { value: 'asistencia', label: 'Asistencia' },
  { value: 'curriculo', label: 'Currículo académico' },
  { value: 'calificaciones_academicas', label: 'Calificaciones académicas' },
  { value: 'curriculo_tecnico', label: 'Currículo técnico' },
  { value: 'calificaciones_tecnicas', label: 'Calificaciones técnicas' },
  { value: 'incidencias', label: 'Incidencias', actions: rolePermissionActions.filter((action) => action.value !== 'eliminar') },
]

const pageTitles = Object.fromEntries(
  navigation.flatMap((group) => group.items.map(({ id, label }) => [id, label])),
)

function messageFor(error) {
  return error?.message || 'Ocurrió un error inesperado.'
}

async function functionMessageFor(error) {
  const response = error?.context
  if (response && typeof response.clone === 'function') {
    try {
      const body = await response.clone().json()
      if (typeof body?.error === 'string') return body.error
    } catch {
      return messageFor(error)
    }
  }
  return messageFor(error)
}

function isMissingSchemaObject(error) {
  return ['42P01', '42703', '42883', 'PGRST202', 'PGRST204', 'PGRST205'].includes(error?.code)
}

function readable(value) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'object') return JSON.stringify(value)
  const text = String(value)
  return statusLabels[text.toLowerCase()] || text
}

function studentName(student) {
  return [student?.nombres, student?.apellidos].filter(Boolean).join(' ') || 'Estudiante'
}

function normalizeSearchText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
}

function sectionName(section) {
  if (!section) return '—'
  return `${section.grado || ''} ${section.seccion || ''}`.trim() || 'Sección'
}

const passwordRecoveryStorageKey = 'registro-escolar:password-recovery-user'
const themeStorageKey = 'registro-escolar:theme'

function App() {
  const [theme, setTheme] = useState(() => {
    const saved = window.localStorage.getItem(themeStorageKey)
    if (saved === 'light' || saved === 'dark') return saved
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authError, setAuthError] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordRecoveryUserId, setPasswordRecoveryUserId] = useState(() =>
    window.localStorage.getItem(passwordRecoveryStorageKey) || '',
  )
  const [passwordRecoverySent, setPasswordRecoverySent] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [centers, setCenters] = useState([])
  const [centerId, setCenterId] = useState('')
  const [profile, setProfile] = useState(null)
  const [studentIdentity, setStudentIdentity] = useState(null)
  const [identityNotice, setIdentityNotice] = useState('')
  const [studentEmailAvailable, setStudentEmailAvailable] = useState(false)
  const [activePage, setActivePage] = useState('home')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [baseLoading, setBaseLoading] = useState(false)
  const [pageLoading, setPageLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const pendingTeamSearch = useRef('')
  const [pageRows, setPageRows] = useState([])
  const [annualReportData, setAnnualReportData] = useState({
    attendance: [],
    subjects: [],
    academicCompetencies: [],
    academicGrades: [],
    technicalOutcomes: [],
    technicalActivities: [],
    technicalGrades: [],
    specifications: [],
    teachingRecords: [],
    specialEvaluations: [],
    missing: [],
    demographicsAvailable: true,
  })
  const [permissionsBySection, setPermissionsBySection] = useState({})
  const [incidentEvidence, setIncidentEvidence] = useState({ key: '', urls: [], error: '' })
  const [subscriptionInfo, setSubscriptionInfo] = useState(null)
  const [sections, setSections] = useState([])
  const [students, setStudents] = useState([])
  const [members, setMembers] = useState([])
  const [academicCompetencies, setAcademicCompetencies] = useState([])
  const [technicalOutcomes, setTechnicalOutcomes] = useState([])
  const [technicalActivities, setTechnicalActivities] = useState([])
  const [subjectCatalog, setSubjectCatalog] = useState([])
  const [customRoles, setCustomRoles] = useState([])
  const [metrics, setMetrics] = useState({ grades: null, attendance: null, late: null })
  const [reloadToken, setReloadToken] = useState(0)
  const [dialog, setDialog] = useState(null)
  const [attendanceRollOpen, setAttendanceRollOpen] = useState(false)
  const [selectedRecord, setSelectedRecord] = useState(null)
  const [selectedLatenessRecord, setSelectedLatenessRecord] = useState(null)
  const [latenessFollowUpsAvailable, setLatenessFollowUpsAvailable] = useState(true)
  const [academicTab, setAcademicTab] = useState('competencias')
  const [technicalTab, setTechnicalTab] = useState('resultados')
  const [settingsTab, setSettingsTab] = useState('centro')
  const [attendanceDate, setAttendanceDate] = useState(today())
  const [attendanceSection, setAttendanceSection] = useState('')
  const [sheetMonth, setSheetMonth] = useState(today().slice(0, 7))
  const [annualView, setAnnualView] = useState('resumen')

  const activeCenter = centers.find((center) => center.id === centerId) || null
  const centerRoles = String(activeCenter?.rol_usuario || '').split(' · ').map((role) => role.trim()).filter(Boolean)
  const profileRoleLabel = [...new Set([
    profile?.rol,
    centerRoles.find((role) => role.toLocaleLowerCase() === 'administrador'),
  ].filter(Boolean))].join(' · ') || 'Usuario'
  const canManageCenter = String(activeCenter?.rol_usuario || '')
    .split(' · ')
    .some((role) => ['administrador', 'director'].includes(role.trim().toLocaleLowerCase()))
  const canManageMemberRoles = centerRoles.some((role) => role.toLocaleLowerCase() === 'administrador')
  const memberRoleOptions = [...new Set([
    'administrador',
    'director',
    'docente',
    ...members.flatMap((member) => member.roles || []),
  ])].sort((a, b) => a.localeCompare(b))
  const administratorCount = members.filter((member) =>
    (member.roles || []).some((role) => role.toLocaleLowerCase() === 'administrador')).length
  const hasPermission = (module, action) => canManageCenter || Object.values(permissionsBySection)
    .some((permissions) => permissions.some((permission) => permission.modulo === module && permission.accion === action))
  const canViewPage = (page) => {
    if (page === 'community') return Boolean(session?.user?.id && centerId)
    if (['team', 'settings', 'subscription', 'annual', 'notifications'].includes(page)) return canManageCenter
    const modulesByPage = {
      students: ['estudiantes'],
      sections: ['secciones'],
      attendance: ['asistencia'],
      'attendance-sheet': ['asistencia'],
      lateness: ['asistencia'],
      grades: ['calificaciones_academicas'],
      evaluations: ['calificaciones_academicas', 'calificaciones_tecnicas'],
      requests: ['calificaciones_academicas', 'calificaciones_tecnicas'],
      academic: ['curriculo', 'calificaciones_academicas'],
      technical: ['curriculo_tecnico', 'calificaciones_tecnicas'],
      audit: ['calificaciones_academicas', 'calificaciones_tecnicas'],
      incidents: ['incidencias'],
    }
    return !modulesByPage[page] || modulesByPage[page].some((module) => hasPermission(module, 'ver'))
  }
  const recordPermissionModule = (record) => {
    if (!record) return null
    const type = record.__type
    if (type === 'student') return 'estudiantes'
    if (type === 'section') return 'secciones'
    if (type === 'attendance') return 'asistencia'
    if (type === 'incident') return 'incidencias'
    if (type === 'academicGrade' || type === 'grade') return 'calificaciones_academicas'
    if (type === 'specialEvaluation') return record.area === 'academica' ? 'calificaciones_academicas' : 'calificaciones_tecnicas'
    if (type === 'curriculumSpecification' || type === 'teachingRecord') {
      return record.area === 'academica' ? 'curriculo' : 'curriculo_tecnico'
    }
    if (type === 'competency' || (type === 'subject' && record.area === 'academica')) return 'curriculo'
    if (type === 'result' || type === 'activity' || type === 'activityGrade' || (typeof type === 'string' && type.startsWith('technical-')) || (type === 'subject' && record.area === 'tecnica')) {
      return type === 'activityGrade' || type === 'technical-calificaciones' ? 'calificaciones_tecnicas' : 'curriculo_tecnico'
    }
    return null
  }
  const canEditRecord = (record) => {
    if (canManageCenter) return true
    const module = recordPermissionModule(record)
    return module ? hasPermission(module, 'editar') : false
  }
  const canDeleteRecord = (record) => {
    if (canManageCenter) return true
    const module = recordPermissionModule(record)
    return module ? hasPermission(module, 'eliminar') : false
  }
  const canCreateOnPage = (page) => {
    if (page === 'academic') return hasPermission(
      activeAcademicTab === 'calificaciones' ? 'calificaciones_academicas' : 'curriculo',
      'crear',
    )
    if (page === 'technical') return hasPermission(
      activeTechnicalTab === 'calificaciones' ? 'calificaciones_tecnicas' : 'curriculo_tecnico',
      'crear',
    )
    if (page === 'evaluations') return hasPermission('calificaciones_academicas', 'crear')
      || hasPermission('calificaciones_tecnicas', 'crear')
    const moduleByPage = {
      students: 'estudiantes',
      sections: 'secciones',
      grades: 'calificaciones_academicas',
      incidents: 'incidencias',
    }
    return moduleByPage[page] ? hasPermission(moduleByPage[page], 'crear') : false
  }
  const activeAcademicTab = academicTab === 'calificaciones'
    ? (hasPermission('calificaciones_academicas', 'ver') ? 'calificaciones' : 'competencias')
    : (hasPermission('curriculo', 'ver') ? academicTab : 'calificaciones')
  const activeTechnicalTab = technicalTab === 'calificaciones'
    ? (hasPermission('calificaciones_tecnicas', 'ver') ? 'calificaciones' : 'resultados')
    : (hasPermission('curriculo_tecnico', 'ver') ? technicalTab : 'calificaciones')
  const visibleNavigation = navigation.map((group) => ({
    ...group,
    items: group.items.filter((item) => canViewPage(item.id)),
  })).filter((group) => group.items.length)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem(themeStorageKey, theme)
  }, [theme])

  function toggleTheme() {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }

  useEffect(() => {
    if (!supabase) {
      setAuthError('Falta configurar la conexión con Supabase.')
      setAuthLoading(false)
      return undefined
    }

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) setAuthError(messageFor(sessionError))
      setSession(data?.session || null)
      setAuthLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      setAuthLoading(false)
      setAuthError('')
      if (event === 'PASSWORD_RECOVERY' && nextSession?.user?.id) {
        window.localStorage.setItem(passwordRecoveryStorageKey, nextSession.user.id)
        setPasswordRecoveryUserId(nextSession.user.id)
      } else if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
        window.localStorage.removeItem(passwordRecoveryStorageKey)
        setPasswordRecoveryUserId('')
      }
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem(themeStorageKey, theme)
  }, [theme])

  function toggleTheme() {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }

  useEffect(() => {
    let active = true
    if (!session?.user?.id) {
      setCenters([])
      setCenterId('')
      setProfile(null)
      setStudentIdentity(null)
      setIdentityNotice('')
      setPermissionsBySection({})
      return () => { active = false }
    }

    async function loadIdentity() {
      setBaseLoading(true)
      setError('')
      setIdentityNotice('')
      setStudentIdentity(null)
      try {
        const [membershipResult, profileResult] = await Promise.all([
          supabase.from('miembros_centros').select('centro_id, user_id, rol').eq('user_id', session.user.id),
          supabase.from('profiles').select('id, nombre, apellidos, rol').eq('id', session.user.id).maybeSingle(),
        ])
        if (membershipResult.error) throw membershipResult.error
        if (profileResult.error) throw profileResult.error

        const memberships = membershipResult.data || []
        if (!memberships.length) {
          const studentResult = await supabase.from('cuentas_estudiantes')
            .select('estudiante_id')
            .eq('user_id', session.user.id)
            .maybeSingle()
          if (!active) return
          if (studentResult.error) {
            if (isMissingSchemaObject(studentResult.error)) {
              setIdentityNotice('El portal estudiantil requiere aplicar la migración 20261211000000_portal_estudiantil_seguro.sql.')
            } else {
              throw studentResult.error
            }
          } else if (studentResult.data?.estudiante_id) {
            setStudentIdentity({ estudianteId: studentResult.data.estudiante_id })
          }
        }
        const centerIds = [...new Set(memberships.map((member) => member.centro_id).filter(Boolean))]
        let centerRows = []
        if (centerIds.length) {
          const centerResult = await supabase.from('centros_educativos')
            .select('id, nombre, distrito, codigo_institucional, periodo_escolar, telefono_oficial, direccion_fisica')
            .in('id', centerIds)
            .order('nombre')
          if (centerResult.error) throw centerResult.error
          centerRows = centerResult.data || []
        }
        if (!active) return

        setProfile(profileResult.data)
        setCenters(centerRows.map((center) => ({
          ...center,
          rol_usuario: [...new Set(memberships.filter((member) => member.centro_id === center.id).map((member) => member.rol).filter(Boolean))].join(' · '),
        })))
        setCenterId((current) => centerRows.some((center) => center.id === current) ? current : centerRows[0]?.id || '')
      } catch (loadError) {
        if (active) setError(`No se pudo cargar el acceso al centro: ${messageFor(loadError)}`)
      } finally {
        if (active) setBaseLoading(false)
      }
    }

    loadIdentity()
    return () => { active = false }
  }, [session])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem(themeStorageKey, theme)
  }, [theme])

  function toggleTheme() {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }

  useEffect(() => {
    let active = true
    if (!session?.user?.id || !centerId) {
      setSections([])
      setStudents([])
      setPermissionsBySection({})
      setMembers([])
      setAcademicCompetencies([])
      setTechnicalOutcomes([])
      setTechnicalActivities([])
      setSubjectCatalog([])
      setCustomRoles([])
      setPageRows([])
      setAnnualReportData({
        attendance: [],
        subjects: [],
        academicCompetencies: [],
        academicGrades: [],
        technicalOutcomes: [],
        technicalActivities: [],
        technicalGrades: [],
        specifications: [],
        teachingRecords: [],
        specialEvaluations: [],
        missing: [],
        demographicsAvailable: true,
      })
      return () => { active = false }
    }

    async function loadPage() {
      setPageLoading(true)
      setError('')
      setNotice('')
      if (activePage === 'lateness') setLatenessFollowUpsAvailable(true)
      setSearch(activePage === 'team' ? pendingTeamSearch.current : '')
      pendingTeamSearch.current = ''
      setPageRows([])
      if (activePage === 'community') {
        setPageLoading(false)
        return
      }
      if (activePage === 'annual') {
        setAnnualReportData({
          attendance: [],
          subjects: [],
          academicCompetencies: [],
          academicGrades: [],
          technicalOutcomes: [],
          technicalActivities: [],
          technicalGrades: [],
          specifications: [],
          teachingRecords: [],
          specialEvaluations: [],
          missing: [],
          demographicsAvailable: true,
        })
      }

      try {
        const centerSections = await fetchAllRows(() => supabase.from('secciones')
          .select('id, docente_id, centro, anio_escolar, grado, seccion, modulo_formativo, centro_id, created_at')
          .eq('centro_id', centerId)
          .order('grado')
          .order('seccion'))
        const sectionIds = centerSections.map((section) => section.id)

        let studentRows = []
        let studentSchemaNotice = ''
        let demographicsAvailable = true
        let studentPortalSchemaAvailable = true
        let studentEmailAvailableForPage = true
        if (sectionIds.length) {
          const studentFields = activePage === 'students'
            ? 'id, seccion_id, numero_lista, nombres, apellidos, matricula, genero, contacto_tutor, correo_institucional, fecha_nacimiento, lugar_nacimiento, nacionalidad, domicilio, telefono_contacto, contacto_emergencia, parentesco_emergencia, notas, created_at'
            : activePage === 'annual'
              ? 'id, seccion_id, numero_lista, nombres, apellidos, matricula, genero, contacto_tutor, fecha_nacimiento, lugar_nacimiento, nacionalidad, domicilio, telefono_contacto, contacto_emergencia, parentesco_emergencia, created_at'
            : 'id, seccion_id, numero_lista, nombres, apellidos, matricula, genero, created_at'
          try {
            studentRows = await fetchAllRows(() => supabase.from('estudiantes')
              .select(studentFields)
              .in('seccion_id', sectionIds)
              .order('numero_lista'))
          } catch (studentError) {
            if (!['students', 'annual'].includes(activePage) || !isMissingSchemaObject(studentError)) throw studentError
            if (activePage === 'students') {
              studentEmailAvailableForPage = false
              studentPortalSchemaAvailable = false
              studentSchemaNotice = 'La ficha de acceso estudiantil requiere aplicar la migración del portal estudiantil.'
              try {
                studentRows = await fetchAllRows(() => supabase.from('estudiantes')
                  .select('id, seccion_id, numero_lista, nombres, apellidos, matricula, genero, contacto_tutor, fecha_nacimiento, lugar_nacimiento, nacionalidad, domicilio, telefono_contacto, contacto_emergencia, parentesco_emergencia, notas, created_at')
                  .in('seccion_id', sectionIds)
                  .order('numero_lista'))
              } catch (demographicError) {
                if (!isMissingSchemaObject(demographicError)) throw demographicError
                demographicsAvailable = false
                studentRows = await fetchAllRows(() => supabase.from('estudiantes')
                  .select('id, seccion_id, numero_lista, nombres, apellidos, matricula, genero, contacto_tutor, notas, created_at')
                  .in('seccion_id', sectionIds)
                  .order('numero_lista'))
                studentRows = studentRows.map((student) => ({ ...student, demographicsAvailable: false }))
              }
            } else {
              demographicsAvailable = false
              studentSchemaNotice = 'La ficha ampliada de estudiantes requiere aplicar la migración del registro curricular.'
              studentRows = await fetchAllRows(() => supabase.from('estudiantes')
                .select('id, seccion_id, numero_lista, nombres, apellidos, matricula, genero, contacto_tutor, notas, created_at')
                .in('seccion_id', sectionIds)
                .order('numero_lista'))
              studentRows = studentRows.map((student) => ({ ...student, demographicsAvailable: false }))
            }
          }
        }
        if (!active) return
        if (activePage === 'students') setStudentEmailAvailable(studentEmailAvailableForPage)
        setSections(centerSections)
        setStudents(studentRows)

        let rows = []
        let supplementalNotice = studentSchemaNotice
        if (sectionIds.length) {
          const permissionResult = await supabase.rpc('permisos_usuario_secciones', { p_seccion_ids: sectionIds })
          if (permissionResult.error) {
            if (!isMissingSchemaObject(permissionResult.error)) throw permissionResult.error
            supplementalNotice = 'La navegación por privilegios requiere aplicar la migración SQL de mejoras operativas.'
            setPermissionsBySection({})
          } else {
            setPermissionsBySection(permissionResult.data || {})
          }
        } else {
          setPermissionsBySection({})
        }
        let catalogAvailable = true
        let centerSubjects = []
        let centerRoles = []
        if (['academic', 'technical', 'evaluations', 'annual'].includes(activePage) && sectionIds.length) {
          const subjectResult = await supabase.from('asignaturas_centro')
            .select('id, seccion_id, area, codigo, nombre, orden, creado_en')
            .in('seccion_id', sectionIds)
            .order('orden')
            .order('nombre')
          if (subjectResult.error) {
            if (!isMissingSchemaObject(subjectResult.error)) throw subjectResult.error
            catalogAvailable = false
            supplementalNotice = 'El catálogo de asignaturas y coordinaciones requiere aplicar la migración SQL incluida en el proyecto.'
          } else {
            centerSubjects = subjectResult.data || []
          }
          if (!active) return
          setSubjectCatalog(centerSubjects)
        } else if (['academic', 'technical', 'evaluations', 'annual'].includes(activePage)) {
          setSubjectCatalog([])
        }
        if (activePage === 'home' || activePage === 'team' || activePage === 'settings') {
          const memberResult = await supabase.from('miembros_centros')
            .select('centro_id, user_id, rol, assigned_by, assigned_at')
            .eq('centro_id', centerId)
            .order('assigned_at', { ascending: false })
          if (memberResult.error) throw memberResult.error
          const memberRows = memberResult.data || []
          const userIds = [...new Set(memberRows.map((member) => member.user_id).filter(Boolean))]
          let profiles = []
          if (userIds.length) {
            const profileResult = await supabase.from('profiles')
              .select('id, nombre, apellidos, rol')
              .in('id', userIds)
            if (profileResult.error) throw profileResult.error
            profiles = profileResult.data || []
          }
          const profileById = new Map(profiles.map((item) => [item.id, item]))
          const peopleById = new Map()
          for (const member of memberRows) {
            const profile = profileById.get(member.user_id)
            const person = peopleById.get(member.user_id) || {
              user_id: member.user_id,
              nombre_completo: [profile?.nombre, profile?.apellidos].filter(Boolean).join(' ') || member.user_id,
              rol_perfil: profile?.rol || '',
              roles: [],
              assigned_at: member.assigned_at,
            }
            if (member.rol && !person.roles.includes(member.rol)) person.roles.push(member.rol)
            if (member.assigned_at && (!person.assigned_at || member.assigned_at > person.assigned_at)) {
              person.assigned_at = member.assigned_at
            }
            peopleById.set(member.user_id, person)
          }
          const people = [...peopleById.values()].map((person) => {
            const roles = person.roles.sort()
            return { ...person, roles, rol: roles.join(' · ') }
          })
          setMembers(people)
          if (activePage === 'team') rows = people
          if (activePage === 'settings' && ['roles', 'assignments'].includes(settingsTab)) {
            const roleResult = await supabase.from('roles_personalizados_centro')
              .select('id, centro_id, nombre, descripcion, creado_por, creado_en')
              .eq('centro_id', centerId)
              .order('nombre')
            if (roleResult.error) throw roleResult.error
            centerRoles = roleResult.data || []
            if (settingsTab === 'roles' && centerRoles.length) {
              const permissionResult = await supabase.from('permisos_roles_personalizados')
                .select('rol_id, modulo, accion')
                .in('rol_id', centerRoles.map((role) => role.id))
              if (permissionResult.error) throw permissionResult.error
              const permissionsByRole = new Map()
              for (const permission of permissionResult.data || []) {
                const permissions = permissionsByRole.get(permission.rol_id) || []
                permissions.push({ modulo: permission.modulo, accion: permission.accion })
                permissionsByRole.set(permission.rol_id, permissions)
              }
              centerRoles = centerRoles.map((role) => ({
                ...role,
                permisos: permissionsByRole.get(role.id) || [],
              }))
            }
            setCustomRoles(centerRoles)
            if (settingsTab === 'roles') rows = centerRoles
          }
          if (activePage === 'settings' && settingsTab === 'coordinators') {
            const coordinatorResult = await supabase.from('coordinaciones_area')
              .select('id, centro_id, user_id, area, asignado_por, asignado_en')
              .eq('centro_id', centerId)
              .order('area')
            if (coordinatorResult.error) {
              if (!isMissingSchemaObject(coordinatorResult.error)) throw coordinatorResult.error
              supplementalNotice = 'La gestión de coordinadores requiere aplicar la migración SQL incluida en el proyecto.'
            } else {
              rows = (coordinatorResult.data || []).map((coordinator) => ({
                ...coordinator,
                nombre_completo: peopleById.get(coordinator.user_id)?.nombre_completo || coordinator.user_id,
              }))
            }
          }
          if (activePage === 'settings' && settingsTab === 'assignments') {
            const assignmentResult = await supabase.from('asignaciones_roles_personalizados')
              .select('centro_id, rol_id, user_id, seccion_id, asignado_por, asignado_en')
              .eq('centro_id', centerId)
              .order('asignado_en', { ascending: false })
            if (assignmentResult.error) throw assignmentResult.error
            rows = (assignmentResult.data || []).map((assignment) => ({
              ...assignment,
              id: `${assignment.rol_id}:${assignment.user_id}:${assignment.seccion_id}`,
              nombre_completo: peopleById.get(assignment.user_id)?.nombre_completo || assignment.user_id,
              rol_nombre: centerRoles.find((role) => role.id === assignment.rol_id)?.nombre || 'Puesto eliminado',
              alcance: assignment.seccion_id
                ? sectionName(centerSections.find((section) => section.id === assignment.seccion_id))
                : 'Todo el centro',
            }))
          }
        }

        if (activePage === 'students') {
          if (canManageCenter && studentPortalSchemaAvailable && studentRows.length) {
            const linkResult = await supabase.from('cuentas_estudiantes')
              .select('estudiante_id')
              .in('estudiante_id', studentRows.map((student) => student.id))
            if (linkResult.error) {
              if (!isMissingSchemaObject(linkResult.error)) throw linkResult.error
              studentPortalSchemaAvailable = false
              supplementalNotice = 'La gestión del acceso estudiantil requiere aplicar la migración del portal estudiantil.'
            } else {
              const linkedStudents = new Set((linkResult.data || []).map((link) => link.estudiante_id))
              studentRows = studentRows.map((student) => ({ ...student, portal_vinculado: linkedStudents.has(student.id) }))
            }
          }
          rows = studentRows
        }
        if (activePage === 'sections') rows = centerSections
        if (activePage === 'attendance-sheet' && sectionIds.length) {
          const monthStart = new Date(`${sheetMonth}-01T00:00:00Z`)
          if (!Number.isNaN(monthStart.getTime())) {
            const nextMonthStart = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 1))
              .toISOString()
              .slice(0, 10)
            rows = await fetchAllRows(() => supabase.from('asistencia')
                .select('id, seccion_id, estudiante_id, fecha, estado, observacion, created_at')
                .in('seccion_id', sectionIds)
                .gte('fecha', `${sheetMonth}-01`)
                .lt('fecha', nextMonthStart)
                .order('fecha', { ascending: true })
                .order('id', { ascending: true }))
          }
        }
        if (activePage === 'attendance' || activePage === 'technical' || activePage === 'lateness') {
          if (sectionIds.length) {
            rows = await fetchAllRows(() => {
              let attendanceQuery = supabase.from('asistencia')
              .select('id, seccion_id, estudiante_id, fecha, estado, observacion, created_at')
              .in('seccion_id', sectionIds)
              .order('fecha', { ascending: false })
              if (activePage === 'attendance' && attendanceDate) attendanceQuery = attendanceQuery.eq('fecha', attendanceDate)
              if (activePage === 'technical' || activePage === 'lateness') attendanceQuery = attendanceQuery.in('estado', ['tardanza', 'tarde', 'retraso'])
              return attendanceQuery
            })
          }
          if (activePage === 'attendance' && rows.length) {
            const noticeResult = await supabase.from('avisos_estudiantes')
              .select('asistencia_id, estudiante_id, fecha, titulo, mensaje')
              .in('asistencia_id', rows.map((attendance) => attendance.id))
            if (noticeResult.error) {
              if (!isMissingSchemaObject(noticeResult.error)) throw noticeResult.error
              supplementalNotice = 'Los avisos de seguimiento requieren aplicar la migración del portal estudiantil.'
            } else {
              const noticeByAttendance = new Map((noticeResult.data || []).map((notice) => [notice.asistencia_id, notice]))
              rows = rows.map((attendance) => ({
                ...attendance,
                aviso_estudiante: noticeByAttendance.get(attendance.id) || null,
                mensaje_estudiante: noticeByAttendance.get(attendance.id)?.mensaje || '',
              }))
            }
          }
          if (activePage === 'attendance' && !rows.length) {
            supplementalNotice = 'No hay registros para la fecha seleccionada. Puedes iniciar el pase de lista.'
          }
          if (activePage === 'lateness') {
            try {
              let followUps
              if (rows.length) {
                followUps = await fetchAllRows(() => supabase.from('seguimientos_tardanzas')
                  .select('id, asistencia_id, centro_id, seccion_id, estudiante_id, motivo, acuerdos, estado, registrado_por, atendido_por, atendido_en, creado_en, actualizado_en')
                  .in('asistencia_id', rows.map((row) => row.id)))
              } else {
                const { data: emptyRows, error: followUpError } = await supabase.from('seguimientos_tardanzas').select('id').limit(1)
                if (followUpError) throw followUpError
                followUps = emptyRows || []
              }
              const followUpByAttendance = new Map(followUps.map((followUp) => [followUp.asistencia_id, followUp]))
              rows = rows.map((row) => ({ ...row, seguimiento: followUpByAttendance.get(row.id) || null }))
              if (active) setLatenessFollowUpsAvailable(true)
            } catch (followUpError) {
              if (!isMissingSchemaObject(followUpError)) throw followUpError
              supplementalNotice = 'Aplica la migración 20261215000000_seguimiento_tardanzas.sql en Supabase para guardar el seguimiento manual.'
              rows = rows.map((row) => ({ ...row, seguimiento: null }))
              if (active) setLatenessFollowUpsAvailable(false)
            }
          }
        }
        if (activePage === 'grades') {
          const studentIds = studentRows.map((student) => student.id)
          if (studentIds.length) {
            rows = await fetchAllRows(() => supabase.from('calificaciones_periodo')
              .select('id, estudiante_id, periodo, resultado_aprendizaje, nota, created_at')
              .in('estudiante_id', studentIds)
              .order('created_at', { ascending: false }))
          }
        }
        if (activePage === 'evaluations' && sectionIds.length) {
          const evaluationRows = await fetchAllRows(() => supabase.from('evaluaciones_especiales')
            .select('id, seccion_id, estudiante_id, asignatura_id, area, tipo, anio_escolar, fecha, asistencia, calificacion, observaciones, registrado_en')
            .in('seccion_id', sectionIds)
            .order('fecha', { ascending: false }))
          const sectionById = new Map(centerSections.map((section) => [section.id, section]))
          const studentById = new Map(studentRows.map((student) => [student.id, student]))
          const subjectById = new Map(centerSubjects.map((subject) => [subject.id, subject]))
          rows = evaluationRows.map((record) => ({
            ...record,
            estudiante_nombre: studentName(studentById.get(record.estudiante_id)),
            seccion_nombre: sectionName(sectionById.get(record.seccion_id)),
            asignatura_nombre: subjectById.get(record.asignatura_id)?.nombre || 'Sin asignatura',
          }))
        }
        if (activePage === 'requests' && sectionIds.length) {
          rows = await fetchAllRows(() => supabase.from('solicitudes_cambio_calificacion')
            .select('id, seccion_id, estudiante_id, tipo_calificacion, periodo, seccion_etiqueta, modulo_formativo, estudiante_nombre, docente_nombre, valor_anterior, valor_propuesto, motivo, estado, solicitado_en, resuelto_en, motivo_resolucion')
            .in('seccion_id', sectionIds)
            .order('solicitado_en', { ascending: false }))
        }
        if (activePage === 'audit' && sectionIds.length) {
          rows = await fetchAllRows(() => supabase.from('auditoria_calificaciones')
            .select('id, seccion_id, centro, seccion_etiqueta, modulo_formativo, estudiante_nombre, actor_nombre, accion, detalles, creado_en')
            .in('seccion_id', sectionIds)
            .order('creado_en', { ascending: false }))
        }
        if (activePage === 'academic') {
          const subjectRows = centerSubjects.filter((subject) => subject.area === 'academica')
          let competencies = []
          if (sectionIds.length) {
            let result = catalogAvailable
              ? await supabase.from('competencias_academicas')
                .select('id, seccion_id, codigo, nombre, orden, asignatura_id, created_at')
                .in('seccion_id', sectionIds)
                .order('orden')
              : await supabase.from('competencias_academicas')
                .select('id, seccion_id, codigo, nombre, orden, created_at')
                .in('seccion_id', sectionIds)
                .order('orden')
            if (result.error && catalogAvailable && isMissingSchemaObject(result.error)) {
              catalogAvailable = false
              supplementalNotice = 'Aplica la migración de asignaturas para vincular competencias al catálogo.'
              result = await supabase.from('competencias_academicas')
                .select('id, seccion_id, codigo, nombre, orden, created_at')
                .in('seccion_id', sectionIds)
                .order('orden')
            }
            if (result.error) throw result.error
            competencies = result.data || []
          }
          if (!active) return
          const competencyRows = competencies.map((competency) => ({
            ...competency,
            asignatura_nombre: centerSubjects.find((subject) => subject.id === competency.asignatura_id)?.nombre || '',
          }))
          setAcademicCompetencies(competencyRows)
          if (activeAcademicTab === 'asignaturas') {
            rows = subjectRows
          } else if (activeAcademicTab === 'competencias') {
            rows = competencyRows
          } else if (activeAcademicTab === 'calificaciones') {
            const studentIds = studentRows.map((student) => student.id)
            if (studentIds.length && competencies.length) {
              const grades = await fetchAllRows(() => supabase.from('calificaciones_competencias')
                .select('id, estudiante_id, competencia_id, periodo, nota, recuperacion_pedagogica, created_at')
                .in('estudiante_id', studentIds)
                .in('competencia_id', competencies.map((item) => item.id))
                .order('created_at', { ascending: false }))
              const competencyById = new Map(competencies.map((item) => [item.id, item]))
              const studentById = new Map(studentRows.map((item) => [item.id, item]))
              rows = grades.filter((grade) =>
                studentById.get(grade.estudiante_id)?.seccion_id === competencyById.get(grade.competencia_id)?.seccion_id,
              ).map((grade) => ({
                ...grade,
                competencia_nombre: competencyById.get(grade.competencia_id)?.nombre || 'Competencia',
                seccion_id: competencyById.get(grade.competencia_id)?.seccion_id || null,
              }))
            }
          } else if (activeAcademicTab === 'especificacion' && sectionIds.length) {
            const specifications = await fetchAllRows(() => supabase.from('especificaciones_curriculares')
              .select('id, seccion_id, asignatura_id, area, periodo, contenidos, competencias_resultados, estrategias, evidencias, observaciones, registrado_en')
              .eq('area', 'academica')
              .in('seccion_id', sectionIds)
              .order('periodo')
              .order('registrado_en', { ascending: false }))
            const subjectById = new Map(centerSubjects.map((subject) => [subject.id, subject]))
            rows = specifications.map((record) => ({
              ...record,
              asignatura_nombre: subjectById.get(record.asignatura_id)?.nombre || 'Asignatura',
              seccion_nombre: sectionName(centerSections.find((section) => section.id === record.seccion_id)),
            }))
          } else if (['practica', 'experiencias'].includes(activeAcademicTab) && sectionIds.length) {
            const recordType = activeAcademicTab === 'practica' ? 'practica_docente' : 'experiencia'
            const practiceRows = await fetchAllRows(() => supabase.from('registros_experiencia_docente')
              .select('id, seccion_id, asignatura_id, area, tipo, fecha, periodo, titulo, descripcion, estrategias, evidencias, reflexion, registrado_en')
              .eq('area', 'academica')
              .eq('tipo', recordType)
              .in('seccion_id', sectionIds)
              .order('fecha', { ascending: false }))
            const subjectById = new Map(centerSubjects.map((subject) => [subject.id, subject]))
            rows = practiceRows.map((record) => ({
              ...record,
              asignatura_nombre: subjectById.get(record.asignatura_id)?.nombre || 'Sin asignatura',
              seccion_nombre: sectionName(centerSections.find((section) => section.id === record.seccion_id)),
            }))
          }
        }
        if (activePage === 'technical') {
          const subjectRows = centerSubjects.filter((subject) => subject.area === 'tecnica')
          let outcomes = []
          if (sectionIds.length && activeTechnicalTab !== 'asignaturas') {
            let result = catalogAvailable
              ? await supabase.from('resultados_aprendizaje')
                .select('id, seccion_id, codigo, nombre, peso, orden, asignatura_id, created_at')
                .in('seccion_id', sectionIds)
                .order('orden')
              : await supabase.from('resultados_aprendizaje')
                .select('id, seccion_id, codigo, nombre, peso, orden, created_at')
                .in('seccion_id', sectionIds)
                .order('orden')
            if (result.error && catalogAvailable && isMissingSchemaObject(result.error)) {
              catalogAvailable = false
              supplementalNotice = 'Aplica la migración de asignaturas para vincular resultados técnicos al catálogo.'
              result = await supabase.from('resultados_aprendizaje')
                .select('id, seccion_id, codigo, nombre, peso, orden, created_at')
                .in('seccion_id', sectionIds)
                .order('orden')
            }
            if (result.error) throw result.error
            outcomes = (result.data || []).map((outcome) => ({
              ...outcome,
              asignatura_nombre: centerSubjects.find((subject) => subject.id === outcome.asignatura_id)?.nombre || '',
            }))
          }
          if (!active) return
          setTechnicalOutcomes(outcomes)
          setTechnicalActivities([])
          if (activeTechnicalTab === 'especificacion' && sectionIds.length) {
            const specifications = await fetchAllRows(() => supabase.from('especificaciones_curriculares')
              .select('id, seccion_id, asignatura_id, area, periodo, contenidos, competencias_resultados, estrategias, evidencias, observaciones, registrado_en')
              .eq('area', 'tecnica')
              .in('seccion_id', sectionIds)
              .order('periodo')
              .order('registrado_en', { ascending: false }))
            const subjectById = new Map(centerSubjects.map((subject) => [subject.id, subject]))
            rows = specifications.map((record) => ({
              ...record,
              asignatura_nombre: subjectById.get(record.asignatura_id)?.nombre || 'Asignatura',
              seccion_nombre: sectionName(centerSections.find((section) => section.id === record.seccion_id)),
            }))
          } else if (['practica', 'experiencias'].includes(activeTechnicalTab) && sectionIds.length) {
            const recordType = activeTechnicalTab === 'practica' ? 'practica_docente' : 'experiencia'
            const practiceRows = await fetchAllRows(() => supabase.from('registros_experiencia_docente')
              .select('id, seccion_id, asignatura_id, area, tipo, fecha, periodo, titulo, descripcion, estrategias, evidencias, reflexion, registrado_en')
              .eq('area', 'tecnica')
              .eq('tipo', recordType)
              .in('seccion_id', sectionIds)
              .order('fecha', { ascending: false }))
            const subjectById = new Map(centerSubjects.map((subject) => [subject.id, subject]))
            rows = practiceRows.map((record) => ({
              ...record,
              asignatura_nombre: subjectById.get(record.asignatura_id)?.nombre || 'Sin asignatura',
              seccion_nombre: sectionName(centerSections.find((section) => section.id === record.seccion_id)),
            }))
          } else if (activeTechnicalTab === 'asignaturas') {
            rows = subjectRows
          } else if (activeTechnicalTab === 'resultados') {
            rows = outcomes
          } else if (outcomes.length) {
            const outcomeIds = outcomes.map((outcome) => outcome.id)
            const activityResult = await supabase.from('actividades_resultados_aprendizaje')
              .select('id, resultado_aprendizaje_id, codigo, nombre, puntos_maximos, orden, created_at')
              .in('resultado_aprendizaje_id', outcomeIds)
              .order('orden')
            if (activityResult.error) throw activityResult.error
            const activities = activityResult.data || []
            if (!active) return
            setTechnicalActivities(activities)
            const outcomeById = new Map(outcomes.map((item) => [item.id, item]))
            if (activeTechnicalTab === 'actividades') {
              rows = activities.map((activity) => ({
                ...activity,
                resultado_nombre: outcomeById.get(activity.resultado_aprendizaje_id)?.nombre || 'Resultado',
                seccion_id: outcomeById.get(activity.resultado_aprendizaje_id)?.seccion_id || null,
              }))
            } else if (activities.length) {
              const studentIds = studentRows.map((student) => student.id)
              if (studentIds.length) {
                const activityIds = activities.map((activity) => activity.id)
                const gradeRows = await fetchAllRows(() => supabase.from('calificaciones_actividades_resultados')
                  .select('id, estudiante_id, actividad_id, puntos, created_at')
                  .in('actividad_id', activityIds)
                  .in('estudiante_id', studentIds)
                  .order('created_at', { ascending: false }))
                const activityById = new Map(activities.map((item) => [item.id, item]))
                const studentById = new Map(studentRows.map((item) => [item.id, item]))
                rows = gradeRows.filter((grade) => {
                  const activity = activityById.get(grade.actividad_id)
                  const outcome = outcomeById.get(activity?.resultado_aprendizaje_id)
                  return studentById.get(grade.estudiante_id)?.seccion_id === outcome?.seccion_id
                }).map((grade) => {
                  const activity = activityById.get(grade.actividad_id)
                  return {
                    ...grade,
                    actividad_codigo: activity?.codigo || '',
                    actividad_nombre: activity?.nombre || 'Actividad',
                    resultado_nombre: outcomeById.get(activity?.resultado_aprendizaje_id)?.nombre || 'Resultado',
                    seccion_id: outcomeById.get(activity?.resultado_aprendizaje_id)?.seccion_id || null,
                    puntos_maximos: activity?.puntos_maximos ?? null,
                  }
                })
              }
            }
          }
        }
        if (activePage === 'subscription') {
          const [subscriptionResult, invoiceRows] = await Promise.all([
            supabase.from('suscripciones_centros')
              .select('centro_id, plan, estado, vigente_desde, vigente_hasta, cupo_matriculas, monto_mensual, moneda, contacto_facturacion, notas, actualizado_en')
              .eq('centro_id', centerId)
              .maybeSingle(),
            fetchAllRows(() => supabase.from('facturas_centros')
              .select('id, referencia, periodo, emitida_en, vence_en, monto, moneda, estado, pagada_en, referencia_pago, notas')
              .eq('centro_id', centerId)
              .order('emitida_en', { ascending: false })),
          ])
          if (subscriptionResult.error) throw subscriptionResult.error
          rows = invoiceRows
          if (!subscriptionResult.data) supplementalNotice = 'Este centro aún no tiene una suscripción registrada.'
          setSubscriptionInfo(subscriptionResult.data || null)
        }
        if (activePage === 'annual' && canManageCenter) {
          const missingReportData = []
          const readOptionalReportRows = async (label, queryFactory) => {
            try {
              const query = queryFactory()
              return query && typeof query.range === 'function' ? await fetchAllRows(() => query) : await query
            } catch (reportError) {
              if (!isMissingSchemaObject(reportError)) throw reportError
              missingReportData.push(label)
              return []
            }
          }
          let reportData = {
            attendance: [],
            subjects: [],
            academicCompetencies: [],
            academicGrades: [],
            technicalOutcomes: [],
            technicalActivities: [],
            technicalGrades: [],
            specifications: [],
            teachingRecords: [],
            specialEvaluations: [],
          }
          try {
            const annualRows = await fetchAllRows(() => supabase.from('cierres_anuales')
              .select('id, centro_id, seccion_id, estudiante_id, anio_escolar, resultado, observaciones, registrado_por, registrado_en')
              .eq('centro_id', centerId)
              .order('anio_escolar', { ascending: false })
              .order('seccion_id'))
            const studentById = new Map(studentRows.map((student) => [student.id, student]))
            const sectionById = new Map(centerSections.map((section) => [section.id, section]))
            rows = annualRows.map((record) => ({
              ...record,
              estudiante_nombre: studentName(studentById.get(record.estudiante_id)),
              seccion_nombre: sectionName(sectionById.get(record.seccion_id)),
            }))
          } catch (annualError) {
            if (!isMissingSchemaObject(annualError)) throw annualError
            missingReportData.push('resultados de cierre anual')
            supplementalNotice = 'El registro de resultados anuales requiere aplicar la migración SQL de mejoras operativas.'
          }
          if (!catalogAvailable) missingReportData.push('catálogo de asignaturas')
          if (sectionIds.length) {
            reportData.attendance = await readOptionalReportRows('asistencia anual', () => supabase.from('asistencia')
              .select('id, seccion_id, estudiante_id, fecha, estado, observacion')
              .in('seccion_id', sectionIds)
              .order('fecha'))

            const readCompetencies = async () => {
              let result = catalogAvailable
                ? await supabase.from('competencias_academicas')
                  .select('id, seccion_id, codigo, nombre, orden, asignatura_id')
                  .in('seccion_id', sectionIds)
                  .order('orden')
                : await supabase.from('competencias_academicas')
                  .select('id, seccion_id, codigo, nombre, orden')
                  .in('seccion_id', sectionIds)
                  .order('orden')
              if (result.error && catalogAvailable && isMissingSchemaObject(result.error)) {
                result = await supabase.from('competencias_academicas')
                  .select('id, seccion_id, codigo, nombre, orden')
                  .in('seccion_id', sectionIds)
                  .order('orden')
              }
              if (result.error) throw result.error
              return result.data || []
            }
            reportData.academicCompetencies = await readOptionalReportRows('competencias académicas', readCompetencies)

            const studentIds = studentRows.map((student) => student.id)
            const competencyIds = reportData.academicCompetencies.map((item) => item.id)
            if (studentIds.length && competencyIds.length) {
              reportData.academicGrades = await readOptionalReportRows('calificaciones académicas', () => supabase.from('calificaciones_competencias')
                .select('id, estudiante_id, competencia_id, periodo, nota, recuperacion_pedagogica')
                .in('estudiante_id', studentIds)
                .in('competencia_id', competencyIds)
                .order('periodo'))
            }

            const readOutcomes = async () => {
              let result = catalogAvailable
                ? await supabase.from('resultados_aprendizaje')
                  .select('id, seccion_id, codigo, nombre, peso, orden, asignatura_id')
                  .in('seccion_id', sectionIds)
                  .order('orden')
                : await supabase.from('resultados_aprendizaje')
                  .select('id, seccion_id, codigo, nombre, peso, orden')
                  .in('seccion_id', sectionIds)
                  .order('orden')
              if (result.error && catalogAvailable && isMissingSchemaObject(result.error)) {
                result = await supabase.from('resultados_aprendizaje')
                  .select('id, seccion_id, codigo, nombre, peso, orden')
                  .in('seccion_id', sectionIds)
                  .order('orden')
              }
              if (result.error) throw result.error
              return result.data || []
            }
            reportData.technicalOutcomes = await readOptionalReportRows('resultados de aprendizaje técnico', readOutcomes)

            const outcomeIds = reportData.technicalOutcomes.map((item) => item.id)
            if (outcomeIds.length) {
              reportData.technicalActivities = await readOptionalReportRows('actividades de módulos formativos', () => supabase.from('actividades_resultados_aprendizaje')
                .select('id, resultado_aprendizaje_id, codigo, nombre, puntos_maximos, orden')
                .in('resultado_aprendizaje_id', outcomeIds)
                .order('orden'))
              const activityIds = reportData.technicalActivities.map((item) => item.id)
              if (studentIds.length && activityIds.length) {
                reportData.technicalGrades = await readOptionalReportRows('calificaciones técnicas', () => supabase.from('calificaciones_actividades_resultados')
                  .select('id, estudiante_id, actividad_id, puntos')
                  .in('estudiante_id', studentIds)
                  .in('actividad_id', activityIds))
              }
            }

            reportData.specifications = await readOptionalReportRows('especificaciones curriculares por período', () => supabase.from('especificaciones_curriculares')
              .select('id, seccion_id, asignatura_id, area, periodo, contenidos, competencias_resultados, estrategias, evidencias, observaciones')
              .in('seccion_id', sectionIds)
              .order('area')
              .order('periodo'))
            reportData.teachingRecords = await readOptionalReportRows('práctica docente y registro de experiencias', () => supabase.from('registros_experiencia_docente')
              .select('id, seccion_id, asignatura_id, area, tipo, fecha, periodo, titulo, descripcion, estrategias, evidencias, reflexion')
              .in('seccion_id', sectionIds)
              .order('fecha'))
            reportData.specialEvaluations = await readOptionalReportRows('evaluaciones completivas y extraordinarias', () => supabase.from('evaluaciones_especiales')
              .select('id, seccion_id, estudiante_id, asignatura_id, area, tipo, anio_escolar, fecha, asistencia, calificacion, observaciones')
              .in('seccion_id', sectionIds)
              .order('fecha'))
          }
          if (missingReportData.length) {
            const missingMessage = `El informe está incompleto: faltan datos o migraciones para ${missingReportData.join(', ')}.`
            supplementalNotice = [supplementalNotice, missingMessage].filter(Boolean).join(' ')
          }
          if (!active) return
          setAnnualReportData({
            ...reportData,
            subjects: centerSubjects,
            missing: missingReportData,
            demographicsAvailable,
          })
        }
        if (activePage === 'notifications') {
          let notificationsAvailable = true
          try {
            rows = await fetchAllRows(() => supabase.from('notificaciones_centro')
              .select('id, tipo, titulo, mensaje, destino, leida_en, email_estado, creado_en')
              .eq('centro_id', centerId)
              .eq('destinatario_id', session.user.id)
              .order('creado_en', { ascending: false }))
          } catch (notificationError) {
            if (!isMissingSchemaObject(notificationError)) throw notificationError
            notificationsAvailable = false
            supplementalNotice = 'Las notificaciones requieren aplicar la migración SQL de mejoras operativas.'
          }
          if (notificationsAvailable) {
            if (canManageCenter) {
              const { data: sendResult, error: sendError } = await supabase.functions.invoke('send-notifications', {
                body: { centro_id: centerId },
              })
              if (sendError) {
                supplementalNotice = `No se pudieron enviar los correos pendientes: ${await functionMessageFor(sendError)}`
              } else if (sendResult?.sent || sendResult?.failed) {
                supplementalNotice = `Correos enviados: ${sendResult.sent || 0}. Fallidos: ${sendResult.failed || 0}.`
                rows = await fetchAllRows(() => supabase.from('notificaciones_centro')
                  .select('id, tipo, titulo, mensaje, destino, leida_en, email_estado, creado_en')
                  .eq('centro_id', centerId)
                  .eq('destinatario_id', session.user.id)
                  .order('creado_en', { ascending: false }))
              }
            }
          }
        }
        if (activePage === 'settings' && settingsTab === 'centro') rows = []
        if (activePage === 'settings' && settingsTab === 'billing') {
          rows = await fetchAllRows(() => supabase.from('facturas_centros')
            .select('id, referencia, periodo, emitida_en, vence_en, monto, moneda, estado, pagada_en, referencia_pago, notas')
            .eq('centro_id', centerId)
            .order('emitida_en', { ascending: false }))
        }
        if (activePage === 'settings' && settingsTab === 'audit') {
          rows = await fetchAllRows(() => supabase.from('auditoria_miembros_centros')
            .select('id, centro_id, target_user_id, actor_id, accion, ocurrido_en')
            .eq('centro_id', centerId)
            .order('ocurrido_en', { ascending: false }))
        }
        if (activePage === 'settings' && settingsTab === 'access') {
          rows = await fetchAllRows(() => supabase.from('auditoria_plataforma_saas')
            .select('id, centro_id, entidad, entidad_id, accion, detalles, ocurrido_en')
            .eq('centro_id', centerId)
            .order('ocurrido_en', { ascending: false }))
        }

        if (activePage === 'incidents') {
          let incidentRows
          try {
            incidentRows = await fetchAllRows(() => supabase.from('incidencias')
              .select('id, centro_id, seccion_id, estudiante_id, fecha, tipo_afectado, referencia_afectado, categoria, descripcion, acciones_tomadas, seguimiento, estado, creado_por, creado_en, actualizado_en')
              .eq('centro_id', centerId)
              .order('fecha', { ascending: false })
              .order('creado_en', { ascending: false }))
          } catch (incidentError) {
            if (!isMissingSchemaObject(incidentError)) throw incidentError
            supplementalNotice = 'El módulo de incidencias requiere aplicar la migración SQL incluida en el proyecto.'
          }
          if (incidentRows) {
            const incidentIds = incidentRows.map((incident) => incident.id)
            let studentNotices = []
            if (incidentIds.length) {
              const noticeResult = await supabase.from('avisos_estudiantes')
                .select('incidencia_id, estudiante_id, fecha, titulo, mensaje')
                .in('incidencia_id', incidentIds)
              if (noticeResult.error) {
                if (!isMissingSchemaObject(noticeResult.error)) throw noticeResult.error
                supplementalNotice = 'Los avisos al estudiante requieren aplicar la migración del portal estudiantil.'
              } else {
                studentNotices = noticeResult.data || []
              }
            }
            const noticeByIncident = new Map(studentNotices.map((notice) => [notice.incidencia_id, notice]))
            let evidenceRows = []
            if (incidentIds.length) {
              try {
                evidenceRows = await fetchAllRows(() => supabase.from('incidencias_evidencias')
                  .select('id, incidencia_id, bucket_id, object_path, mime_type, size_bytes, subido_por, creado_en')
                  .in('incidencia_id', incidentIds)
                  .order('creado_en'))
              } catch (evidenceError) {
                if (!isMissingSchemaObject(evidenceError)) throw evidenceError
                supplementalNotice = 'Los reportes están disponibles, pero el catálogo de evidencias requiere aplicar la migración SQL.'
              }
            }
            const evidenceByIncident = new Map()
            for (const evidence of evidenceRows) {
              const items = evidenceByIncident.get(evidence.incidencia_id) || []
              items.push(evidence)
              evidenceByIncident.set(evidence.incidencia_id, items)
            }
            rows = incidentRows.map((incident) => ({
              ...incident,
              seccion_nombre: sectionName(centerSections.find((section) => section.id === incident.seccion_id)),
              estudiante_nombre: incident.estudiante_id
                ? studentName(studentRows.find((student) => student.id === incident.estudiante_id))
                : '',
              aviso_estudiante: noticeByIncident.get(incident.id) || null,
              mensaje_estudiante: noticeByIncident.get(incident.id)?.mensaje || '',
              evidencias: evidenceByIncident.get(incident.id) || [],
            }))
          }
        }
        if (!active) return
        setPageRows(rows)
        setNotice(supplementalNotice)
      } catch (loadError) {
        if (active) {
          const needsRegistryMigration = (activePage === 'academic'
            && ['especificacion', 'practica', 'experiencias'].includes(activeAcademicTab))
            || (activePage === 'technical'
              && ['especificacion', 'practica', 'experiencias'].includes(activeTechnicalTab))
            || activePage === 'evaluations'
          setError(isMissingSchemaObject(loadError) && needsRegistryMigration
            ? 'Aplica la migración 20261210000000_registro_curricular_y_evaluaciones_especiales.sql en Supabase para habilitar este apartado.'
            : messageFor(loadError))
          setPageRows([])
        }
      } finally {
        if (active) {
          setBaseLoading(false)
          setPageLoading(false)
        }
      }
    }

    loadPage()
    return () => { active = false }
  }, [session, centerId, activePage, attendanceDate, sheetMonth, activeAcademicTab, activeTechnicalTab, settingsTab, reloadToken, canManageCenter])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem(themeStorageKey, theme)
  }, [theme])

  function toggleTheme() {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }

  useEffect(() => {
    let active = true
    const record = selectedRecord
    if (!record || record.__type !== 'student' || 'fecha_nacimiento' in record || record.demographicsAvailable === false || !supabase) {
      return () => { active = false }
    }

    async function loadStudentDetails() {
      try {
        const { data, error: detailError } = await supabase.from('estudiantes')
          .select('contacto_tutor, correo_institucional, fecha_nacimiento, lugar_nacimiento, nacionalidad, domicilio, telefono_contacto, contacto_emergencia, parentesco_emergencia, notas')
          .eq('id', record.id)
          .maybeSingle()
        if (!active) return
        if (detailError && isMissingSchemaObject(detailError)) {
          const demographicResult = await supabase.from('estudiantes')
            .select('contacto_tutor, fecha_nacimiento, lugar_nacimiento, nacionalidad, domicilio, telefono_contacto, contacto_emergencia, parentesco_emergencia, notas')
            .eq('id', record.id)
            .maybeSingle()
          if (!demographicResult.error) {
            if (!demographicResult.data) throw new Error('No se encontró el estudiante o no tienes permiso para consultar su ficha.')
            setSelectedRecord((current) => current?.id === record.id
              ? { ...current, ...demographicResult.data }
              : current)
            setNotice('El acceso al portal estudiantil requiere aplicar su migración de base de datos.')
            return
          }
          if (!isMissingSchemaObject(demographicResult.error)) throw demographicResult.error
          const legacyResult = await supabase.from('estudiantes')
            .select('contacto_tutor, notas')
            .eq('id', record.id)
            .maybeSingle()
          if (legacyResult.error) throw legacyResult.error
          if (!legacyResult.data) throw new Error('No se encontró el estudiante o no tienes permiso para consultar su ficha.')
          setSelectedRecord((current) => current?.id === record.id
            ? { ...current, ...legacyResult.data, demographicsAvailable: false }
            : current)
          setNotice('Los datos personales ampliados requieren aplicar la migración del registro curricular.')
          return
        }
        if (detailError) throw detailError
        if (!data) throw new Error('No se encontró el estudiante o no tienes permiso para consultar su ficha.')
        setSelectedRecord((current) => current?.id === record.id ? { ...current, ...data } : current)
      } catch (detailError) {
        if (active) setError(`No se pudieron cargar los datos privados del estudiante: ${messageFor(detailError)}`)
      }
    }

    loadStudentDetails()
    return () => { active = false }
  }, [selectedRecord])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem(themeStorageKey, theme)
  }, [theme])

  function toggleTheme() {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }

  useEffect(() => {
    let active = true
    const evidences = selectedRecord?.__type === 'incident' ? selectedRecord.evidencias || [] : []
    if (!evidences.length || !supabase) return () => { active = false }
    const key = `${selectedRecord.id}:${evidences.map((evidence) => evidence.id).join(',')}`

    async function loadEvidenceUrls() {
      try {
        const signed = await Promise.all(evidences.map(async (evidence) => {
          const { data, error: signedUrlError } = await supabase.storage
            .from(evidence.bucket_id)
            .createSignedUrl(evidence.object_path, 300)
          if (signedUrlError) throw signedUrlError
          return { ...evidence, url: data.signedUrl }
        }))
        if (active) setIncidentEvidence({ key, urls: signed, error: '' })
      } catch (loadError) {
        if (active) setIncidentEvidence({ key, urls: [], error: `No se pudo abrir la evidencia: ${messageFor(loadError)}` })
      }
    }

    loadEvidenceUrls()
    return () => { active = false }
  }, [selectedRecord])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem(themeStorageKey, theme)
  }, [theme])

  function toggleTheme() {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }

  useEffect(() => {
    let active = true
    if (!session?.user?.id || !centerId || !sections.length) {
      setMetrics({ grades: null, attendance: null, late: null })
      return () => { active = false }
    }
    async function loadMetrics() {
      const sectionIds = sections.map((section) => section.id)
      const studentIds = students.map((student) => student.id)
      const [attendanceResult, gradeResult] = await Promise.all([
        supabase.from('asistencia').select('estado', { count: 'exact' }).in('seccion_id', sectionIds),
        studentIds.length
          ? supabase.from('calificaciones_periodo').select('id', { count: 'exact', head: true }).in('estudiante_id', studentIds)
          : Promise.resolve({ count: 0, error: null }),
      ])
      if (!active) return
      setMetrics({
        grades: gradeResult.error ? null : gradeResult.count ?? 0,
        attendance: attendanceResult.error ? null : attendanceResult.count ?? 0,
        late: attendanceResult.error
          ? null
          : (attendanceResult.data || []).filter((entry) => ['tardanza', 'tarde', 'retraso'].includes(entry.estado?.toLowerCase())).length,
      })
      if (attendanceResult.error || gradeResult.error) {
        setNotice([attendanceResult.error, gradeResult.error].filter(Boolean).map(messageFor).join(' · '))
      }
    }
    loadMetrics()
    return () => { active = false }
  }, [session, centerId, sections, students, reloadToken])

  async function handleSignIn(event) {
    event.preventDefault()
    setAuthLoading(true)
    setAuthError('')
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
      if (signInError) throw signInError
    } catch (signInError) {
      setAuthError(messageFor(signInError))
      setAuthLoading(false)
    }
  }

  async function handlePasswordRecoveryRequest() {
    setAuthError('')
    setPasswordRecoverySent(false)
    const recoveryEmail = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recoveryEmail)) {
      setAuthError('Ingresa un correo electrónico válido.')
      return
    }
    setAuthLoading(true)
    try {
      const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(recoveryEmail, {
        redirectTo: new URL('/', window.location.origin).toString(),
      })
      if (recoveryError) throw recoveryError
      setPasswordRecoverySent(true)
    } catch (recoveryError) {
      setAuthError(messageFor(recoveryError))
    } finally {
      setAuthLoading(false)
    }
  }

  async function handlePasswordUpdate(event) {
    event.preventDefault()
    setAuthError('')
    if (newPassword.length < 8) {
      setAuthError('La nueva contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (newPassword !== passwordConfirmation) {
      setAuthError('Las contraseñas no coinciden.')
      return
    }
    setAuthLoading(true)
    try {
      const needsStudentPasswordSetup = session?.user?.user_metadata?.student_password_setup_required === true
      const update = { password: newPassword }
      if (needsStudentPasswordSetup) {
        update.data = {
          ...session.user.user_metadata,
          student_password_setup_required: false,
        }
      }
      const { error: updateError } = await supabase.auth.updateUser(update)
      if (updateError) throw updateError
      window.localStorage.removeItem(passwordRecoveryStorageKey)
      setPasswordRecoveryUserId('')
      setPasswordRecoverySent(false)
      setNewPassword('')
      setPasswordConfirmation('')
    } catch (updateError) {
      setAuthError(messageFor(updateError))
    } finally {
      setAuthLoading(false)
    }
  }

  async function handleSignOut() {
    const { error: signOutError } = await supabase.auth.signOut()
    if (signOutError) setError(messageFor(signOutError))
  }

  function navigate(id) {
    if (!canViewPage(id)) {
      setError('No tienes privilegios para consultar este módulo en el centro activo.')
      return
    }
    setActivePage(id)
    setSidebarOpen(false)
    setError('')
    setNotice('')
    setSelectedRecord(null)
    setSelectedLatenessRecord(null)
  }

  function navigateToTeamSearch() {
    pendingTeamSearch.current = search.trim()
    navigate('team')
  }

  function switchCenter(nextCenterId) {
    setCenterId(nextCenterId)
    setSections([])
    setStudents([])
    setMembers([])
    setAcademicCompetencies([])
    setTechnicalOutcomes([])
    setTechnicalActivities([])
    setSubjectCatalog([])
    setCustomRoles([])
    setPageRows([])
    setSubscriptionInfo(null)
    setMetrics({ grades: null, attendance: null, late: null })
    setSelectedRecord(null)
    setSelectedLatenessRecord(null)
    setDialog(null)
  }

  async function saveLatenessFollowUp({ motivo, acuerdos, attended }) {
    const record = selectedLatenessRecord
    if (!record || !supabase) return
    setSaving(true)
    setError('')
    setNotice('')
    const payload = {
      motivo: motivo.trim(),
      acuerdos: acuerdos.trim(),
      estado: attended ? 'atendido' : record.seguimiento?.estado || 'pendiente',
    }

    try {
      const query = record.seguimiento?.id
        ? supabase.from('seguimientos_tardanzas').update(payload).eq('id', record.seguimiento.id)
        : supabase.from('seguimientos_tardanzas').insert({
          ...payload,
          asistencia_id: record.id,
          centro_id: centerId,
          seccion_id: record.seccion_id,
          estudiante_id: record.estudiante_id,
        })
      const { data: followUp, error: saveError } = await query
        .select('id, asistencia_id, centro_id, seccion_id, estudiante_id, motivo, acuerdos, estado, registrado_por, atendido_por, atendido_en, creado_en, actualizado_en')
        .single()
      if (saveError) throw saveError

      const update = (row) => row.id === record.id ? { ...row, seguimiento: followUp } : row
      setPageRows((current) => current.map(update))
      setSelectedLatenessRecord((current) => current?.id === record.id ? { ...current, seguimiento: followUp } : current)
      setNotice(attended ? 'El seguimiento quedó marcado como atendido.' : 'El seguimiento se guardó correctamente.')
    } catch (saveError) {
      setError(messageFor(saveError))
    } finally {
      setSaving(false)
    }
  }

  async function saveRecord(event) {
    event.preventDefault()
    if (!dialog || !supabase) return
    if (dialog.kind === 'incident') {
      await saveIncident(event)
      return
    }
    setSaving(true)
    setError('')
    setNotice('')
    const formData = new FormData(event.currentTarget)
    const data = Object.fromEntries(formData.entries())
    const studentMessage = dialog.kind === 'attendance'
      ? String(formData.get('mensaje_estudiante') || '').trim()
      : ''
    if (dialog.kind === 'attendance') delete data.mensaje_estudiante

    if (dialog.kind === 'role') {
      const permissions = [...new Set(formData.getAll('permisos').map((value) => String(value)))]
        .map((value) => {
          const [modulo, accion] = value.split(':')
          return { modulo, accion }
        })
      try {
        const { error: saveError } = await supabase.rpc('guardar_rol_personalizado', {
          p_centro_id: centerId,
          p_rol_id: dialog.record?.id || null,
          p_nombre: String(data.nombre || '').trim(),
          p_descripcion: String(data.descripcion || '').trim() || null,
          p_permisos: permissions,
        })
        if (saveError) throw saveError
        setDialog(null)
        setNotice(dialog.record ? 'Puesto y privilegios actualizados.' : 'Puesto y privilegios creados.')
        setReloadToken((token) => token + 1)
      } catch (saveError) {
        setError(messageFor(saveError))
      } finally {
        setSaving(false)
      }
      return
    }

    if (dialog.kind === 'roleAssignment') {
      try {
        const { error: saveError } = await supabase.rpc('asignar_rol_personalizado', {
          p_centro_id: centerId,
          p_rol_id: String(data.rol_id || ''),
          p_user_id: String(data.user_id || ''),
          p_seccion_id: String(data.seccion_id || '') || null,
        })
        if (saveError) throw saveError
        setDialog(null)
        setNotice('El puesto fue asignado al personal.')
        setReloadToken((token) => token + 1)
      } catch (saveError) {
        setError(messageFor(saveError))
      } finally {
        setSaving(false)
      }
      return
    }

    if (dialog.kind === 'inviteMember') {
      setSaving(true)
      setError('')
      try {
        const { data: invitation, error: inviteError } = await supabase.functions.invoke('invite-member', {
          body: { centro_id: centerId, email: String(data.email || '').trim(), rol: String(data.rol || '') },
        })
        if (inviteError) throw inviteError
        setDialog(null)
        setNotice(invitation?.already_member
          ? 'La cuenta existente se agregó al centro.'
          : invitation?.was_existing
            ? 'La cuenta existente se agregó al centro.'
            : 'La invitación se envió y la cuenta quedó asociada al centro.')
        setReloadToken((token) => token + 1)
      } catch (inviteError) {
        setError(await functionMessageFor(inviteError))
      } finally {
        setSaving(false)
      }
      return
    }

    const tableByDialog = {
      student: 'estudiantes',
      section: 'secciones',
      attendance: 'asistencia',
      annualResult: 'cierres_anuales',
      curriculumSpecification: 'especificaciones_curriculares',
      teachingRecord: 'registros_experiencia_docente',
      specialEvaluation: 'evaluaciones_especiales',
      invoice: 'facturas_centros',
      grade: 'calificaciones_periodo',
      result: 'resultados_aprendizaje',
      competency: 'competencias_academicas',
      academicGrade: 'calificaciones_competencias',
      activity: 'actividades_resultados_aprendizaje',
      activityGrade: 'calificaciones_actividades_resultados',
      subject: 'asignaturas_centro',
      coordinator: 'coordinaciones_area',
      center: 'centros_educativos',
      subscription: 'suscripciones_centros',
    }
    const table = tableByDialog[dialog.kind]

    if (!table) {
      setError('No se reconoce el tipo de registro solicitado.')
      setSaving(false)
      return
    }
    if (dialog.kind === 'section') {
      data.centro = activeCenter?.nombre || ''
      data.centro_id = centerId
    }
    if (dialog.kind === 'student') {
      if (!data.matricula) delete data.matricula
      if (!data.fecha_nacimiento) data.fecha_nacimiento = null
      if (studentEmailAvailable) {
        data.correo_institucional = String(data.correo_institucional || '').trim().toLowerCase() || null
      } else {
        delete data.correo_institucional
      }
    }
    if (dialog.kind === 'invoice') {
      data.centro_id = centerId
      data.monto = Number(data.monto)
      if (data.estado === 'pagada' && !data.pagada_en) data.pagada_en = today()
      if (data.estado !== 'pagada') data.pagada_en = null
    }
    if (dialog.kind === 'subscription') {
      data.centro_id = centerId
      if (data.cupo_matriculas) data.cupo_matriculas = Number(data.cupo_matriculas)
      if (data.monto_mensual) data.monto_mensual = Number(data.monto_mensual)
    }
    if (dialog.kind === 'annualResult') {
      const studentId = data.estudiante_id || dialog.record?.estudiante_id
      const student = students.find((item) => item.id === studentId)
      if (!student && !dialog.record) {
        setError('Selecciona un estudiante activo del centro.')
        setSaving(false)
        return
      }
      data.centro_id = centerId
      data.estudiante_id = studentId
      data.seccion_id = dialog.record?.seccion_id || student?.seccion_id
      if (!dialog.record) data.registrado_por = session.user.id
      else delete data.registrado_por
    }
    if (dialog.kind === 'curriculumSpecification' || dialog.kind === 'teachingRecord') {
      data.area = dialog.area || dialog.record?.area
      if (dialog.kind === 'teachingRecord') data.tipo = dialog.tipo || dialog.record?.tipo
      const subject = data.asignatura_id
        ? subjectCatalog.find((item) => item.id === data.asignatura_id)
        : null
      if (subject && (subject.area !== data.area || subject.seccion_id !== data.seccion_id)) {
        setError('La asignatura debe pertenecer a la misma sección y área del registro.')
        setSaving(false)
        return
      }
      if (dialog.kind === 'curriculumSpecification' && !subject) {
        setError('Selecciona una asignatura del área y sección correspondientes.')
        setSaving(false)
        return
      }
    }
    if (dialog.kind === 'specialEvaluation') {
      data.area = data.area || dialog.record?.area
      const student = students.find((item) => item.id === data.estudiante_id)
      const subject = data.asignatura_id
        ? subjectCatalog.find((item) => item.id === data.asignatura_id)
        : null
      if (!student || student.seccion_id !== data.seccion_id) {
        setError('El estudiante debe pertenecer a la sección seleccionada.')
        setSaving(false)
        return
      }
      if (!subject || subject.area !== data.area || subject.seccion_id !== data.seccion_id) {
        setError('La asignatura debe pertenecer a la misma sección y área de la evaluación.')
        setSaving(false)
        return
      }
      if (data.calificacion !== undefined && data.calificacion !== '') data.calificacion = Number(data.calificacion)
    }
    if (dialog.kind === 'role') data.centro_id = centerId
    if (dialog.kind === 'coordinator') {
      data.centro_id = centerId
      data.asignado_por = session.user.id
    }
    if (dialog.kind === 'subject') {
      data.area = dialog.area || dialog.record?.area
      if (data.orden) data.orden = Number(data.orden)
    }
    if (dialog.kind === 'result' || dialog.kind === 'competency') {
      data.seccion_id = data.seccion_id || sections[0]?.id
      if (data.orden) data.orden = Number(data.orden)
      if (data.peso) data.peso = Number(data.peso)
      if (data.asignatura_id) {
        const subject = subjectCatalog.find((item) => item.id === data.asignatura_id)
        const expectedArea = dialog.kind === 'competency' ? 'academica' : 'tecnica'
        if (!subject || subject.area !== expectedArea || subject.seccion_id !== data.seccion_id) {
          setError('La asignatura debe pertenecer a la misma sección y área del registro.')
          setSaving(false)
          return
        }
      }
    }
    if (dialog.kind === 'activity') {
      if (data.orden) data.orden = Number(data.orden)
      if (data.puntos_maximos) data.puntos_maximos = Number(data.puntos_maximos)
    }
    if (dialog.kind === 'academicGrade') {
      if (data.nota) data.nota = Number(data.nota)
      if (data.recuperacion_pedagogica) data.recuperacion_pedagogica = Number(data.recuperacion_pedagogica)
    }
    if (dialog.kind === 'activityGrade' && data.puntos) data.puntos = Number(data.puntos)
    if (dialog.kind === 'student' && data.numero_lista) data.numero_lista = Number(data.numero_lista)
    if (dialog.kind === 'attendance') {
      data.fecha = data.fecha || today()
      data.id = dialog.record?.id || crypto.randomUUID()
      if (studentMessage && !(data.estudiante_id || dialog.record?.estudiante_id)) {
        setError('Selecciona el estudiante antes de publicar un aviso de seguimiento.')
        setSaving(false)
        return
      }
    }
    if (dialog.kind === 'academicGrade') {
      const student = students.find((item) => item.id === data.estudiante_id)
      const competency = academicCompetencies.find((item) => item.id === data.competencia_id)
      if (!student || !competency || student.seccion_id !== competency.seccion_id) {
        setError('La competencia académica y el estudiante deben pertenecer a la misma sección.')
        setSaving(false)
        return
      }
    }
    if (dialog.kind === 'activityGrade') {
      const student = students.find((item) => item.id === data.estudiante_id)
      const activity = technicalActivities.find((item) => item.id === data.actividad_id)
      const outcome = technicalOutcomes.find((item) => item.id === activity?.resultado_aprendizaje_id)
      if (!student || !outcome || student.seccion_id !== outcome.seccion_id) {
        setError('La actividad técnica y el estudiante deben pertenecer a la misma sección.')
        setSaving(false)
        return
      }
    }
    for (const [key, value] of Object.entries(data)) {
      if (value === '') delete data[key]
    }

    try {
      if (dialog.kind === 'center') {
        const { data: updatedCenter, error: saveError } = await supabase.from('centros_educativos')
          .update(data)
          .eq('id', dialog.record.id)
          .select('id, nombre, distrito, codigo_institucional, periodo_escolar, telefono_oficial, direccion_fisica')
          .maybeSingle()
        if (saveError) throw saveError
        if (!updatedCenter) throw new Error('No se guardaron los cambios: faltan permisos para este centro o el registro ya no existe.')
        setCenters((current) => current.map((center) => center.id === updatedCenter.id ? { ...center, ...updatedCenter } : center))
      } else if (dialog.kind === 'subscription') {
        const query = dialog.record
          ? supabase.from('suscripciones_centros').update(data).eq('centro_id', centerId)
          : supabase.from('suscripciones_centros').insert(data)
        const { error: saveError } = await query
        if (saveError) throw saveError
      } else {
        const query = dialog.record
          ? supabase.from(table).update(data).eq('id', dialog.record.id)
          : supabase.from(table).insert(data)
        const { error: saveError } = await query
        if (saveError) throw saveError
      }
      if (dialog.kind === 'attendance') {
        const attendanceStudentId = data.estudiante_id || dialog.record?.estudiante_id
        const noticeQuery = supabase.from('avisos_estudiantes')
        if (studentMessage) {
          const { error: noticeError } = await noticeQuery.upsert({
            incidencia_id: null,
            asistencia_id: data.id,
            estudiante_id: attendanceStudentId,
            fecha: data.fecha,
            titulo: 'Seguimiento de asistencia',
            mensaje: studentMessage,
            registrado_por: session.user.id,
          }, { onConflict: 'asistencia_id' })
          if (noticeError) {
            setDialog(null)
            setReloadToken((token) => token + 1)
            setError(`La asistencia se guardó, pero no se pudo publicar el aviso para el estudiante: ${messageFor(noticeError)}`)
            return
          }
        } else if (dialog.record?.aviso_estudiante) {
          const { error: removeNoticeError } = await noticeQuery.delete().eq('asistencia_id', data.id)
          if (removeNoticeError) {
            setDialog(null)
            setReloadToken((token) => token + 1)
            setError(`La asistencia se guardó, pero no se pudo retirar el aviso anterior: ${messageFor(removeNoticeError)}`)
            return
          }
        }
      }
      setDialog(null)
      setNotice(dialog.record ? 'Cambios guardados.' : 'Registro creado.')
      setReloadToken((token) => token + 1)
    } catch (saveError) {
      setError(messageFor(saveError))
    } finally {
      setSaving(false)
    }
  }

  async function saveIncident(event) {
    const formData = new FormData(event.currentTarget)
    const data = Object.fromEntries([...formData.entries()].filter(([key]) => !['evidencias', 'mensaje_estudiante'].includes(key)))
    const studentMessage = String(formData.get('mensaje_estudiante') || '').trim()
    const files = formData.getAll('evidencias').filter((file) => file instanceof File && file.size > 0)
    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
    const maxFileSize = 5 * 1024 * 1024
    for (const file of files) {
      if (!allowedTypes.has(file.type)) {
        setError('Solo se permiten fotos JPEG, PNG o WebP.')
        return
      }
      if (file.size > maxFileSize) {
        setError('Cada foto debe pesar como máximo 5 MB.')
        return
      }
    }

    const student = data.estudiante_id
      ? students.find((item) => item.id === data.estudiante_id)
      : null
    if (data.estudiante_id && (!student || (data.seccion_id && student.seccion_id !== data.seccion_id))) {
      setError('El estudiante debe pertenecer a la sección seleccionada.')
      return
    }
    if (data.estudiante_id && data.tipo_afectado !== 'estudiante') {
      setError('Selecciona "Estudiante" como afectado cuando vincules un estudiante.')
      return
    }

    setSaving(true)
    setError('')
    setNotice('')
    const record = {
      centro_id: centerId,
      seccion_id: data.seccion_id || student?.seccion_id || null,
      estudiante_id: data.estudiante_id || null,
      fecha: data.fecha,
      tipo_afectado: data.tipo_afectado,
      referencia_afectado: data.referencia_afectado?.trim() || null,
      categoria: data.categoria,
      descripcion: data.descripcion?.trim() || '',
      acciones_tomadas: data.acciones_tomadas?.trim() || null,
      seguimiento: data.seguimiento?.trim() || null,
      estado: data.estado,
    }
    if (studentMessage && (!record.estudiante_id || record.tipo_afectado !== 'estudiante')) {
      setError('Para publicar un aviso, selecciona al estudiante afectado en la incidencia.')
      return
    }
    const uploadedPaths = []
    let savedIncidentId = ''

    try {
      if (dialog.record) {
        const { data: updated, error: updateError } = await supabase.from('incidencias')
          .update(record)
          .eq('id', dialog.record.id)
          .select('id')
          .maybeSingle()
        if (updateError) throw updateError
        if (!updated) throw new Error('No se pudo actualizar: el registro ya no está disponible o faltan permisos.')
        savedIncidentId = dialog.record.id
      } else {
        const incidentId = crypto.randomUUID()
        const { error: insertError } = await supabase.from('incidencias')
          .insert({ ...record, id: incidentId, creado_por: session.user.id })
        if (insertError) throw insertError
        savedIncidentId = incidentId
      }

      const evidenceRows = []
      for (const file of files) {
        const extension = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : 'webp'
        const objectPath = `${centerId}/${savedIncidentId}/${session.user.id}/${crypto.randomUUID()}.${extension}`
        const { error: uploadError } = await supabase.storage
          .from('incidencias-evidencias')
          .upload(objectPath, file, { contentType: file.type, upsert: false })
        if (uploadError) throw uploadError
        uploadedPaths.push(objectPath)
        evidenceRows.push({
          incidencia_id: savedIncidentId,
          bucket_id: 'incidencias-evidencias',
          object_path: objectPath,
          mime_type: file.type,
          size_bytes: file.size,
          subido_por: session.user.id,
        })
      }

      if (evidenceRows.length) {
        const { error: evidenceError } = await supabase.from('incidencias_evidencias').insert(evidenceRows)
        if (evidenceError) throw evidenceError
      }

      const noticeQuery = supabase.from('avisos_estudiantes')
      if (studentMessage) {
        const { error: noticeError } = await noticeQuery.upsert({
          incidencia_id: savedIncidentId,
          estudiante_id: record.estudiante_id,
          fecha: record.fecha,
          titulo: 'Seguimiento del centro',
          mensaje: studentMessage,
          registrado_por: session.user.id,
        }, { onConflict: 'incidencia_id' })
        if (noticeError) {
          setDialog(null)
          setSelectedRecord(null)
          setReloadToken((token) => token + 1)
          setError(`La incidencia se guardó, pero no se pudo publicar el aviso para el estudiante: ${messageFor(noticeError)}`)
          return
        }
      } else if (dialog.record?.aviso_estudiante) {
        const { error: removeNoticeError } = await noticeQuery.delete().eq('incidencia_id', savedIncidentId)
        if (removeNoticeError) {
          setDialog(null)
          setSelectedRecord(null)
          setReloadToken((token) => token + 1)
          setError(`La incidencia se guardó, pero no se pudo retirar el aviso anterior: ${messageFor(removeNoticeError)}`)
          return
        }
      }

      setDialog(null)
      setSelectedRecord(null)
      setNotice(dialog.record ? 'La incidencia se actualizó.' : 'La incidencia se registró.')
      setReloadToken((token) => token + 1)
    } catch (saveError) {
      if (savedIncidentId) {
        let cleanupMessage = ''
        if (uploadedPaths.length) {
          const { error: cleanupError } = await supabase.storage
            .from('incidencias-evidencias')
            .remove(uploadedPaths)
          if (cleanupError) cleanupMessage = ` No se pudieron limpiar las cargas fallidas: ${messageFor(cleanupError)}`
        }
        setDialog(null)
        setSelectedRecord(null)
        setReloadToken((token) => token + 1)
        setError(`La incidencia se guardó, pero falló la carga de evidencias: ${messageFor(saveError)}${cleanupMessage}`)
      } else {
        setError(messageFor(saveError))
      }
    } finally {
      setSaving(false)
    }
  }

  async function inviteStudent(record) {
    if (!canManageCenter || !record?.id) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const { data: invitation, error: inviteError } = await supabase.functions.invoke('invite-student', {
        body: { centro_id: centerId, estudiante_id: record.id },
      })
      if (inviteError) throw inviteError
      setSelectedRecord((current) => current?.id === record.id
        ? { ...current, portal_vinculado: true }
        : current)
      setNotice(invitation?.already_linked
        ? 'Este expediente ya tiene una cuenta estudiantil vinculada.'
        : invitation?.invited
          ? 'Se envió la invitación al correo institucional y el expediente quedó vinculado.'
          : 'La cuenta institucional existente quedó vinculada al expediente.')
      setReloadToken((token) => token + 1)
    } catch (inviteError) {
      setError(await functionMessageFor(inviteError))
    } finally {
      setSaving(false)
    }
  }

  async function changeMemberRole(record, role, assign) {
    if (!canManageMemberRoles || !record?.user_id || !centerId) return
    const roles = record.roles || []
    const isLastRole = !assign && roles.length === 1
    const action = assign ? 'Agregar' : 'Retirar'
    const confirmation = isLastRole
      ? `¿Retirar el único rol "${role}" de ${record.nombre_completo}? Esto también quitará su acceso al centro.`
      : `¿${action} el rol "${role}" ${assign ? 'a' : 'de'} ${record.nombre_completo}?`
    if (!window.confirm(confirmation)) return

    setSaving(true)
    setError('')
    setNotice('')
    try {
      const { error: roleError } = await supabase.rpc('gestionar_rol_miembro_centro', {
        p_centro_id: centerId,
        p_user_id: record.user_id,
        p_rol: role,
        p_asignar: assign,
      })
      if (roleError) throw roleError

      const nextRoles = assign
        ? [...new Set([...roles, role])].sort()
        : roles.filter((currentRole) => currentRole !== role)
      setMembers((current) => nextRoles.length
        ? current.map((member) => member.user_id === record.user_id
          ? { ...member, roles: nextRoles, rol: nextRoles.join(' · ') }
          : member)
        : current.filter((member) => member.user_id !== record.user_id))
      if (nextRoles.length) {
        setSelectedRecord((current) => current?.user_id === record.user_id
          ? { ...current, roles: nextRoles, rol: nextRoles.join(' · ') }
          : current)
      } else {
        setSelectedRecord(null)
      }
      setNotice(`Se ${assign ? 'agregó' : 'retiró'} el rol "${role}" ${assign ? 'a' : 'de'} ${record.nombre_completo}.`)
      setReloadToken((token) => token + 1)
    } catch (roleError) {
      setError(messageFor(roleError))
    } finally {
      setSaving(false)
    }
  }

  async function resolveRequest(record, state) {
    const reason = window.prompt(`Motivo para marcar la solicitud como ${statusLabels[state] || state}:`)
    if (reason === null) return
    setSaving(true)
    setError('')
    const { error: updateError } = await supabase.from('solicitudes_cambio_calificacion')
      .update({
        estado: state,
        resuelto_por: session.user.id,
        resuelto_en: new Date().toISOString(),
        motivo_resolucion: reason,
      })
      .eq('id', record.id)
    setSaving(false)
    if (updateError) {
      setError(messageFor(updateError))
      return
    }

    setSelectedRecord(null)
    setNotice('La solicitud se actualizó.')
    setReloadToken((token) => token + 1)
  }

  async function removeCoordinator(record) {
    if (!window.confirm(`¿Retirar la coordinación ${record.area} de ${record.nombre_completo}?`)) return
    setSaving(true)
    setError('')
    try {
      const { error: deleteError } = await supabase.from('coordinaciones_area').delete().eq('id', record.id)
      if (deleteError) throw deleteError
      setSelectedRecord(null)
      setNotice('La coordinación se retiró del centro.')
      setReloadToken((token) => token + 1)
    } catch (deleteError) {
      setError(messageFor(deleteError))
    } finally {
      setSaving(false)
    }
  }

  async function removeStudent(record) {
    if (!canManageCenter || !record?.id) return
    const confirmation = window.confirm(
      `¿Eliminar la inscripción de ${studentName(record)}? Solo se eliminará si no tiene historial relacionado; de lo contrario, la operación se bloqueará.`,
    )
    if (!confirmation) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const { data: result, error: deleteError } = await supabase.rpc('eliminar_inscripcion_erronea', {
        p_estudiante_id: record.id,
      })
      if (deleteError) throw deleteError
      if (result?.deleted !== true) {
        const related = Array.isArray(result?.related)
          ? result.related.filter((item) => typeof item === 'string')
          : []
        setError(related.length
          ? `No se puede eliminar la inscripción porque tiene registros relacionados: ${related.join(', ')}.`
          : result?.reason === 'not_found'
            ? 'La inscripción ya no existe o no está disponible.'
            : 'La base de datos no confirmó la eliminación de la inscripción.')
        return
      }

      setSelectedRecord(null)
      setNotice('La inscripción errónea se eliminó; no tenía historial relacionado.')
      setReloadToken((token) => token + 1)
    } catch (deleteError) {
      setError(messageFor(deleteError))
    } finally {
      setSaving(false)
    }
  }

  async function removeRoleAssignment(record) {
    if (!window.confirm(`¿Retirar el puesto "${record.rol_nombre}" de ${record.nombre_completo}?`)) return
    setSaving(true)
    setError('')
    try {
      const { error: deleteError } = await supabase.rpc('retirar_asignacion_rol_personalizado', {
        p_centro_id: centerId,
        p_rol_id: record.rol_id,
        p_user_id: record.user_id,
        p_seccion_id: record.seccion_id,
      })
      if (deleteError) throw deleteError
      setSelectedRecord(null)
      setNotice('El puesto fue retirado del personal.')
      setReloadToken((token) => token + 1)
    } catch (deleteError) {
      setError(messageFor(deleteError))
    } finally {
      setSaving(false)
    }
  }

  async function removeSubject(record) {
    if (!window.confirm(`¿Eliminar la asignatura "${record.nombre}"? Las competencias y resultados existentes se conservarán.`)) return
    setSaving(true)
    setError('')
    try {
      const { error: deleteError } = await supabase.from('asignaturas_centro').delete().eq('id', record.id)
      if (deleteError) throw deleteError
      setSelectedRecord(null)
      setNotice('La asignatura se eliminó; los registros curriculares asociados se conservaron.')
      setReloadToken((token) => token + 1)
    } catch (deleteError) {
      setError(messageFor(deleteError))
    } finally {
      setSaving(false)
    }
  }

  async function removeSpecialEvaluation(record) {
    if (!record?.id || !canDeleteRecord(record)) return
    const evaluationType = record.tipo === 'completiva' ? 'completiva' : 'extraordinaria'
    if (!window.confirm(`¿Eliminar la evaluación ${evaluationType} de ${record.estudiante_nombre} del ${formatDate(record.fecha)}? Esta acción no se puede deshacer.`)) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const { data: deleted, error: deleteError } = await supabase.from('evaluaciones_especiales')
        .delete()
        .eq('id', record.id)
        .select('id')
        .maybeSingle()
      if (deleteError) throw deleteError
      if (!deleted) {
        setError('No se pudo eliminar: la evaluación ya no existe o no tienes permiso para eliminarla.')
        return
      }
      setSelectedRecord(null)
      setNotice('La evaluación especial se eliminó.')
      setReloadToken((token) => token + 1)
    } catch (deleteError) {
      setError(messageFor(deleteError))
    } finally {
      setSaving(false)
    }
  }

  const filteredRows = useMemo(() => {
    const term = normalizeSearchText(search.trim())
    if (!term) return pageRows
    const studentById = new Map(students.map((student) => [student.id, student]))
    const sectionById = new Map(sections.map((section) => [section.id, section]))
    return pageRows.filter((row) => {
      const student = studentById.get(row.estudiante_id)
      const section = sectionById.get(row.seccion_id)
      const searchableValues = [
        ...Object.values(row),
        ...(student ? [studentName(student)] : []),
        ...(section ? [sectionName(section)] : []),
        ...(row.nombres || row.apellidos ? [studentName(row)] : []),
        ...(row.grado || row.seccion ? [sectionName(row)] : []),
      ]
      return normalizeSearchText(searchableValues.join(' ')).includes(term)
    })
  }, [pageRows, search, students, sections])

  const currentNavItem = navigation.flatMap((group) => group.items)
    .find((item) => item.id === activePage)
    || (['lateness', 'attendance-sheet'].includes(activePage) ? navigation[0].items.find((item) => item.id === 'attendance') : null)

  const themeButton = (
    <button
      type="button"
      className="auth-theme-toggle"
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
    >
      {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
      <span>{theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}</span>
    </button>
  )

  if (authLoading) {
    return <div className="auth-screen">{themeButton}<div className="auth-loading">Cargando acceso seguro...</div></div>
  }

  const studentPasswordSetupMode = session?.user?.user_metadata?.student_password_setup_required === true
  const passwordRecoveryMode = Boolean(session?.user?.id && passwordRecoveryUserId === session.user.id)
  if (passwordRecoveryMode || studentPasswordSetupMode) {
    return (
      <div className="auth-screen">
        {themeButton}
        <form className="auth-card" onSubmit={handlePasswordUpdate}>
          <div className="auth-brand"><div className="brand-mark"><GraduationCap size={24} /></div></div>
          <p className="eyebrow">{studentPasswordSetupMode ? 'Activación del portal' : 'Recuperación segura'}</p>
          <h1>{studentPasswordSetupMode ? 'Crea tu contraseña' : 'Crear nueva contraseña'}</h1>
          <p className="auth-description">{studentPasswordSetupMode
            ? 'Elige una contraseña personal para activar tu cuenta estudiantil.'
            : 'Elige una contraseña nueva para continuar al portal.'}</p>
          {authError && <div className="notice error">{authError}</div>}
          <label>Nueva contraseña<input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required minLength={8} /></label>
          <label>Confirmar contraseña<input type="password" autoComplete="new-password" value={passwordConfirmation} onChange={(event) => setPasswordConfirmation(event.target.value)} required minLength={8} /></label>
          <button className="primary-button auth-button" type="submit" disabled={authLoading}>{studentPasswordSetupMode ? 'Crear contraseña y continuar' : 'Guardar contraseña'}</button>
        </form>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="auth-screen">
        {themeButton}
        <form className="auth-card" onSubmit={handleSignIn}>
          <div className="auth-brand"><div className="brand-mark"><GraduationCap size={24} /></div></div>
          <p className="eyebrow">Acceso institucional</p>
          <h1>Registro Escolar</h1>
          <p className="auth-description">Inicia sesión para consultar y gestionar los datos autorizados de tu centro.</p>
          <label>Correo electrónico<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="nombre@centro.edu" /></label>
          <label>Contraseña<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required placeholder="••••••••" /></label>
          {authError && <div className="notice error">{authError}</div>}
          {passwordRecoverySent && <div className="notice info">Si el correo está registrado, recibirás un enlace para crear una contraseña nueva. Ábrelo desde un dispositivo con acceso a la VPN.</div>}
          <button className="primary-button auth-button" type="submit" disabled={authLoading}>Iniciar sesión</button>
          <button className="text-button auth-recovery-link" type="button" onClick={handlePasswordRecoveryRequest} disabled={authLoading}>¿Olvidaste tu contraseña?</button>
        </form>
      </div>
    )
  }

  if (!baseLoading && studentIdentity && !centers.length) {
    return <StudentPortal studentId={studentIdentity.estudianteId} onSignOut={handleSignOut} theme={theme} onToggleTheme={toggleTheme} />
  }

  if (!baseLoading && !centers.length) {
    return (
      <div className="auth-screen">
        {themeButton}
        <section className="auth-card no-center">
          <div className="brand-mark"><Shield size={22} /></div>
          <p className="eyebrow">Acceso institucional</p>
          <h1>Sin centro asignado</h1>
          <p className="auth-description">{identityNotice || 'Tu cuenta inició sesión, pero no tiene centros autorizados ni un expediente estudiantil vinculado. Solicita al administrador que te asigne al centro o vincule tu cuenta al expediente.'}</p>
          {error && <div className="notice error">{error}</div>}
          <button className="secondary-button" onClick={handleSignOut}><LogOut size={16} /> Cerrar sesión</button>
        </section>
      </div>
    )
  }

  const selectedRows = filteredRows
  const activeEvidenceKey = selectedRecord?.__type === 'incident'
    ? `${selectedRecord.id}:${(selectedRecord.evidencias || []).map((evidence) => evidence.id).join(',')}`
    : ''
  const selectedEvidenceUrls = incidentEvidence.key === activeEvidenceKey ? incidentEvidence.urls : []
  const selectedEvidenceError = incidentEvidence.key === activeEvidenceKey ? incidentEvidence.error : ''

  return (
    <div className={`app-shell ${activePage === 'audit' ? 'app-shell-audit' : ''}`}>
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><Building2 size={21} /></div>
          <div className="brand-name"><strong>MINERD SRE</strong><span>Registro Escolar</span></div>
          <button className="sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Cerrar menú"><X size={18} /></button>
        </div>
        <div className="tenant-card">
          <div className="tenant-icon"><Shield size={17} /></div>
          <div><strong>{activeCenter?.codigo_institucional || 'Centro educativo'}</strong><span>{activeCenter?.nombre || 'Cargando centro...'}</span></div>
        </div>
        <nav className="nav-list" aria-label="Navegación principal">
          {visibleNavigation.map((group) => (
            <section className="nav-group" key={group.group}>
              <p>{group.group}</p>
              {group.items.map(({ id, label, icon: Icon }) => (
                <button key={id} className={`nav-item ${activePage === id || (id === 'attendance' && activePage === 'lateness') ? 'active' : ''}`}
                  aria-current={activePage === id || (id === 'attendance' && activePage === 'lateness') ? 'page' : undefined}
                  onClick={() => navigate(id)}>
                  <Icon size={17} /><span>{label}</span>
                </button>
              ))}
            </section>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="security-note"><Shield size={15} /><span>Aislamiento por centro<br />Las políticas RLS aplican</span></div>
          <button className="nav-item signout" onClick={handleSignOut}><LogOut size={17} /><span>Cerrar sesión</span></button>
        </div>
      </aside>
      {sidebarOpen && <button className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} aria-label="Cerrar menú" />}

      <main className="main">
        <header className="topbar">
          <button className="menu-button" onClick={() => setSidebarOpen(true)} aria-label="Abrir menú"><Menu size={20} /></button>
          <div className="topbar-context">
            <div className="context-title"><Building2 size={16} /><span>{activeCenter?.nombre || 'Centro educativo'}</span><span className="context-code">#{activeCenter?.codigo_institucional || '—'}</span></div>
            <div className="context-meta"><span className="tenant-status"><i /> RLS activo</span><span className="context-year"><CalendarDays size={13} /> {activeCenter?.periodo_escolar || 'Ciclo no configurado'}</span></div>
          </div>
          <div className="topbar-actions">
            {centers.length > 1 && <label className="center-switcher"><span>Cambiar centro</span><select value={centerId} onChange={(event) => switchCenter(event.target.value)}>{centers.map((center) => <option value={center.id} key={center.id}>{center.nombre}</option>)}</select><ChevronDown size={14} /></label>}
            <button
              type="button"
              className="icon-button"
              aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
              onClick={toggleTheme}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button className="icon-button" aria-label="Ayuda" onClick={() => navigate('help')}><CircleHelp size={18} /></button>
            {canManageCenter && <button className="icon-button" aria-label="Notificaciones" onClick={() => navigate('notifications')}><Bell size={18} /></button>}
            <button className="user-chip" onClick={() => navigate('profile')} aria-label="Ver perfil">
              <span className="avatar">{(profile?.nombre || session.user.email || 'U').slice(0, 2).toUpperCase()}</span>
              <span className="user-name"><strong>{[profile?.nombre, profile?.apellidos].filter(Boolean).join(' ') || session.user.email}</strong><small>{profileRoleLabel}</small></span>
              <ChevronDown size={14} />
            </button>
          </div>
        </header>

        <div className="content" data-page={activePage}>
          <div className="breadcrumb"><span>Centro educativo</span><ChevronRight size={14} /><strong>{currentNavItem?.label || (activePage === 'help' ? 'Ayuda' : 'Notificaciones')}</strong></div>
          <section className="page-heading">
            <div>
              <p className="eyebrow">{activeCenter?.codigo_institucional ? `Centro ${activeCenter.codigo_institucional}` : 'Espacio institucional'}</p>
              <h1>{activePage === 'lateness'
                ? 'Control y Seguimiento de Tardanzas'
                : activePage === 'attendance'
                  ? 'Control de Asistencia'
                  : activePage === 'attendance-sheet'
                    ? 'Sábana Mensual de Asistencia'
                    : currentNavItem?.label || (activePage === 'help' ? 'Ayuda' : 'Notificaciones')}</h1>
              <p className="page-subtitle">{pageSubtitle(activePage)}</p>
            </div>
            <div className="page-actions">
              {(['students', 'sections', 'grades', 'evaluations', 'academic', 'technical', 'incidents'].includes(activePage) && canCreateOnPage(activePage)) &&
                <button className="primary-button" onClick={() => openCreate(activePage, sections, students)}><Plus size={17} />{createLabel(activePage, activeAcademicTab, activeTechnicalTab, settingsTab)}</button>}
              {activePage === 'annual' && canManageCenter &&
                <button className="primary-button" onClick={() => openCreate('annual', sections, students)}><Plus size={17} />Registrar resultado anual</button>}
              {activePage === 'team' && canManageCenter &&
                <button className="primary-button" onClick={() => openCreate('team', sections, students)}><Plus size={17} />Invitar personal</button>}
              {activePage === 'subscription' && canManageCenter &&
                <button className="primary-button" onClick={() => setDialog({ kind: 'subscription', title: 'Gestionar suscripción', record: subscriptionInfo })}><Settings size={16} />Gestionar suscripción</button>}
              {activePage === 'subscription' && canManageCenter &&
                <button className="secondary-button" onClick={() => setDialog({ kind: 'invoice', title: 'Registrar factura' })}><Plus size={16} />Nueva factura</button>}
              {activePage === 'settings' && canManageCenter && settingsTab === 'billing' &&
                <button className="primary-button" onClick={() => setDialog({ kind: 'invoice', title: 'Registrar factura' })}><Plus size={16} />Nueva factura</button>}
              {activePage === 'settings' && canManageCenter && settingsTab === 'roles' &&
                <button className="secondary-button" onClick={navigateToTeamSearch}><Users size={16} />Buscar personal</button>}
              {activePage === 'settings' && canManageCenter && ['roles', 'assignments', 'coordinators'].includes(settingsTab) &&
                <button className="primary-button" onClick={() => openCreate(activePage, sections, students)}><Plus size={17} />{createLabel(activePage, academicTab, technicalTab, settingsTab)}</button>}
              {activePage === 'attendance' && <button className="secondary-button print-button" onClick={() => window.print()}><Printer size={16} /> Imprimir</button>}
              {activePage === 'lateness' && <button className="secondary-button" onClick={() => navigate('attendance')}><ChevronRight size={16} /> Asistencia</button>}
            </div>
          </section>

          {error && !dialog && <div className="notice error"><AlertCircle size={17} /><span>{error}</span><button onClick={() => setError('')} aria-label="Cerrar aviso"><X size={15} /></button></div>}
          {notice && <div className="notice info"><Shield size={16} /><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Cerrar aviso"><X size={15} /></button></div>}

          {activePage === 'home' && <HomePage
            loading={pageLoading || baseLoading}
            center={activeCenter}
            sections={sections}
            students={students}
            members={members}
            metrics={metrics}
            onNavigate={navigate}
            onOpenStudent={(student) => setSelectedRecord({ ...student, __type: 'student' })}
          />}
          {activePage === 'team' && <RecordsPage title="Personal / Equipo" loading={pageLoading} rows={selectedRows}
            search={search} setSearch={setSearch} columns={teamColumns()} empty="No hay miembros asignados al centro."
            onSelect={(row) => setSelectedRecord({ ...row, __type: 'team' })} />}
          {activePage === 'students' && <StudentsPage loading={pageLoading} rows={selectedRows} sections={sections} canManageCenter={canManageCenter}
            search={search} setSearch={setSearch} onSelect={(row) => setSelectedRecord({ ...row, __type: 'student' })} />}
          {activePage === 'sections' && <SectionsPage loading={pageLoading} rows={selectedRows} students={students}
            search={search} setSearch={setSearch} onSelect={(row) => setSelectedRecord({ ...row, __type: 'section' })} />}
          {activePage === 'attendance' && <AttendancePage loading={pageLoading} rows={selectedRows} allRows={pageRows} students={students} sections={sections}
            search={search} setSearch={setSearch} date={attendanceDate} setDate={setAttendanceDate}
            section={attendanceSection} setSection={setAttendanceSection}
            canTakeRoll={hasPermission('asistencia', 'crear')}
            onSelect={(row) => setSelectedRecord({ ...row, __type: 'attendance' })}
            onOpenSheet={() => navigate('attendance-sheet')}
            onViewLateness={() => navigate('lateness')}
            onTakeRoll={() => setAttendanceRollOpen(true)} />}
          {activePage === 'lateness' && <LatenessPage
            loading={pageLoading}
            center={activeCenter}
            rows={selectedRows}
            students={students}
            sections={sections}
            followUpsAvailable={latenessFollowUpsAvailable}
            canCreateFollowUp={hasPermission('asistencia', 'crear')}
            onBack={() => navigate('attendance')}
            onOpenFollowUp={setSelectedLatenessRecord} />}
          {activePage === 'attendance-sheet' && <AttendanceSheet month={sheetMonth} setMonth={setSheetMonth}
            center={activeCenter} sections={sections} section={attendanceSection} setSection={setAttendanceSection}
            students={students} rows={pageRows} loading={pageLoading}
            onPrint={() => window.print()} />}
          {activePage === 'grades' && <GradesPage loading={pageLoading} rows={selectedRows} students={students}
            search={search} setSearch={setSearch} onSelect={(row) => setSelectedRecord({ ...row, __type: 'grade' })}
            onAudit={() => navigate('audit')} />}
          {activePage === 'evaluations' && <SpecialEvaluationsPage loading={pageLoading} rows={selectedRows}
            search={search} setSearch={setSearch}
            onSelect={(row) => setSelectedRecord({ ...row, __type: 'specialEvaluation' })} />}
          {activePage === 'requests' && <RequestsPage loading={pageLoading} rows={selectedRows} search={search} setSearch={setSearch}
            onSelect={(row) => setSelectedRecord({ ...row, __type: 'request' })} />}
          {activePage === 'academic' && <AcademicPage loading={pageLoading} rows={selectedRows} sections={sections}
            students={students}
            tab={activeAcademicTab} setTab={setAcademicTab} canViewCurriculum={hasPermission('curriculo', 'ver')}
            canViewGrades={hasPermission('calificaciones_academicas', 'ver')} search={search} setSearch={setSearch}
            onSelect={(row) => setSelectedRecord({ ...row, __type: activeAcademicTab === 'asignaturas' ? 'subject' : activeAcademicTab === 'competencias' ? 'competency' : activeAcademicTab === 'calificaciones' ? 'academicGrade' : 'curriculumSpecification' })} />}
          {activePage === 'technical' && <TechnicalPage loading={pageLoading} rows={selectedRows} students={students}
            sections={sections} tab={activeTechnicalTab} setTab={setTechnicalTab}
            canViewCurriculum={hasPermission('curriculo_tecnico', 'ver')}
            canViewGrades={hasPermission('calificaciones_tecnicas', 'ver')}
            search={search} setSearch={setSearch} onSelect={(row) => setSelectedRecord({ ...row, __type: activeTechnicalTab === 'asignaturas' ? 'subject' : ['especificacion', 'practica', 'experiencias'].includes(activeTechnicalTab) ? activeTechnicalTab === 'especificacion' ? 'curriculumSpecification' : 'teachingRecord' : `technical-${activeTechnicalTab}` })} />}
          {activePage === 'audit' && <AuditPage
            loading={pageLoading}
            center={activeCenter}
            centers={centers}
            centerId={centerId}
            onSwitchCenter={switchCenter}
            profile={profile}
            session={session}
            profileRoleLabel={profileRoleLabel}
            canManageCenter={canManageCenter}
            navigation={visibleNavigation}
            onNavigate={navigate}
            onSignOut={handleSignOut}
            rows={selectedRows}
            search={search}
            setSearch={setSearch}
            theme={theme}
            onToggleTheme={toggleTheme}
          />}
          {activePage === 'annual' && <AnnualPage center={activeCenter} sections={sections} students={students} rows={pageRows} reportData={annualReportData} loading={pageLoading}
            canManageCenter={canManageCenter} view={annualView} setView={setAnnualView}
            search={search} setSearch={setSearch}
            onSelect={(row) => setSelectedRecord({ ...row, __type: 'annualResult' })} />}
          {activePage === 'incidents' && <IncidentsPage loading={pageLoading} rows={selectedRows} search={search}
            setSearch={setSearch} onSelect={(row) => setSelectedRecord({ ...row, __type: 'incident' })} />}
          {activePage === 'community' && <CommunityPage centerId={centerId} />}
          {activePage === 'settings' && <SettingsPage tab={settingsTab} setTab={setSettingsTab} center={activeCenter}
            rows={selectedRows} members={members} loading={pageLoading}
            canManageCenter={canManageCenter} search={search} setSearch={setSearch}
            onSelect={(row) => setSelectedRecord({ ...row, __type: settingsTab === 'roles' ? 'role' : settingsTab === 'coordinators' ? 'coordinator' : settingsTab === 'assignments' ? 'roleAssignment' : settingsTab === 'billing' ? 'invoice' : 'log' })}
            onSelectMember={(row) => setSelectedRecord({ ...row, __type: 'team' })}
            onEditCenter={() => setDialog({ kind: 'center', title: 'Editar centro', record: activeCenter })}
            onEditRole={(row) => setDialog({ kind: 'role', title: 'Editar puesto', record: row })} />}
          {activePage === 'subscription' && <SubscriptionPage loading={pageLoading} center={activeCenter} record={subscriptionInfo}
            rows={selectedRows} search={search} setSearch={setSearch} canManageCenter={canManageCenter}
            onSelect={(row) => setSelectedRecord({ ...row, __type: 'invoice' })} />}
          {activePage === 'profile' && <ProfilePage profile={profile} session={session} membership={activeCenter} profileRoleLabel={profileRoleLabel} />}
          {activePage === 'help' && <HelpPage />}
          {activePage === 'notifications' && <NotificationsPage loading={pageLoading} rows={selectedRows}
            onMarkRead={markNotificationsRead} onSendPending={sendPendingNotifications}
            canManageCenter={canManageCenter} saving={saving} />}
        </div>
      </main>

      {selectedRecord && <RecordDrawer record={selectedRecord} page={activePage} students={students} sections={sections}
        onClose={() => setSelectedRecord(null)} onEdit={(record) => setDialog({ kind: record.__type, title: editTitle(record), record })}
        canEdit={canEditRecord(selectedRecord)} canDelete={canDeleteRecord(selectedRecord)} canManageCenter={canManageCenter}
        canManageMemberRoles={canManageMemberRoles} memberRoleOptions={memberRoleOptions}
        administratorCount={administratorCount} onChangeMemberRole={changeMemberRole}
        onInviteStudent={inviteStudent}
        onResolve={resolveRequest} saving={saving} onOpenAttendance={() => navigate('attendance')}
        evidenceUrls={selectedEvidenceUrls} evidenceError={selectedEvidenceError}
        onRemove={selectedRecord.__type === 'coordinator' && canManageCenter ? removeCoordinator
          : selectedRecord.__type === 'student' && canManageCenter ? removeStudent
          : selectedRecord.__type === 'roleAssignment' && canManageCenter ? removeRoleAssignment
            : selectedRecord.__type === 'subject' && canDeleteRecord(selectedRecord) ? removeSubject
              : selectedRecord.__type === 'specialEvaluation' && canDeleteRecord(selectedRecord) ? removeSpecialEvaluation : undefined} />}
      {selectedLatenessRecord && <LatenessFollowUpDrawer
        key={selectedLatenessRecord.id}
        record={selectedLatenessRecord}
        student={students.find((student) => student.id === selectedLatenessRecord.estudiante_id)}
        section={sections.find((section) => section.id === selectedLatenessRecord.seccion_id)}
        history={pageRows.filter((row) => row.estudiante_id === selectedLatenessRecord.estudiante_id)}
        canCreate={hasPermission('asistencia', 'crear')}
        canEdit={hasPermission('asistencia', 'editar')}
        saving={saving}
        onClose={() => setSelectedLatenessRecord(null)}
        onSave={saveLatenessFollowUp} />}
      {dialog && <DataDialog dialog={dialog} onClose={() => setDialog(null)} onSubmit={saveRecord}
        saving={saving} sections={sections} students={students} competencies={academicCompetencies}
        outcomes={technicalOutcomes} activities={technicalActivities} members={members} subjects={subjectCatalog}
        error={error} onClearError={() => setError('')}
        studentEmailAvailable={studentEmailAvailable}
        permissionsBySection={permissionsBySection} canManageCenter={canManageCenter}
        allowedEvaluationAreas={['academica', 'tecnica'].filter((area) => hasPermission(
          area === 'academica' ? 'calificaciones_academicas' : 'calificaciones_tecnicas',
          dialog?.record ? 'editar' : 'crear',
        ))}
        roles={customRoles} inviteRoles={[...new Set(members.flatMap((member) => member.roles || []))]
          .filter((role) => !['administrador', 'director'].includes(role.toLocaleLowerCase()))} />}
      {attendanceRollOpen && <AttendanceRollDialog sections={sections} students={students}
        initialSection={attendanceSection || sections[0]?.id}
        onClose={() => setAttendanceRollOpen(false)}
        onSaved={(count) => {
          setAttendanceRollOpen(false)
          setNotice(`Se registró la asistencia de ${count} estudiante${count === 1 ? '' : 's'}.`)
          setReloadToken((token) => token + 1)
        }} />}
    </div>
  )

  function openCreate(page, centerSections, centerStudents) {
    const byPage = {
      students: { kind: 'student', title: 'Registrar estudiante' },
      sections: { kind: 'section', title: 'Crear sección' },
      attendance: { kind: 'attendance', title: 'Registrar asistencia' },
      evaluations: { kind: 'specialEvaluation', title: 'Registrar asistencia a evaluación especial' },
      annual: { kind: 'annualResult', title: 'Registrar resultado anual' },
      team: { kind: 'inviteMember', title: 'Invitar personal al centro' },
      grades: { kind: 'grade', title: 'Registrar calificación' },
      academic: activeAcademicTab === 'asignaturas'
        ? { kind: 'subject', area: 'academica', title: 'Nueva asignatura académica' }
        : activeAcademicTab === 'competencias'
          ? { kind: 'competency', area: 'academica', title: 'Nueva competencia académica' }
          : activeAcademicTab === 'especificacion'
            ? { kind: 'curriculumSpecification', area: 'academica', title: 'Especificación curricular académica' }
            : ['practica', 'experiencias'].includes(activeAcademicTab)
              ? { kind: 'teachingRecord', area: 'academica', tipo: activeAcademicTab === 'practica' ? 'practica_docente' : 'experiencia', title: activeAcademicTab === 'practica' ? 'Registrar práctica docente académica' : 'Registrar experiencia académica' }
              : { kind: 'academicGrade', title: 'Registrar calificación académica' },
      technical: {
        kind: activeTechnicalTab === 'asignaturas' ? 'subject'
          : activeTechnicalTab === 'resultados' ? 'result'
            : activeTechnicalTab === 'actividades' ? 'activity'
              : activeTechnicalTab === 'especificacion' ? 'curriculumSpecification'
                : ['practica', 'experiencias'].includes(activeTechnicalTab) ? 'teachingRecord' : 'activityGrade',
        area: 'tecnica',
        tipo: activeTechnicalTab === 'practica' ? 'practica_docente' : 'experiencia',
        title: activeTechnicalTab === 'asignaturas' ? 'Nueva asignatura técnica'
          : activeTechnicalTab === 'resultados' ? 'Nuevo resultado de aprendizaje'
            : activeTechnicalTab === 'actividades' ? 'Nueva actividad técnica'
              : activeTechnicalTab === 'especificacion' ? 'Especificación curricular técnica'
                : activeTechnicalTab === 'practica' ? 'Registrar práctica docente técnica'
                  : activeTechnicalTab === 'experiencias' ? 'Registrar experiencia técnica' : 'Registrar calificación técnica',
      },
      incidents: { kind: 'incident', title: 'Registrar incidencia' },
      settings: settingsTab === 'coordinators'
        ? { kind: 'coordinator', title: 'Asignar coordinador' }
        : settingsTab === 'assignments'
          ? { kind: 'roleAssignment', title: 'Asignar puesto' }
          : { kind: settingsTab === 'roles' ? 'role' : 'center', title: settingsTab === 'roles' ? 'Crear puesto' : 'Editar centro', record: settingsTab === 'roles' ? null : activeCenter },
    }
    const next = byPage[page]
    if (page === 'attendance' && (!centerSections.length || !centerStudents.length)) {
      setError('Registra primero una sección y al menos un estudiante para iniciar el pase de lista.')
      return
    }
    if (page === 'annual' && (!centerSections.length || !centerStudents.length)) {
      setError('Registra primero secciones y estudiantes antes del cierre anual.')
      return
    }
    if (page === 'team' && !members.some((member) => (member.roles || []).some((role) => !['administrador', 'director'].includes(role.toLocaleLowerCase())))) {
      setError('No hay una categoría no administrativa existente para la invitación. Añade primero personal con esa categoría.')
      return
    }
    if (page === 'academic' && ['asignaturas', 'competencias'].includes(activeAcademicTab) && !centerSections.length) {
      setError('Registra primero una sección para configurar sus competencias académicas.')
      return
    }
    if (page === 'technical' && ['asignaturas', 'resultados'].includes(activeTechnicalTab) && !centerSections.length) {
      setError('Registra primero una sección para configurar sus resultados de aprendizaje técnicos.')
      return
    }
    if (page === 'academic' && ['especificacion', 'practica', 'experiencias'].includes(activeAcademicTab) && !centerSections.length) {
      setError('Registra primero una sección para guardar este registro académico.')
      return
    }
    if (page === 'technical' && ['especificacion', 'practica', 'experiencias'].includes(activeTechnicalTab) && !centerSections.length) {
      setError('Registra primero una sección para guardar este registro técnico.')
      return
    }
    if (page === 'evaluations' && (!centerSections.length || !centerStudents.length)) {
      setError('Registra primero secciones y estudiantes antes de guardar evaluaciones especiales.')
      return
    }
    if (page === 'evaluations' && !subjectCatalog.some((subject) =>
      hasPermission(subject.area === 'academica' ? 'calificaciones_academicas' : 'calificaciones_tecnicas', 'crear'),
    )) {
      setError('Configura primero una asignatura autorizada para el área académica o técnica.')
      return
    }
    if (page === 'academic' && activeAcademicTab === 'calificaciones' && !academicCompetencies.length) {
      setError('Configura primero las competencias académicas de las secciones de este centro.')
      return
    }
    if (page === 'technical' && activeTechnicalTab === 'actividades' && !technicalOutcomes.length) {
      setError('Configura primero los resultados de aprendizaje del área técnica.')
      return
    }
    if (page === 'technical' && activeTechnicalTab === 'calificaciones' && (!technicalActivities.length || !centerStudents.length)) {
      setError('Registra primero actividades técnicas y estudiantes en este centro.')
      return
    }
    if (page === 'settings' && settingsTab === 'assignments' && !customRoles.length) {
      setError('Crea primero un puesto y define sus privilegios.')
      return
    }
    if (page === 'settings' && settingsTab === 'assignments' && !centerSections.length) {
      setError('Registra primero una sección para delimitar el acceso del puesto.')
      return
    }
    if (page === 'settings' && settingsTab === 'assignments' && !members.length) {
      setError('No hay personal asociado a este centro para asignarle un puesto.')
      return
    }
    if (page === 'settings' && settingsTab === 'coordinators' && !members.length) {
      setError('No hay personal asociado a este centro para asignar como coordinador.')
      return
    }
    setDialog(next)
  }
}

function pageSubtitle(page) {
  const subtitles = {
    home: 'Resumen académico y operativo del centro activo.',
    team: 'Miembros y funciones asignados en este centro.',
    students: 'Matrícula, sección y contacto de tutor disponibles en el registro.',
    sections: 'Grados, secciones y módulos del ciclo escolar.',
    attendance: 'Pase de lista y consulta de asistencia registrada.',
    lateness: 'Alertas y seguimiento manual de los registros reales de tardanza del centro.',
    'attendance-sheet': 'Sábana mensual con fechas de calendario y datos guardados.',
    grades: 'Calificaciones por período de los estudiantes autorizados.',
    evaluations: 'Control por estudiante, área, asignatura y fecha de las evaluaciones completivas y extraordinarias.',
    requests: 'Rectificaciones enviadas y decisiones de dirección.',
    academic: 'Planificación curricular aplicada por período, competencias, rendimiento académico, práctica docente y experiencias.',
    technical: 'Módulos formativos, planificación por período, calificaciones técnicas, práctica docente y experiencias.',
    audit: 'Trazabilidad de las acciones de calificación.',
    annual: 'Registra resultados finales del año escolar sin promoción automática.',
    incidents: 'Reportes y seguimiento de incidencias del centro.',
    community: 'Espacio social privado para cuentas verificadas de los centros educativos.',
    settings: 'Datos del centro, puestos del personal, privilegios por sección y auditorías.',
    subscription: 'Suscripción vigente y facturas del centro.',
    profile: 'Perfil del usuario autenticado.',
  }
  return subtitles[page] || ''
}

function createLabel(page, academicTab, technicalTab, settingsTab) {
  const labels = {
    students: 'Nuevo estudiante',
    sections: 'Nueva sección',
    attendance: 'Pasar asistencia',
    grades: 'Nueva calificación',
    academic: academicTab === 'asignaturas' ? 'Nueva asignatura'
      : academicTab === 'competencias' ? 'Nueva competencia'
        : academicTab === 'especificacion' ? 'Nueva especificación'
          : academicTab === 'practica' ? 'Registrar práctica docente'
            : academicTab === 'experiencias' ? 'Registrar experiencia' : 'Registrar calificación académica',
    technical: technicalTab === 'asignaturas' ? 'Nueva asignatura'
      : technicalTab === 'resultados' ? 'Nuevo resultado'
        : technicalTab === 'actividades' ? 'Nueva actividad'
          : technicalTab === 'especificacion' ? 'Nueva especificación'
            : technicalTab === 'practica' ? 'Registrar práctica docente'
              : technicalTab === 'experiencias' ? 'Registrar experiencia' : 'Registrar calificación técnica',
    evaluations: 'Registrar evaluación',
    incidents: 'Nueva incidencia',
    settings: settingsTab === 'roles' ? 'Nuevo puesto' : settingsTab === 'assignments' ? 'Asignar puesto' : settingsTab === 'coordinators' ? 'Asignar coordinador' : 'Editar centro',
    team: 'Invitar personal',
    annual: 'Registrar resultado anual',
  }
  return labels[page] || 'Nuevo registro'
}

function editTitle(record) {
  if (record.__type === 'incident') return 'Actualizar incidencia'
  if (record.__type === 'student') return `Ficha de ${studentName(record)}`
  if (record.__type === 'attendance') return 'Editar registro de asistencia'
  if (record.__type === 'annualResult') return 'Editar resultado anual'
  if (record.__type === 'curriculumSpecification') return 'Editar especificación curricular'
  if (record.__type === 'teachingRecord') return 'Editar práctica / experiencia'
  if (record.__type === 'specialEvaluation') return 'Editar evaluación especial'
  if (record.__type === 'invoice') return 'Editar factura'
  if (record.__type === 'role') return 'Editar rol'
  if (record.__type === 'section') return 'Detalle de sección'
  return 'Detalle del registro'
}

function HomePage({ loading, center, sections, students, members, metrics, onNavigate, onOpenStudent }) {
  const stats = [
    { label: 'Estudiantes matriculados', value: students.length, icon: GraduationCap, tone: 'blue' },
    { label: 'Secciones', value: sections.length, icon: Layers, tone: 'teal' },
    { label: 'Miembros del equipo', value: members.length, icon: Users, tone: 'violet' },
    { label: 'Registros de calificación', value: metrics.grades, icon: BookOpen, tone: 'amber' },
  ]
  return (
    <>
      <div className="institution-banner">
        <div className="banner-icon"><Building2 size={24} /></div>
        <div><span>Centro activo · {center?.codigo_institucional || 'Código no configurado'}</span><strong>{center?.nombre || 'Centro educativo'}</strong><small>{center?.distrito || 'Distrito no especificado'} · Año lectivo {center?.periodo_escolar || 'sin configurar'}</small></div>
        <span className="secure-badge"><Shield size={14} /> Tenant RLS activo</span>
      </div>
      <section className="metrics-grid">
        {stats.map(({ label, value, icon: Icon, tone }) => <article className="metric-card" key={label}>
          <div className={`metric-icon ${tone}`}><Icon size={20} /></div>
          <div><p>{label}</p><strong>{loading || value === null ? '—' : value}</strong></div>
          <ChevronRight className="metric-arrow" size={16} />
        </article>)}
      </section>
      <div className="dashboard-grid">
        <section className="panel home-panel">
          <div className="panel-header"><div><p className="panel-kicker">Acceso rápido</p><h2>Gestión escolar</h2></div></div>
          <div className="quick-links">
            {[
              ['students', 'Estudiantes', 'Consultar y editar fichas', GraduationCap],
              ['sections', 'Secciones', 'Organización académica', Layers],
              ['attendance', 'Asistencia', 'Pase de lista y sábana', ClipboardCheck],
              ['requests', 'Rectoría', 'Revisar solicitudes', ClipboardList],
            ].map(([id, title, caption, Icon]) => <button key={id} onClick={() => onNavigate(id)}>
              <span className="quick-icon"><Icon size={18} /></span><span><strong>{title}</strong><small>{caption}</small></span><ChevronRight size={16} />
            </button>)}
          </div>
        </section>
        <section className="panel home-panel">
          <div className="panel-header"><div><p className="panel-kicker">Organización</p><h2>Secciones del centro</h2></div><button className="text-button" onClick={() => onNavigate('sections')}>Ver todas</button></div>
          {sections.length ? <div className="section-preview">{sections.slice(0, 5).map((section) => {
            const count = students.filter((student) => student.seccion_id === section.id).length
            return <button key={section.id} onClick={() => onNavigate('sections')}><span className="section-symbol">{section.grado}</span><span><strong>{sectionName(section)}</strong><small>{section.modulo_formativo || 'Módulo no indicado'}</small></span><b>{count} estudiantes</b></button>
          })}</div> : <EmptyState loading={loading} message="No hay secciones visibles para este centro." />}
        </section>
      </div>
      <section className="panel table-panel">
        <div className="panel-header table-header"><div><p className="panel-kicker">Matrícula</p><h2>Estudiantes recientes</h2></div><button className="text-button" onClick={() => onNavigate('students')}>Abrir directorio <ChevronRight size={15} /></button></div>
        <table className="data-table"><thead><tr><th>Estudiante</th><th>Matrícula</th><th>Sección</th><th>Género</th><th></th></tr></thead><tbody>
          {students.slice(0, 5).map((student) => <tr key={student.id} onClick={() => onOpenStudent(student)}><td><strong className="person-name">{studentName(student)}</strong></td><td>{readable(student.matricula)}</td><td>{sectionName(sections.find((section) => section.id === student.seccion_id))}</td><td>{readable(student.genero)}</td><td><ChevronRight size={16} /></td></tr>)}
          {!students.length && <tr><td colSpan="5"><EmptyState loading={loading} message="Todavía no hay estudiantes registrados." /></td></tr>}
        </tbody></table>
      </section>
    </>
  )
}

function RecordsPage({ title, loading, rows, search, setSearch, columns, empty, onSelect, searchPlaceholder, extraContent }) {
  return <section className="panel table-panel">
    <div className="panel-header table-header"><div><p className="panel-kicker">Directorio</p><h2>{title}</h2></div><SearchBox value={search} onChange={setSearch} placeholder={searchPlaceholder} /></div>
    {extraContent}
    <DataTable loading={loading} rows={rows} columns={columns} empty={empty} onSelect={onSelect} />
  </section>
}

function StudentsPage({ loading, rows, sections, canManageCenter, search, setSearch, onSelect }) {
  const sectionById = new Map(sections.map((section) => [section.id, section]))
  const columns = [
    { label: 'Estudiante', render: (row) => <strong className="person-name">{studentName(row)}</strong> },
    { key: 'matricula', label: 'Matrícula' },
    { key: 'correo_institucional', label: 'Correo institucional' },
    { label: 'Grado / Sección', render: (row) => sectionName(sectionById.get(row.seccion_id)) },
    { key: 'numero_lista', label: 'N.º lista' },
    { key: 'genero', label: 'Género' },
    ...(canManageCenter ? [{
      label: 'Portal',
      render: (row) => row.portal_vinculado === true ? 'Vinculado' : row.portal_vinculado === false ? 'Pendiente' : 'No disponible',
    }] : []),
  ]
  return <section className="panel table-panel">
    <div className="panel-header table-header"><div><p className="panel-kicker">Matrícula del centro</p><h2>Directorio de estudiantes</h2><small className="result-count">{rows.length} {rows.length === 1 ? 'resultado' : 'resultados'}</small></div><SearchBox value={search} onChange={setSearch} placeholder="Buscar por nombre o matrícula" /></div>
    <DataTable loading={loading} rows={rows} columns={columns}
      empty={search.trim() ? 'No hay estudiantes que coincidan con la búsqueda.' : 'No hay estudiantes registrados en las secciones de este centro.'}
      onSelect={onSelect} />
    <div className="schema-note"><Shield size={15} /> Administración registra el correo institucional e invita la cuenta para vincularla al expediente.</div>
  </section>
}

function SectionsPage({ loading, rows, students, search, setSearch, onSelect }) {
  const columns = [
    { label: 'Grado', render: (row) => <span className="grade-pill">{readable(row.grado)}</span> },
    { key: 'seccion', label: 'Sección' },
    { key: 'anio_escolar', label: 'Año escolar' },
    { key: 'modulo_formativo', label: 'Módulo formativo' },
    { label: 'Estudiantes', render: (row) => students.filter((student) => student.seccion_id === row.id).length },
    { key: 'centro', label: 'Centro' },
  ]
  return <RecordsPage title="Mis secciones" loading={loading} rows={rows} search={search} setSearch={setSearch} columns={columns} empty="No hay secciones asignadas a este centro." onSelect={onSelect} />
}

function AttendancePage({ loading, rows, allRows = rows, students, sections, search, setSearch, date, setDate, section, setSection, canTakeRoll, onSelect, onOpenSheet, onViewLateness, onTakeRoll }) {
  const sectionRows = allRows.filter((row) => !section || row.seccion_id === section)
  const visibleRows = section ? rows.filter((row) => row.seccion_id === section) : rows
  const sectionStudents = students.filter((student) => !section || student.seccion_id === section)
  const totalStudents = sectionStudents.length
  const registeredStudents = new Set(sectionRows.map((row) => row.estudiante_id).filter(Boolean)).size
  const registrationPercent = totalStudents ? Math.round((registeredStudents / totalStudents) * 100) : 0
  const countStates = (states) => sectionRows.filter((row) => states.includes(String(row.estado || '').toLowerCase())).length
  const metrics = [
    { label: 'Presentes', count: countStates(['presente']), tone: 'present' },
    { label: 'Tardanzas', count: countStates(['tardanza', 'tarde', 'retraso']), tone: 'late' },
    { label: 'Excusas', count: countStates(['excusa', 'justificada', 'excusa justificada']), tone: 'excused' },
    { label: 'Ausentes', count: countStates(['ausente', 'ausencia']), tone: 'absent' },
  ]

  return <div className="attendance-view">
    <div className="attendance-view-controls">
      <nav className="attendance-view-tabs" aria-label="Vistas de asistencia">
        <span className="active" aria-current="page">Pase diario</span>
        <button type="button" onClick={onOpenSheet}><CalendarDays size={15} /> Sábana mensual</button>
      </nav>
      <label className="attendance-filter"><span>Fecha lectiva</span><input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
      <label className="attendance-filter attendance-section-filter"><span>Sección y grado</span><select value={section} onChange={(event) => setSection(event.target.value)}><option value="">Todas las secciones</option>{sections.map((item) => <option value={item.id} key={item.id}>{sectionName(item)}</option>)}</select></label>
    </div>

    <section className="attendance-metrics" aria-label="Resumen de asistencia">
      {metrics.map((metric) => <article className={`attendance-metric attendance-metric-${metric.tone}`} key={metric.label}>
        <div><span>{metric.label}</span><i aria-hidden="true" /></div>
        <strong>{metric.count}<small>{totalStudents ? `${Math.round((metric.count / totalStudents) * 100)}%` : '—'}</small></strong>
        <div className="attendance-metric-track"><span style={{ width: `${totalStudents ? Math.min((metric.count / totalStudents) * 100, 100) : 0}%` }} /></div>
      </article>)}
      <article className="attendance-metric attendance-metric-total">
        <div><span>Total matrícula</span><Users size={15} /></div>
        <strong>{totalStudents}<small>Estudiantes</small></strong>
        <span className="attendance-registration-progress">{registrationPercent}% del cómputo registrado</span>
      </article>
    </section>

    <section className="attendance-operations" aria-label="Acciones de asistencia">
      <div className="attendance-operations-main">
        <label className="attendance-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filtrar por estudiante o matrícula..." /></label>
        <div className="attendance-legend" aria-label="Estados de asistencia">
          <span className="present"><i />[P] Presente</span>
          <span className="late"><i />[T] Tardanza</span>
          <span className="excused"><i />[E] Excusa</span>
          <span className="absent"><i />[A] Ausente</span>
        </div>
      </div>
      <div className="attendance-operation-actions">
        <button type="button" className="secondary-button" onClick={onViewLateness}><Clock3 size={15} /> Tardanzas</button>
        {canTakeRoll && <button type="button" className="primary-button" onClick={onTakeRoll}><ClipboardCheck size={15} /> Pasar lista</button>}
      </div>
    </section>

    <section className="attendance-records panel">
      <div className="attendance-records-header">
        <div><p className="panel-kicker">Directorio</p><h2>Asistencia · {formatDate(date)}</h2></div>
        <span>{visibleRows.length} registros</span>
      </div>
      <div className="table-wrap">
        <table className="attendance-daily-table">
          <thead><tr><th>N°</th><th>Estudiante</th><th>Matrícula</th><th>Estado de asistencia</th><th>Observación / justificante</th><th>Historial</th></tr></thead>
          <tbody>
            {loading
              ? <tr><td colSpan="6"><EmptyState loading message="" /></td></tr>
              : visibleRows.length
                ? visibleRows.map((row, index) => {
                  const student = students.find((item) => item.id === row.estudiante_id)
                  const initials = studentName(student).split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
                  return <tr key={row.id || `${row.estudiante_id}-${row.fecha}`}>
                    <td className="attendance-row-number">{String(index + 1).padStart(2, '0')}</td>
                    <td><span className="attendance-student-cell"><span className="attendance-student-avatar">{initials}</span><strong>{studentName(student)}</strong></span></td>
                    <td className="attendance-enrollment">{student?.matricula || '—'}</td>
                    <td><StatusBadge value={row.estado} /></td>
                    <td className="attendance-observation">{row.observacion || '—'}</td>
                    <td><button type="button" className="attendance-detail-button" onClick={() => onSelect(row)} aria-label={`Ver historial de ${studentName(student)}`}><ChevronRight size={16} /></button></td>
                  </tr>
                })
                : <tr><td colSpan="6"><EmptyState loading={false} message="No hay asistencias registradas para esta fecha." /></td></tr>}
          </tbody>
        </table>
      </div>
      <div className="attendance-records-footer">{visibleRows.length} resultados visibles · {sectionRows.length} registros de asistencia · {totalStudents} {totalStudents === 1 ? 'estudiante' : 'estudiantes'} en la matrícula.</div>
    </section>
  </div>
}

function LatenessPage({ loading, center, rows, students, sections, followUpsAvailable, canCreateFollowUp, onBack, onOpenFollowUp }) {
  const [dateFilter, setDateFilter] = useState(today())
  const [sectionFilter, setSectionFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const studentById = new Map(students.map((student) => [student.id, student]))
  const sectionById = new Map(sections.map((section) => [section.id, section]))
  const lateCountByStudent = new Map()
  rows.forEach((row) => {
    if (row.estudiante_id) lateCountByStudent.set(row.estudiante_id, (lateCountByStudent.get(row.estudiante_id) || 0) + 1)
  })
  const frequentStudents = [...lateCountByStudent.entries()]
    .filter(([, count]) => count >= 3)
    .sort((left, right) => right[1] - left[1])
  const pendingCount = followUpsAvailable
    ? rows.filter((row) => row.seguimiento?.estado !== 'atendido').length
    : null
  const visibleRows = rows.filter((row) =>
    (!dateFilter || row.fecha === dateFilter)
      && (!sectionFilter || row.seccion_id === sectionFilter)
      && (!statusFilter || (row.seguimiento?.estado || 'pendiente') === statusFilter),
  )
  const columns = [
    { label: 'Estudiante', render: (row) => <span className="lateness-student"><strong>{studentName(studentById.get(row.estudiante_id))}</strong><small>{sectionName(sectionById.get(row.seccion_id))}</small></span> },
    { key: 'created_at', label: 'Hora de llegada', render: (row) => formatArrivalTime(row.created_at) },
    { label: 'Minutos de retraso', render: () => <span title="No hay una hora de inicio de clases configurada">—</span> },
    { label: 'Total acumulado', render: (row) => lateCountByStudent.get(row.estudiante_id) || 0 },
    { label: 'Seguimiento', render: (row) => followUpsAvailable
      ? <StatusBadge value={row.seguimiento?.estado || 'pendiente'} />
      : <span className="schema-note">Sin migración</span> },
    { label: 'Acciones', render: (row) => <button
      className="secondary-button lateness-followup-action"
      type="button"
      disabled={!row.seguimiento?.id && !canCreateFollowUp}
      onClick={() => onOpenFollowUp(row)}
    >{row.seguimiento?.id ? 'Ver seguimiento' : 'Dar seguimiento'}</button> },
  ]
  const todayCount = rows.filter((row) => row.fecha === today()).length

  return <div className="lateness-dashboard">
    <div className="lateness-context">
      <div><p className="panel-kicker">Centro activo</p><strong>{center?.nombre || 'Centro educativo'}</strong></div>
      <span>{center?.periodo_escolar || 'Ciclo no configurado'}</span>
    </div>

    <section className="lateness-metrics" aria-label="Resumen de tardanzas">
      <article className="lateness-metric"><span>Total de tardanzas del día</span><strong>{todayCount}</strong><small>Registros de hoy</small><Clock3 size={19} /></article>
      <article className="lateness-metric"><span>Estudiantes con alerta frecuente (3+ tardanzas)</span><strong>{frequentStudents.length}</strong><small>Según registros disponibles</small><AlertCircle size={19} /></article>
      <article className="lateness-metric"><span>Casos pendientes de seguimiento</span><strong>{pendingCount ?? '—'}</strong><small>{followUpsAvailable ? 'Sin marcar como atendidos' : 'Requiere migración de seguimiento'}</small><FileClock size={19} /></article>
    </section>

    <section className="lateness-alerts panel" aria-label="Alertas automáticas">
      <div className="panel-header"><div><p className="panel-kicker">Atención prioritaria</p><h2>Alertas automáticas</h2></div><span className="lateness-alert-count">{frequentStudents.length} estudiantes</span></div>
      {frequentStudents.length
        ? <div className="lateness-alert-list">{frequentStudents.map(([studentId, count]) => {
          const student = studentById.get(studentId)
          const record = rows.find((row) => row.estudiante_id === studentId)
          return <article className="lateness-alert-card" key={studentId}>
            <div className="lateness-avatar">{studentName(student).split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div>
            <div className="lateness-alert-copy"><strong>{studentName(student)}</strong><small>{sectionName(sectionById.get(student?.seccion_id))}</small></div>
            <span className="lateness-count-badge">{count} tardanzas</span>
            <button type="button" className="secondary-button" disabled={!record?.seguimiento?.id && !canCreateFollowUp} onClick={() => record && onOpenFollowUp(record)}>Contactar / Dar seguimiento</button>
          </article>
        })}</div>
        : <EmptyState loading={loading} message="No hay estudiantes con tres o más tardanzas registradas." />}
    </section>

    <section className="panel lateness-register">
      <div className="panel-header"><div><p className="panel-kicker">Control diario</p><h2>Registro de tardanzas</h2></div><span className="lateness-results">{visibleRows.length} registros</span></div>
      <div className="lateness-filters">
        <label><span>Fecha</span><input type="date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} /></label>
        <label><span>Grado / curso</span><select value={sectionFilter} onChange={(event) => setSectionFilter(event.target.value)}><option value="">Todos los grados / cursos</option>{sections.map((section) => <option value={section.id} key={section.id}>{sectionName(section)}</option>)}</select></label>
        <label><span>Estado</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">Todos los estados</option><option value="pendiente">Pendiente</option><option value="atendido">Atendido</option></select></label>
        <button type="button" className="secondary-button" onClick={onBack}>Ver asistencia</button>
      </div>
      <DataTable loading={loading} rows={visibleRows} columns={columns} empty="No hay tardanzas para los filtros seleccionados." />
      <p className="lateness-data-note">Los minutos de retraso no se calculan porque el centro no tiene una hora de inicio de clases configurada. El seguimiento es manual; no contacta a tutores ni envía notificaciones.</p>
    </section>
  </div>
}

function LatenessFollowUpDrawer({ record, student, section, history, canCreate, canEdit, saving, onClose, onSave }) {
  const [motivo, setMotivo] = useState(record.seguimiento?.motivo || '')
  const [acuerdos, setAcuerdos] = useState(record.seguimiento?.acuerdos || '')
  const canWrite = record.seguimiento?.id ? canEdit : canCreate
  const orderedHistory = [...history].sort((left, right) =>
    String(left.fecha || '').localeCompare(String(right.fecha || '')),
  )

  function submit(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    onSave({
      motivo: String(formData.get('motivo') || ''),
      acuerdos: String(formData.get('acuerdos') || ''),
      attended: event.nativeEvent.submitter?.value === 'atendido',
    })
  }

  return <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <aside className="record-drawer lateness-followup-drawer" aria-label="Seguimiento de tardanza">
      <form className="lateness-followup-form" onSubmit={submit}>
        <div className="drawer-header"><div><p className="panel-kicker">Registro manual de seguimiento</p><h2>Seguimiento de tardanza</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Cerrar seguimiento"><X size={19} /></button></div>
        <div className="drawer-content">
          <div className="lateness-student-summary"><div className="lateness-avatar">{studentName(student).split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div><div><strong>{studentName(student)}</strong><small>{sectionName(section)} · {formatDate(record.fecha)} · {formatArrivalTime(record.created_at)}</small></div></div>
          <h3 className="lateness-history-heading">Historial de tardanzas</h3>
          <ol className="lateness-history">{orderedHistory.map((item) => <li key={item.id}><strong>{formatDate(item.fecha)}</strong><span>{formatArrivalTime(item.created_at)}</span><StatusBadge value={item.seguimiento?.estado || 'pendiente'} /></li>)}</ol>
          <label className="lateness-form-field">Motivo<textarea name="motivo" rows="3" required disabled={!canWrite} value={motivo} onChange={(event) => setMotivo(event.target.value)} placeholder="Registra el motivo indicado..." /></label>
          <label className="lateness-form-field">Acuerdos tomados<textarea name="acuerdos" rows="4" required disabled={!canWrite} value={acuerdos} onChange={(event) => setAcuerdos(event.target.value)} placeholder="Describe los acuerdos de seguimiento..." /></label>
          <p className="lateness-manual-note">Este registro es manual y de uso interno. Guardarlo no contacta a tutores ni envía notificaciones.</p>
          {!canWrite && <p className="lateness-manual-note">Tienes acceso de consulta, pero no permiso para editar este seguimiento.</p>}
        </div>
        <div className="dialog-actions">
          <button type="button" className="secondary-button" onClick={onClose} disabled={saving}>Cerrar</button>
          {canWrite && <button type="submit" className="secondary-button" value="guardar" disabled={saving}>{saving ? 'Guardando…' : 'Guardar seguimiento'}</button>}
          {canWrite && <button type="submit" className="primary-button" value="atendido" disabled={saving}>{saving ? 'Guardando…' : 'Marcar como atendido'}</button>}
        </div>
      </form>
    </aside>
  </div>
}

function formatArrivalTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' })
}

function AttendanceSheet({ month, setMonth, center, sections, section, setSection, students, rows, loading, onPrint }) {
  const monthStart = new Date(`${month}-01T00:00:00Z`)
  const monthDays = Number.isNaN(monthStart.getTime())
    ? []
    : Array.from({ length: new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 0)).getUTCDate() }, (_, index) => {
      const date = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth(), index + 1))
      return date.toISOString().slice(0, 10)
    })
  const monthRows = rows.filter((row) => String(row.fecha).startsWith(month))
  const visibleStudents = students.filter((student) => !section || student.seccion_id === section)
  const visibleMonthRows = monthRows.filter((row) => !section || row.seccion_id === section)
  const legend = [['P', 'Presente'], ['A', 'Ausente'], ['T', 'Tardanza'], ['E', 'Excusa'], ['R', 'Retiro']]
  const summaryRows = [
    { label: 'Total presentes', states: ['presente'] },
    { label: 'Total ausentes', states: ['ausente', 'ausencia'] },
    { label: 'Tardanzas', states: ['tardanza', 'tarde', 'retraso'] },
    { label: 'Excusas', states: ['excusa', 'justificada', 'excusa justificada'] },
    { label: 'Retiros', states: ['retiro'] },
  ]
  const countForDate = (date, states) => visibleMonthRows.filter((row) =>
    row.fecha === date && states.includes(String(row.estado || '').toLowerCase()),
  ).length
  const countForMonth = (states) => visibleMonthRows.filter((row) => states.includes(String(row.estado || '').toLowerCase())).length
  return <section className="panel sheet-panel">
    <div className="panel-header sheet-header"><div><p className="panel-kicker">Control mensual</p><h2>Sábana mensual de asistencia</h2><span>{center?.nombre || 'Centro educativo'} · {center?.periodo_escolar || 'Ciclo no configurado'}</span></div>
      <div className="sheet-actions">
        <label className="filter-field"><span>Mes</span><input type="month" value={month} onChange={(event) => setMonth(event.target.value)} /></label>
        <label className="filter-field"><span>Sección</span><select value={section} onChange={(event) => setSection(event.target.value)}><option value="">Todas las secciones</option>{sections.map((item) => <option value={item.id} key={item.id}>{sectionName(item)}</option>)}</select></label>
        <button className="secondary-button print-button" onClick={onPrint}><Printer size={16} /> Imprimir</button>
      </div>
    </div>
    <div className="sheet-meta"><span><strong>Centro:</strong> {readable(center?.nombre)}</span><span><strong>Ciclo:</strong> {readable(center?.periodo_escolar)}</span><span><strong>Fecha de impresión:</strong> {formatDate(today())}</span></div>
    <div className="sheet-table-wrap"><table className="data-table sheet-table"><thead><tr><th>N.º</th><th>Estudiante</th><th>Grado / sección</th>{monthDays.map((date) => <th key={date}>{new Date(`${date}T00:00:00`).toLocaleDateString('es-DO', { day: '2-digit', weekday: 'short' })}</th>)}<th>Total</th></tr></thead>
      <tbody>{visibleStudents.map((student, index) => {
        const studentRows = visibleMonthRows.filter((record) => record.estudiante_id === student.id)
        return <tr key={student.id}><td>{student.numero_lista ?? index + 1}</td><td>{studentName(student)}</td><td>{sectionName(sections.find((item) => item.id === student.seccion_id))}</td>{monthDays.map((date) => {
          const status = studentRows.find((record) => record.fecha === date)?.estado
          return <td className="sheet-mark" key={date}>{status ? attendanceInitial(status) : ''}</td>
        })}<td>{studentRows.length}</td></tr>
      })}{!visibleStudents.length && <tr><td colSpan={monthDays.length + 4}><EmptyState loading={loading} message="No hay estudiantes disponibles para esta sábana." /></td></tr>}</tbody>
      <tfoot>{summaryRows.map((summary) => <tr key={summary.label}><th colSpan="3">{summary.label}</th>{monthDays.map((date) => <td key={date}>{countForDate(date, summary.states)}</td>)}<th>{countForMonth(summary.states)}</th></tr>)}</tfoot>
    </table></div>
    <div className="sheet-legend">{legend.map(([letter, label]) => <span key={letter}><b>{letter}</b> {label}</span>)}</div>
    <p className="schema-note">La sábana usa solo las fechas y estados guardados en asistencia; las celdas vacías no se interpretan como ausencias.</p>
  </section>
}

function attendanceInitial(value) {
  const key = value?.toLowerCase()
  return ({ presente: 'P', ausente: 'A', tardanza: 'T', tarde: 'T', excusa: 'E', retiro: 'R' })[key] || value?.slice(0, 1).toUpperCase()
}

function GradesPage({ loading, rows, students, search, setSearch, onSelect, onAudit }) {
  const columns = [
    { label: 'Estudiante', render: (row) => <strong className="person-name">{studentName(students.find((student) => student.id === row.estudiante_id))}</strong> },
    { key: 'periodo', label: 'Período' },
    { key: 'resultado_aprendizaje', label: 'Resultado de aprendizaje' },
    { label: 'Calificación', render: (row) => <strong className="grade-value">{readable(row.nota)}</strong> },
    { key: 'created_at', label: 'Registrada', render: (row) => formatDate(row.created_at) },
  ]
  return <><div className="module-tabs"><span className="active">Calificaciones por período</span><button onClick={onAudit}><History size={15} /> Historial de auditoría</button></div><RecordsPage title="Calificaciones" loading={loading} rows={rows} search={search} setSearch={setSearch} columns={columns} empty="No hay calificaciones registradas para estas secciones." onSelect={onSelect} /></>
}

function RequestsPage({ loading, rows, search, setSearch, onSelect }) {
  const columns = [
    { label: 'Estudiante', render: (row) => <strong className="person-name">{row.estudiante_nombre || 'Estudiante'}</strong> },
    { key: 'tipo_calificacion', label: 'Tipo' },
    { key: 'periodo', label: 'Período' },
    { label: 'Cambio propuesto', render: (row) => `${readable(row.valor_anterior)} → ${readable(row.valor_propuesto)}` },
    { key: 'estado', label: 'Estado', render: (row) => <StatusBadge value={row.estado} /> },
    { key: 'solicitado_en', label: 'Solicitada', render: (row) => formatDate(row.solicitado_en) },
  ]
  return <RecordsPage title="Solicitudes para Rectoría" loading={loading} rows={rows} search={search} setSearch={setSearch} columns={columns} empty="No hay solicitudes de rectificación en las secciones del centro." onSelect={onSelect} />
}

function IncidentsPage({ loading, rows, search, setSearch, onSelect }) {
  const typeLabels = {
    estudiante: 'Estudiante',
    personal: 'Personal',
    comunidad: 'Comunidad',
    infraestructura: 'Infraestructura',
  }
  const categoryLabels = {
    convivencia: 'Convivencia',
    salud: 'Salud',
    seguridad: 'Seguridad',
    infraestructura: 'Infraestructura',
    academica: 'Académica',
    otra: 'Otra',
  }
  const columns = [
    { key: 'fecha', label: 'Fecha', render: (row) => formatDate(row.fecha) },
    { key: 'categoria', label: 'Categoría', render: (row) => categoryLabels[row.categoria] || readable(row.categoria) },
    { key: 'descripcion', label: 'Descripción', render: (row) => <span className="incident-summary">{row.descripcion}</span> },
    { label: 'Afectado', render: (row) => row.estudiante_nombre || row.referencia_afectado || typeLabels[row.tipo_afectado] || '—' },
    { key: 'seccion_nombre', label: 'Sección' },
    { key: 'estado', label: 'Estado', render: (row) => <StatusBadge value={row.estado} /> },
    { label: 'Fotos', render: (row) => <span className="incident-evidence-count"><Camera size={13} /> {row.evidencias?.length || 0}</span> },
  ]
  return <>
    <p className="schema-note"><Shield size={15} /> Los reportes generales son visibles solo para dirección y administración. Los vinculados a una sección siguen los permisos autorizados de esa sección; las fotos son privadas.</p>
    <RecordsPage title="Reportes y seguimiento" loading={loading} rows={rows} search={search} setSearch={setSearch}
      columns={columns} empty="No hay incidencias registradas en este centro." onSelect={onSelect} />
  </>
}

function AcademicPage({ loading, rows, sections, students, tab, setTab, canViewCurriculum, canViewGrades, search, setSearch, onSelect }) {
  const columns = tab === 'asignaturas'
    ? [
      { label: 'Sección', render: (row) => sectionName(sections.find((section) => section.id === row.seccion_id)) },
      { key: 'codigo', label: 'Código' }, { key: 'nombre', label: 'Asignatura' }, { key: 'orden', label: 'Orden' },
    ]
    : tab === 'competencias'
    ? [
      { label: 'Sección', render: (row) => sectionName(sections.find((section) => section.id === row.seccion_id)) },
      { key: 'codigo', label: 'Código' }, { key: 'nombre', label: 'Competencia' },
      { key: 'asignatura_nombre', label: 'Asignatura' }, { key: 'orden', label: 'Orden' },
    ]
    : tab === 'especificacion'
      ? [
        { label: 'Sección', render: (row) => row.seccion_nombre || sectionName(sections.find((section) => section.id === row.seccion_id)) },
        { key: 'asignatura_nombre', label: 'Asignatura' }, { key: 'periodo', label: 'Período' },
        { key: 'contenidos', label: 'Contenidos aplicados' },
      ]
      : ['practica', 'experiencias'].includes(tab)
        ? [
          { key: 'fecha', label: 'Fecha', render: (row) => formatDate(row.fecha) },
          { key: 'titulo', label: 'Registro' },
          { label: 'Sección', render: (row) => row.seccion_nombre || sectionName(sections.find((section) => section.id === row.seccion_id)) },
          { key: 'asignatura_nombre', label: 'Asignatura' }, { key: 'periodo', label: 'Período' },
          { key: 'descripcion', label: 'Descripción' },
        ]
        : [
      { label: 'Estudiante', render: (row) => <strong className="person-name">{studentName(students.find((student) => student.id === row.estudiante_id))}</strong> },
      { label: 'Sección', render: (row) => sectionName(sections.find((section) => section.id === row.seccion_id)) },
      { key: 'competencia_nombre', label: 'Asignatura / competencia' },
      { key: 'periodo', label: 'Período' },
      { key: 'nota', label: 'Nota' },
      { key: 'recuperacion_pedagogica', label: 'Recuperación pedagógica' },
    ]
  return <>
    <div className="module-tabs">
      {canViewCurriculum && <button className={tab === 'asignaturas' ? 'active' : ''} onClick={() => setTab('asignaturas')}>Asignaturas</button>}
      {canViewCurriculum && <button className={tab === 'competencias' ? 'active' : ''} onClick={() => setTab('competencias')}>Competencias</button>}
      {canViewCurriculum && <button className={tab === 'especificacion' ? 'active' : ''} onClick={() => setTab('especificacion')}>Especificación por período</button>}
      {canViewGrades && <button className={tab === 'calificaciones' ? 'active' : ''} onClick={() => setTab('calificaciones')}>Calificaciones</button>}
      {canViewCurriculum && <button className={tab === 'practica' ? 'active' : ''} onClick={() => setTab('practica')}>Práctica docente</button>}
      {canViewCurriculum && <button className={tab === 'experiencias' ? 'active' : ''} onClick={() => setTab('experiencias')}>Registro de experiencia</button>}
    </div>
    {tab === 'asignaturas' && <p className="schema-note">Catálogo académico independiente por sección. Las competencias existentes no se vinculan automáticamente.</p>}
    {tab === 'calificaciones' && <p className="schema-note">Las notas se registran contra competencias del área académica y solo incluyen estudiantes del centro activo.</p>}
    <RecordsPage
      title={tab === 'asignaturas' ? 'Catálogo académico'
        : tab === 'competencias' ? 'Competencias académicas'
          : tab === 'especificacion' ? 'Especificación curricular aplicada por período'
            : tab === 'practica' ? 'Práctica docente académica'
              : tab === 'experiencias' ? 'Registro de experiencias académicas' : 'Calificaciones de rendimiento del componente académico'}
      loading={loading} rows={rows} search={search} setSearch={setSearch} columns={columns}
      empty={tab === 'asignaturas' ? 'No hay asignaturas académicas registradas para estas secciones.'
        : tab === 'competencias' ? 'No hay competencias académicas configuradas para estas secciones.'
          : tab === 'especificacion' ? 'No hay especificaciones curriculares aplicadas para estos períodos.'
            : ['practica', 'experiencias'].includes(tab) ? 'No hay registros para esta sección.'
              : 'No hay calificaciones académicas registradas para este centro.'}
      onSelect={onSelect} />
  </>
}

function TechnicalPage({ loading, rows, students, sections, tab, setTab, canViewCurriculum, canViewGrades, search, setSearch, onSelect }) {
  const columns = tab === 'asignaturas'
    ? [
      { label: 'Sección', render: (row) => sectionName(sections.find((section) => section.id === row.seccion_id)) },
      { key: 'codigo', label: 'Código' }, { key: 'nombre', label: 'Asignatura técnica' }, { key: 'orden', label: 'Orden' },
    ]
    : tab === 'resultados'
    ? [
      { label: 'Sección', render: (row) => sectionName(sections.find((section) => section.id === row.seccion_id)) },
      { key: 'codigo', label: 'Código' }, { key: 'nombre', label: 'Resultado de aprendizaje' },
      { key: 'asignatura_nombre', label: 'Asignatura técnica' },
      { key: 'peso', label: 'Ponderación' }, { key: 'orden', label: 'Orden' },
    ]
    : tab === 'especificacion'
      ? [
        { label: 'Sección', render: (row) => row.seccion_nombre || sectionName(sections.find((section) => section.id === row.seccion_id)) },
        { key: 'asignatura_nombre', label: 'Asignatura técnica' }, { key: 'periodo', label: 'Período' },
        { key: 'contenidos', label: 'Contenidos aplicados' },
      ]
      : ['practica', 'experiencias'].includes(tab)
        ? [
          { key: 'fecha', label: 'Fecha', render: (row) => formatDate(row.fecha) },
          { key: 'titulo', label: 'Registro' },
          { label: 'Sección', render: (row) => row.seccion_nombre || sectionName(sections.find((section) => section.id === row.seccion_id)) },
          { key: 'asignatura_nombre', label: 'Asignatura técnica' }, { key: 'periodo', label: 'Período' },
          { key: 'descripcion', label: 'Descripción' },
        ]
        : tab === 'actividades'
      ? [
        { key: 'resultado_nombre', label: 'Resultado de aprendizaje' },
        { label: 'Sección', render: (row) => sectionName(sections.find((section) => section.id === row.seccion_id)) },
        { key: 'codigo', label: 'Código' }, { key: 'nombre', label: 'Actividad' },
        { key: 'puntos_maximos', label: 'Puntos máximos' }, { key: 'orden', label: 'Orden' },
      ]
      : [
        { label: 'Estudiante', render: (row) => <strong className="person-name">{studentName(students.find((student) => student.id === row.estudiante_id))}</strong> },
        { label: 'Sección', render: (row) => sectionName(sections.find((section) => section.id === row.seccion_id)) },
        { key: 'resultado_nombre', label: 'Resultado de aprendizaje' },
        { key: 'actividad_codigo', label: 'Actividad' },
        { key: 'actividad_nombre', label: 'Descripción' },
        { label: 'Puntos', render: (row) => `${readable(row.puntos)} / ${readable(row.puntos_maximos)}` },
      ]
  return <>
    <div className="module-tabs">
      {canViewCurriculum && <button className={tab === 'asignaturas' ? 'active' : ''} onClick={() => setTab('asignaturas')}>Asignaturas técnicas</button>}
      {canViewCurriculum && <button className={tab === 'resultados' ? 'active' : ''} onClick={() => setTab('resultados')}>Módulos / resultados</button>}
      {canViewCurriculum && <button className={tab === 'actividades' ? 'active' : ''} onClick={() => setTab('actividades')}>Actividades</button>}
      {canViewCurriculum && <button className={tab === 'especificacion' ? 'active' : ''} onClick={() => setTab('especificacion')}>Especificación por período</button>}
      {canViewGrades && <button className={tab === 'calificaciones' ? 'active' : ''} onClick={() => setTab('calificaciones')}>Calificaciones técnicas</button>}
      {canViewCurriculum && <button className={tab === 'practica' ? 'active' : ''} onClick={() => setTab('practica')}>Práctica docente</button>}
      {canViewCurriculum && <button className={tab === 'experiencias' ? 'active' : ''} onClick={() => setTab('experiencias')}>Registro de experiencia</button>}
    </div>
    {tab === 'asignaturas' && <p className="schema-note">Catálogo técnico independiente por sección; separado de las asignaturas académicas.</p>}
    {tab === 'resultados' && <p className="schema-note">El módulo formativo se asigna en Centro educativo → Secciones. Aquí se configuran sus resultados de aprendizaje y después sus actividades.</p>}
    <RecordsPage
      title={tab === 'asignaturas' ? 'Catálogo técnico'
        : tab === 'resultados' ? 'Módulos formativos y resultados de aprendizaje'
          : tab === 'actividades' ? 'Actividades por resultado'
            : tab === 'especificacion' ? 'Especificación curricular técnica por período'
              : tab === 'practica' ? 'Práctica docente técnica'
                : tab === 'experiencias' ? 'Registro de experiencias técnicas' : 'Calificaciones de módulos formativos'}
      loading={loading} rows={rows} search={search} setSearch={setSearch} columns={columns}
      empty={tab === 'asignaturas' ? 'No hay asignaturas técnicas registradas para estas secciones.'
        : tab === 'resultados' ? 'No hay resultados de aprendizaje configurados para estas secciones.'
          : tab === 'actividades' ? 'No hay actividades registradas para los resultados técnicos de este centro.'
            : ['especificacion', 'practica', 'experiencias'].includes(tab) ? 'No hay registros para esta sección.'
              : 'No hay calificaciones técnicas registradas para este centro.'}
      onSelect={onSelect} />
  </>
}

function SpecialEvaluationsPage({ loading, rows, search, setSearch, onSelect }) {
  const columns = [
    { key: 'anio_escolar', label: 'Año escolar' },
    { key: 'tipo', label: 'Evaluación', render: (row) => row.tipo === 'completiva' ? 'Completiva' : 'Extraordinaria' },
    { key: 'area', label: 'Área', render: (row) => row.area === 'academica' ? 'Académica' : 'Técnica' },
    { key: 'estudiante_nombre', label: 'Estudiante' },
    { key: 'asignatura_nombre', label: 'Asignatura' },
    { key: 'fecha', label: 'Fecha', render: (row) => formatDate(row.fecha) },
    { key: 'asistencia', label: 'Asistencia', render: (row) => <StatusBadge value={row.asistencia} /> },
    { key: 'calificacion', label: 'Calificación' },
  ]
  return <RecordsPage title="Asistencia a evaluaciones completivas y extraordinarias"
    loading={loading} rows={rows} search={search} setSearch={setSearch} columns={columns}
    empty="No hay evaluaciones especiales registradas para este centro." onSelect={onSelect} />
}

function AuditPage({
  loading,
  center,
  centers,
  centerId,
  onSwitchCenter,
  profile,
  session,
  profileRoleLabel,
  canManageCenter,
  navigation: navGroups,
  onNavigate,
  onSignOut,
  rows,
  search,
  setSearch,
  theme,
  onToggleTheme,
}) {
  const [actionFilter, setActionFilter] = useState('')
  const [actorFilter, setActorFilter] = useState('')
  const [sectionFilter, setSectionFilter] = useState('')
  const [yearFilter, setYearFilter] = useState('')
  const actions = [...new Set(rows.map((row) => row.accion).filter(Boolean))].sort()
  const actors = [...new Set(rows.map((row) => row.actor_nombre).filter(Boolean))].sort()
  const sections = [...new Map(rows
    .filter((row) => row.seccion_id || row.seccion_etiqueta)
    .map((row) => [row.seccion_id || row.seccion_etiqueta, row.seccion_etiqueta || 'Sección'])).entries()]
  const years = [...new Set(rows.map((row) => row.creado_en?.slice(0, 4)).filter(Boolean))].sort().reverse()
  const visibleRows = rows.filter((row) =>
    (!search.trim() || [
      row.id,
      row.estudiante_nombre,
      row.seccion_etiqueta,
      row.modulo_formativo,
      row.accion,
      row.actor_nombre,
      readable(row.detalles),
    ].join(' ').toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))
      && (!actionFilter || row.accion === actionFilter)
      && (!actorFilter || row.actor_nombre === actorFilter)
      && (!sectionFilter || (row.seccion_id || row.seccion_etiqueta) === sectionFilter)
      && (!yearFilter || row.creado_en?.startsWith(yearFilter)),
  )
  const studentCount = new Set(rows.map((row) => row.estudiante_nombre?.trim()).filter(Boolean)).size
  const sectionCount = new Set(rows.map((row) => row.seccion_id || row.seccion_etiqueta).filter(Boolean)).size
  const actorCount = new Set(rows.map((row) => row.actor_nombre).filter(Boolean)).size
  const primaryItems = ['sections', 'students', 'attendance', 'academic', 'technical', 'audit', 'settings']
  const allItems = navGroups.flatMap((group) => group.items)
  const topItems = primaryItems.map((id) => allItems.find((item) => item.id === id)).filter(Boolean)
  const moreItems = allItems.filter((item) => !primaryItems.includes(item.id))

  function exportRows() {
    const columns = [
      ['ID', 'id'],
      ['Fecha', 'creado_en'],
      ['Estudiante', 'estudiante_nombre'],
      ['Sección', 'seccion_etiqueta'],
      ['Módulo', 'modulo_formativo'],
      ['Acción', 'accion'],
      ['Responsable', 'actor_nombre'],
      ['Detalles', 'detalles'],
    ]
    const escape = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`
    const csv = [
      columns.map(([label]) => escape(label)).join(','),
      ...visibleRows.map((row) => columns.map(([, key]) => escape(
        typeof row[key] === 'object' ? JSON.stringify(row[key]) : row[key],
      )).join(',')),
    ].join('\r\n')
    const file = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = `auditoria-${center?.codigo_institucional || 'centro'}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const columns = [
    { label: 'Evento / Fecha', render: (row) => <span className="audit-event-id"><strong>#{String(row.id || '').slice(0, 8).toUpperCase() || '—'}</strong><small>{formatDate(row.creado_en)}</small></span> },
    { key: 'estudiante_nombre', label: 'Estudiante', render: (row) => <span className="audit-person"><strong>{row.estudiante_nombre || '—'}</strong></span> },
    { label: 'Sección / módulo', render: (row) => <span className="audit-person"><strong>{row.seccion_etiqueta || '—'}</strong><small>{row.modulo_formativo || 'Sin módulo indicado'}</small></span> },
    { key: 'accion', label: 'Acción', render: (row) => <span className="audit-action">{readable(row.accion)}</span> },
    { key: 'actor_nombre', label: 'Responsable' },
    { key: 'detalles', label: 'Detalles', render: (row) => <span className="audit-details">{readable(row.detalles)}</span> },
  ]

  return <div className="audit-page">
    <header className="audit-topbar">
      <a className="audit-brand" href="#" onClick={(event) => event.preventDefault()}>
        <span><GraduationCap size={20} /></span>
        <span><strong>Registro Escolar</strong><small>Sistema de Gestión Académica</small></span>
      </a>
      <span className="audit-cycle"><i />CICLO LECTIVO {center?.periodo_escolar || 'NO CONFIGURADO'}</span>
      <nav className="audit-nav" aria-label="Navegación principal">
        {topItems.map(({ id, label }) => <button key={id} className={id === 'audit' ? 'active' : ''} onClick={() => onNavigate(id)}>{id === 'audit' ? 'Auditoría / Calificaciones' : label}</button>)}
        {moreItems.length > 0 && <details className="audit-more">
          <summary>Más <ChevronDown size={13} /></summary>
          <div>{moreItems.map(({ id, label }) => <button key={id} onClick={() => onNavigate(id)}>{label}</button>)}</div>
        </details>}
      </nav>
      <div className="audit-user-actions">
        {centers.length > 1 && <label className="audit-center-select" aria-label="Cambiar centro">
          <Building2 size={15} />
          <select value={centerId} onChange={(event) => onSwitchCenter(event.target.value)}>{centers.map((item) => <option value={item.id} key={item.id}>{item.nombre}</option>)}</select>
        </label>}
        <button
          type="button"
          className="audit-icon-button"
          aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
          onClick={onToggleTheme}
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        {canManageCenter && <button className="audit-icon-button" aria-label="Notificaciones" onClick={() => onNavigate('notifications')}><Bell size={18} /></button>}
        <div className="audit-user">
          <span>{(profile?.nombre || session?.user?.email || 'U').slice(0, 2).toUpperCase()}</span>
          <div><strong>{[profile?.nombre, profile?.apellidos].filter(Boolean).join(' ') || session?.user?.email}</strong><small>{profileRoleLabel}</small></div>
        </div>
        <button className="audit-signout" onClick={onSignOut}><LogOut size={15} /><span>Cerrar sesión</span></button>
      </div>
    </header>

    <div className="audit-content">
      <section className="audit-heading">
        <div>
          <span className="audit-eyebrow"><Shield size={14} />ESPACIO DE DIRECCIÓN · PERÍODO ACADÉMICO VIGENTE</span>
          <h1>Historial de Auditoría de Calificaciones</h1>
          <p>Trazabilidad y registro inmutable de rectificaciones de calificaciones bajo gobernanza escolar.</p>
        </div>
        <button className="audit-export" onClick={exportRows}><FileText size={16} />Exportar auditoría</button>
      </section>

      <section className="audit-metrics" aria-label="Resumen de auditoría">
        <AuditMetric icon={FileClock} label="Eventos auditados" value={rows.length} detail="Registros disponibles en el centro" />
        <AuditMetric icon={GraduationCap} label="Estudiantes afectados" value={studentCount} detail="Expedientes con eventos" />
        <AuditMetric icon={Layers} label="Secciones auditadas" value={sectionCount} detail="Secciones con actividad" />
        <AuditMetric icon={Users} label="Responsables" value={actorCount} detail="Actores con eventos registrados" />
      </section>

      <section className="audit-filters" aria-label="Filtros de auditoría">
        <div className="audit-filter-row">
          <label className="audit-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por estudiante, responsable, acción o ID..." /></label>
          <div className="audit-action-filters">
            <button className={!actionFilter ? 'active' : ''} aria-pressed={!actionFilter} onClick={() => setActionFilter('')}>Todos los eventos</button>
            {actions.slice(0, 3).map((action) => <button key={action} className={actionFilter === action ? 'active' : ''} aria-pressed={actionFilter === action} onClick={() => setActionFilter(action)}>{readable(action)}</button>)}
          </div>
        </div>
        <div className="audit-select-row">
          <label><span>Período</span><select value={yearFilter} onChange={(event) => setYearFilter(event.target.value)}><option value="">Todos los ciclos</option>{years.map((year) => <option value={year} key={year}>{year}</option>)}</select></label>
          <label><span>Responsable</span><select value={actorFilter} onChange={(event) => setActorFilter(event.target.value)}><option value="">Todos los responsables</option>{actors.map((actor) => <option value={actor} key={actor}>{actor}</option>)}</select></label>
          <label><span>Sección</span><select value={sectionFilter} onChange={(event) => setSectionFilter(event.target.value)}><option value="">Todas las secciones</option>{sections.map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select></label>
          <button className="audit-clear-filters" onClick={() => { setActionFilter(''); setActorFilter(''); setSectionFilter(''); setYearFilter(''); setSearch('') }}>Limpiar filtros</button>
        </div>
      </section>

      <section className="audit-table-panel">
        <div className="audit-table-heading"><div><h2>Registro Oficial de Calificaciones Auditadas</h2><p>{loading ? 'Cargando registros…' : `${visibleRows.length} eventos visibles de ${rows.length}`}</p></div><Shield size={18} /></div>
        <DataTable loading={loading} rows={visibleRows} columns={columns} empty="No hay eventos de auditoría para los filtros seleccionados." />
      </section>
    </div>
  </div>
}

function AuditMetric({ icon: Icon, label, value, detail }) {
  return <article className="audit-metric">
    <div><span>{label}</span><Icon size={19} /></div>
    <strong>{value}</strong>
    <small>{detail}</small>
  </article>
}

function PrintTable({ columns, rows, emptyText = 'No se registraron datos.' }) {
  return <div className="annual-print-table-wrap">
    <table className="data-table annual-print-table">
      <thead><tr>{columns.map((column) => <th key={column.label}>{column.label}</th>)}</tr></thead>
      <tbody>{rows.length
        ? rows.map((row, index) => <tr key={row.id || `${row.key || 'row'}-${index}`}>
          {columns.map((column) => <td key={column.label}>{column.render ? column.render(row) : readable(row[column.key])}</td>)}
        </tr>)
        : <tr><td colSpan={columns.length}>{emptyText}</td></tr>}
      </tbody>
    </table>
  </div>
}

function AnnualRegistryPrint({ center, sections, students, reportData, schoolYear, sectionId, resultCounts }) {
  const selectedSections = sections.filter((section) =>
    (!sectionId || section.id === sectionId)
      && (!section.anio_escolar || section.anio_escolar === schoolYear),
  )
  const sectionIds = new Set(selectedSections.map((section) => section.id))
  const studentIds = new Set(students.map((student) => student.id))
  const sectionById = new Map(sections.map((section) => [section.id, section]))
  const studentById = new Map(students.map((student) => [student.id, student]))
  const subjectById = new Map((reportData.subjects || []).map((subject) => [subject.id, subject]))
  const competencyById = new Map(reportData.academicCompetencies.map((item) => [item.id, item]))
  const outcomeById = new Map(reportData.technicalOutcomes.map((item) => [item.id, item]))
  const activityById = new Map(reportData.technicalActivities.map((item) => [item.id, item]))
  const attendanceRows = reportData.attendance.filter((record) =>
    sectionIds.has(record.seccion_id)
      && studentIds.has(record.estudiante_id)
      && studentById.get(record.estudiante_id)?.seccion_id === record.seccion_id,
  )
  const attendanceByStudent = summarizeAnnualAttendance(students, attendanceRows)
  const academicGradeRows = reportData.academicGrades
    .filter((record) => {
      const student = studentById.get(record.estudiante_id)
      const competency = competencyById.get(record.competencia_id)
      return studentIds.has(record.estudiante_id) && competency
        && student?.seccion_id === competency.seccion_id
    })
    .map((record) => {
      const competency = competencyById.get(record.competencia_id)
      return {
        ...record,
        estudiante_nombre: studentName(studentById.get(record.estudiante_id)),
        asignatura_nombre: subjectById.get(competency.asignatura_id)?.nombre || 'Sin asignatura vinculada',
        competencia_nombre: competency.nombre,
      }
    })
  const technicalGradeRows = reportData.technicalGrades
    .filter((record) => {
      const student = studentById.get(record.estudiante_id)
      const activity = activityById.get(record.actividad_id)
      const outcome = outcomeById.get(activity?.resultado_aprendizaje_id)
      return studentIds.has(record.estudiante_id) && activity
        && student?.seccion_id === outcome?.seccion_id
    })
    .map((record) => {
      const activity = activityById.get(record.actividad_id)
      const outcome = outcomeById.get(activity.resultado_aprendizaje_id)
      return {
        ...record,
        estudiante_nombre: studentName(studentById.get(record.estudiante_id)),
        seccion_nombre: sectionName(sectionById.get(outcome?.seccion_id)),
        modulo_formativo: sectionById.get(outcome?.seccion_id)?.modulo_formativo || '—',
        resultado_nombre: outcome?.nombre || 'Resultado',
        actividad_nombre: activity.nombre,
        puntos_maximos: activity.puntos_maximos,
      }
    })
  const technicalOutcomeRows = reportData.technicalOutcomes
    .filter((outcome) => sectionIds.has(outcome.seccion_id))
    .map((outcome) => ({
      ...outcome,
      seccion_nombre: sectionName(sectionById.get(outcome.seccion_id)),
      modulo_formativo: sectionById.get(outcome.seccion_id)?.modulo_formativo || '—',
      asignatura_nombre: subjectById.get(outcome.asignatura_id)?.nombre || '—',
      actividades: reportData.technicalActivities
        .filter((activity) => activity.resultado_aprendizaje_id === outcome.id)
        .map((activity) => `${activity.codigo || ''} ${activity.nombre}`.trim())
        .join('; '),
    }))
  const curriculumRows = reportData.specifications
    .filter((record) => sectionIds.has(record.seccion_id))
    .map((record) => ({
      ...record,
      seccion_nombre: sectionName(sectionById.get(record.seccion_id)),
      asignatura_nombre: subjectById.get(record.asignatura_id)?.nombre || 'Asignatura',
      area_nombre: record.area === 'academica' ? 'Académica' : 'Técnica',
    }))
  const specialEvaluationRows = reportData.specialEvaluations
    .filter((record) => record.anio_escolar === schoolYear && sectionIds.has(record.seccion_id) && studentIds.has(record.estudiante_id))
    .map((record) => ({
      ...record,
      estudiante_nombre: studentName(studentById.get(record.estudiante_id)),
      asignatura_nombre: subjectById.get(record.asignatura_id)?.nombre || '—',
      area_nombre: record.area === 'academica' ? 'Académica' : 'Técnica',
      tipo_nombre: record.tipo === 'completiva' ? 'Completiva' : 'Extraordinaria',
    }))
  const teachingRows = reportData.teachingRecords
    .filter((record) => sectionIds.has(record.seccion_id))
    .map((record) => ({
      ...record,
      seccion_nombre: sectionName(sectionById.get(record.seccion_id)),
      asignatura_nombre: subjectById.get(record.asignatura_id)?.nombre || 'Sin asignatura específica',
      area_nombre: record.area === 'academica' ? 'Académica' : 'Técnica',
      tipo_nombre: record.tipo === 'practica_docente' ? 'Práctica docente' : 'Experiencia',
    }))
  const genderCounts = new Map()
  for (const student of students) {
    const gender = student.genero || 'No especificado'
    genderCounts.set(gender, (genderCounts.get(gender) || 0) + 1)
  }
  const attendanceTotals = [...attendanceByStudent.values()].reduce((totals, summary) => {
    for (const state of ['presente', 'ausente', 'tardanza', 'excusa', 'retiro']) totals[state] += summary[state]
    totals.total += summary.total
    return totals
  }, { presente: 0, ausente: 0, tardanza: 0, excusa: 0, retiro: 0, total: 0 })
  const missingLabels = [...reportData.missing]
  if (!reportData.demographicsAvailable) missingLabels.unshift('datos personales ampliados de estudiantes')

  return <div className="annual-print-report">
    {missingLabels.length > 0 && <p className="annual-print-warning">
      Informe parcial: faltan {missingLabels.join(', ')}. Aplica la migración del registro curricular y vuelve a cargar el informe.
    </p>}
    <section className="annual-print-chapter annual-print-cover">
      <p className="panel-kicker">Registro escolar anual · Técnico profesional</p>
      <h2>{center?.nombre || 'Centro educativo'}</h2>
      <h3>Registro de cierre del año escolar {schoolYear || 'no configurado'}</h3>
      <div className="annual-print-meta">
        <span><strong>Código:</strong> {readable(center?.codigo_institucional)}</span>
        <span><strong>Distrito:</strong> {readable(center?.distrito)}</span>
        <span><strong>Dirección:</strong> {readable(center?.direccion_fisica)}</span>
        <span><strong>Teléfono:</strong> {readable(center?.telefono_oficial)}</span>
        <span><strong>Secciones:</strong> {selectedSections.map(sectionName).join(', ') || '—'}</span>
        <span><strong>Módulos formativos:</strong> {[...new Set(selectedSections.map((section) => section.modulo_formativo).filter(Boolean))].join(', ') || '—'}</span>
        <span><strong>Fecha de impresión:</strong> {formatDate(today())}</span>
      </div>
      <div className="annual-register-summary">
        <span>Matrícula: <strong>{students.length}</strong></span>
        <span>Aprobados: <strong>{resultCounts.aprobado || 0}</strong></span>
        <span>Repitentes: <strong>{resultCounts.repitente || 0}</strong></span>
        <span>Retiros: <strong>{resultCounts.retiro || 0}</strong></span>
        <span>Pendientes: <strong>{resultCounts.pendiente || 0}</strong></span>
      </div>
    </section>

    <section className="annual-print-chapter">
      <h3>1. Matrícula e identificación del estudiante</h3>
      <PrintTable columns={[
        { key: 'orden', label: 'N.º' },
        { key: 'matricula', label: 'Matrícula' },
        { label: 'Apellidos y nombres', render: (student) => studentName(student) },
        { key: 'genero', label: 'Género' },
        { key: 'fecha_nacimiento', label: 'Fecha de nacimiento', render: (student) => formatDate(student.fecha_nacimiento) },
        { key: 'lugar_nacimiento', label: 'Lugar de nacimiento' },
        { key: 'nacionalidad', label: 'Nacionalidad' },
        { key: 'seccion_nombre', label: 'Grado / sección' },
      ]} rows={students} emptyText="No hay estudiantes matriculados en los filtros seleccionados." />
      <h4>Datos familiares, domicilio y emergencia</h4>
      <PrintTable columns={[
        { label: 'Estudiante', render: (student) => studentName(student) },
        { key: 'domicilio', label: 'Domicilio' },
        { key: 'telefono_contacto', label: 'Teléfono del estudiante' },
        { key: 'contacto_tutor', label: 'Contacto del tutor' },
        { key: 'contacto_emergencia', label: 'Contacto de emergencia' },
        { key: 'parentesco_emergencia', label: 'Parentesco' },
      ]} rows={students} />
    </section>

    <section className="annual-print-chapter">
      <h3>2. Asistencia anual de la sección</h3>
      <p className="annual-print-note">P = presente · A = ausente · T = tardanza · E = excusa · R = retiro. El porcentaje usa únicamente los registros ingresados; los días sin captura no se cuentan como ausencias.</p>
      <PrintTable columns={[
        { key: 'orden', label: 'N.º' },
        { label: 'Estudiante', render: (student) => studentName(student) },
        { label: 'P', render: (student) => attendanceByStudent.get(student.id)?.presente || 0 },
        { label: 'A', render: (student) => attendanceByStudent.get(student.id)?.ausente || 0 },
        { label: 'T', render: (student) => attendanceByStudent.get(student.id)?.tardanza || 0 },
        { label: 'E', render: (student) => attendanceByStudent.get(student.id)?.excusa || 0 },
        { label: 'R', render: (student) => attendanceByStudent.get(student.id)?.retiro || 0 },
        { label: 'Registros', render: (student) => attendanceByStudent.get(student.id)?.total || 0 },
        { label: '% presente', render: (student) => {
          const value = attendanceByStudent.get(student.id)?.porcentaje
          return value === null || value === undefined ? '—' : `${value}%`
        } },
      ]} rows={students} />
    </section>

    <section className="annual-print-chapter">
      <h3>3. Calificaciones de rendimiento del componente académico</h3>
      <PrintTable columns={[
        { label: 'Estudiante', key: 'estudiante_nombre' },
        { label: 'Asignatura', key: 'asignatura_nombre' },
        { label: 'Competencia', key: 'competencia_nombre' },
        { label: 'Período', key: 'periodo' },
        { label: 'Calificación', key: 'nota' },
        { label: 'Recuperación pedagógica', key: 'recuperacion_pedagogica' },
      ]} rows={academicGradeRows} />
    </section>

    <section className="annual-print-chapter">
      <h3>4. Especificación curricular aplicada por período</h3>
      <PrintTable columns={[
        { label: 'Área', key: 'area_nombre' },
        { label: 'Sección', key: 'seccion_nombre' },
        { label: 'Asignatura', key: 'asignatura_nombre' },
        { label: 'Período', key: 'periodo' },
        { label: 'Contenidos', key: 'contenidos' },
        { label: 'Competencias / resultados', key: 'competencias_resultados' },
        { label: 'Estrategias', key: 'estrategias' },
        { label: 'Evidencias', key: 'evidencias' },
        { label: 'Observaciones', key: 'observaciones' },
      ]} rows={curriculumRows} />
    </section>

    <section className="annual-print-chapter">
      <h3>5. Asistencia a evaluaciones completivas y extraordinarias</h3>
      <PrintTable columns={[
        { label: 'Año escolar', key: 'anio_escolar' },
        { label: 'Estudiante', key: 'estudiante_nombre' },
        { label: 'Área', key: 'area_nombre' },
        { label: 'Asignatura', key: 'asignatura_nombre' },
        { label: 'Evaluación', key: 'tipo_nombre' },
        { label: 'Fecha', key: 'fecha', render: (record) => formatDate(record.fecha) },
        { label: 'Asistencia', key: 'asistencia' },
        { label: 'Calificación', key: 'calificacion' },
        { label: 'Observaciones', key: 'observaciones' },
      ]} rows={specialEvaluationRows} />
    </section>

    <section className="annual-print-chapter">
      <h3>6. Módulos formativos y calificaciones del componente técnico</h3>
      <h4>Resultados de aprendizaje y actividades configuradas</h4>
      <PrintTable columns={[
        { label: 'Sección', key: 'seccion_nombre' },
        { label: 'Módulo formativo', key: 'modulo_formativo' },
        { label: 'Asignatura técnica', key: 'asignatura_nombre' },
        { label: 'Resultado de aprendizaje', key: 'nombre' },
        { label: 'Actividades', key: 'actividades' },
      ]} rows={technicalOutcomeRows} />
      <h4>Calificaciones de actividades por estudiante</h4>
      <PrintTable columns={[
        { label: 'Sección', key: 'seccion_nombre' },
        { label: 'Módulo formativo', key: 'modulo_formativo' },
        { label: 'Resultado de aprendizaje', key: 'resultado_nombre' },
        { label: 'Actividad', key: 'actividad_nombre' },
        { label: 'Estudiante', key: 'estudiante_nombre' },
        { label: 'Puntos obtenidos', key: 'puntos' },
        { label: 'Puntos máximos', key: 'puntos_maximos' },
      ]} rows={technicalGradeRows} />
    </section>

    <section className="annual-print-chapter">
      <h3>7. Práctica docente y registro de experiencias</h3>
      <PrintTable columns={[
        { label: 'Área', key: 'area_nombre' },
        { label: 'Tipo', key: 'tipo_nombre' },
        { label: 'Sección', key: 'seccion_nombre' },
        { label: 'Asignatura', key: 'asignatura_nombre' },
        { label: 'Fecha', key: 'fecha', render: (record) => formatDate(record.fecha) },
        { label: 'Período', key: 'periodo' },
        { label: 'Título', key: 'titulo' },
        { label: 'Descripción', key: 'descripcion' },
        { label: 'Estrategias', key: 'estrategias' },
        { label: 'Evidencias', key: 'evidencias' },
        { label: 'Reflexión / seguimiento', key: 'reflexion' },
      ]} rows={teachingRows} />
    </section>

    <section className="annual-print-chapter">
      <h3>8. Estadísticas de fin de año escolar</h3>
      <PrintTable columns={[
        { label: 'Indicador', key: 'indicador' },
        { label: 'Cantidad', key: 'cantidad' },
      ]} rows={[
        { indicador: 'Matrícula', cantidad: students.length },
        { indicador: 'Aprobados', cantidad: resultCounts.aprobado || 0 },
        { indicador: 'Repitentes', cantidad: resultCounts.repitente || 0 },
        { indicador: 'Retiros', cantidad: resultCounts.retiro || 0 },
        { indicador: 'Resultados pendientes', cantidad: resultCounts.pendiente || 0 },
        ...[...genderCounts].map(([gender, count]) => ({ indicador: `Género: ${gender}`, cantidad: count })),
        ...Object.entries(attendanceTotals).map(([state, count]) => ({
          indicador: state === 'total' ? 'Registros de asistencia' : `Asistencia: ${statusLabels[state]}`,
          cantidad: count,
        })),
        { indicador: 'Presencia sobre registros capturados', cantidad: attendanceTotals.total
          ? `${Math.round((attendanceTotals.presente / attendanceTotals.total) * 10000) / 100}%`
          : 'Sin datos suficientes' },
        { indicador: 'Evaluaciones completivas registradas', cantidad: specialEvaluationRows.filter((item) => item.tipo === 'completiva').length },
        { indicador: 'Evaluaciones extraordinarias registradas', cantidad: specialEvaluationRows.filter((item) => item.tipo === 'extraordinaria').length },
      ]} />
      <div className="annual-register-signatures">
        <span>Firma del docente guía</span><span>Firma de dirección</span><span>Sello del centro</span>
      </div>
    </section>
  </div>
}

function AnnualPage({ center, sections, students, rows, reportData, loading, canManageCenter, view, setView, search, setSearch, onSelect }) {
  const schoolYears = [...new Set([
    center?.periodo_escolar,
    ...sections.map((section) => section.anio_escolar),
    ...rows.map((row) => row.anio_escolar),
  ].filter(Boolean))]
  const [selectedYear, setSelectedYear] = useState('')
  const [selectedSection, setSelectedSection] = useState('')
  const schoolYear = schoolYears.includes(selectedYear)
    ? selectedYear
    : schoolYears.includes(center?.periodo_escolar)
      ? center.periodo_escolar
      : schoolYears[0] || ''
  const visibleSections = sections.filter((section) => !section.anio_escolar || section.anio_escolar === schoolYear)
  const sectionId = visibleSections.some((section) => section.id === selectedSection) ? selectedSection : ''
  const registerRows = buildAnnualRegisterRows({
    students,
    sections,
    closures: rows,
    schoolYear,
    sectionId,
  })
  const resultCounts = registerRows.reduce((counts, student) => {
    const result = student.resultado || 'pendiente'
    counts[result] = (counts[result] || 0) + 1
    return counts
  }, {})
  const groups = new Map()
  for (const student of registerRows) {
    const label = student.genero || 'No especificado'
    groups.set(label, (groups.get(label) || 0) + 1)
  }
  const resolvedCount = registerRows.length - (resultCounts.pendiente || 0)
  return <section className={`panel annual-panel ${view === 'registro' ? 'annual-panel-print' : ''}`}>
    <div className="panel-header"><div><p className="panel-kicker">Cierre escolar</p><h2>Estadísticas de fin de año escolar</h2></div></div>
    <div className="module-tabs">
      <button className={view === 'resumen' ? 'active' : ''} onClick={() => setView('resumen')}>Estadísticas</button>
      {canManageCenter && <button className={view === 'resultados' ? 'active' : ''} onClick={() => setView('resultados')}>Resultados registrados</button>}
      {canManageCenter && <button className={view === 'registro' ? 'active' : ''} onClick={() => setView('registro')}>Registro imprimible</button>}
      <button className={view === 'limitaciones' ? 'active' : ''} onClick={() => setView('limitaciones')}>Campos faltantes</button>
    </div>
    {view === 'resumen'
      ? <>
        <div className="annual-stats-filter">
          <label className="filter-field"><span>Año escolar</span>
            <select value={schoolYear} onChange={(event) => setSelectedYear(event.target.value)}>
              {!schoolYears.length && <option value="">Sin año escolar</option>}
              {schoolYears.map((year) => <option value={year} key={year}>{year}</option>)}
            </select>
          </label>
        </div>
        <div className="annual-stat-grid">
          <div><span>Matrícula del año</span><strong>{registerRows.length}</strong></div>
          <div><span>Resultados registrados</span><strong>{resolvedCount}</strong></div>
          <div><span>Aprobados</span><strong>{resultCounts.aprobado || 0}</strong></div>
          <div><span>Repitentes</span><strong>{resultCounts.repitente || 0}</strong></div>
          <div><span>Retiros</span><strong>{resultCounts.retiro || 0}</strong></div>
          <div><span>Pendientes de cierre</span><strong>{resultCounts.pendiente || 0}</strong></div>
        </div>
        <p className="annual-register-subheading">Matrícula por género · {schoolYear || 'Año escolar no configurado'}</p>
        <div className="annual-groups">{[...groups].map(([label, count]) => <div key={label}><span>{label}</span><strong>{count}</strong></div>)}</div>
      </>
      : view === 'resultados' && canManageCenter
        ? <RecordsPage title="Resultados de cierre por estudiante" loading={loading} rows={rows}
          search={search} setSearch={setSearch}
          columns={[
            { key: 'anio_escolar', label: 'Año escolar' },
            { key: 'estudiante_nombre', label: 'Estudiante' },
            { key: 'seccion_nombre', label: 'Sección' },
            { key: 'resultado', label: 'Resultado', render: (row) => <StatusBadge value={row.resultado} /> },
            { key: 'observaciones', label: 'Observaciones' },
            { key: 'registrado_en', label: 'Registrado', render: (row) => formatDate(row.registrado_en) },
          ]}
          empty="No hay resultados anuales registrados para este centro." onSelect={onSelect} />
        : view === 'registro' && canManageCenter
          ? <section className="annual-register">
            <div className="annual-register-heading">
              <div>
                <p className="panel-kicker">Registro de fin de año</p>
                <h2>{center?.nombre || 'Centro educativo'}</h2>
                <p>{center?.codigo_institucional ? `Código institucional: ${center.codigo_institucional} · ` : ''}{center?.distrito ? `Distrito: ${center.distrito}` : ''}</p>
              </div>
              <button className="secondary-button print-button" onClick={() => window.print()} disabled={loading}>
                <Printer size={16} />{loading ? 'Cargando informe…' : 'Imprimir registro'}
              </button>
            </div>
            <div className="annual-register-filters">
              <label className="filter-field"><span>Año escolar</span>
                <select value={schoolYear} onChange={(event) => setSelectedYear(event.target.value)}>
                  {!schoolYears.length && <option value="">Sin año escolar</option>}
                  {schoolYears.map((year) => <option value={year} key={year}>{year}</option>)}
                </select>
              </label>
              <label className="filter-field"><span>Sección</span>
                <select value={sectionId} onChange={(event) => setSelectedSection(event.target.value)}>
                  <option value="">Todas las secciones</option>
                  {visibleSections.map((section) => <option value={section.id} key={section.id}>{sectionName(section)}</option>)}
                </select>
              </label>
              <span className="annual-register-date">Impreso el {formatDate(today())}</span>
            </div>
            <AnnualRegistryPrint
              center={center}
              sections={sections}
              students={registerRows}
              reportData={reportData}
              schoolYear={schoolYear}
              sectionId={sectionId}
              resultCounts={resultCounts}
            />
          </section>
        : <div className="schema-note large"><AlertCircle size={18} /> El registro imprimible reúne los datos disponibles y señala las migraciones pendientes. El sistema no calcula promociones ni asigna resultados; la distribución estadística por edad todavía no está implementada, aunque la ficha ya permite registrar la fecha de nacimiento.</div>}
    <p className="schema-note">Los resultados se guardan por estudiante y año escolar. El sistema no decide la promoción automática.</p>
  </section>
}

function NotificationsPage({ loading, rows, canManageCenter, saving, onMarkRead, onSendPending }) {
  const pendingCount = rows.filter((row) => row.email_estado === 'pendiente').length
  return <section className="panel notifications-panel">
    <div className="panel-header">
      <div><p className="panel-kicker">Avisos del centro</p><h2>Notificaciones</h2></div>
      {canManageCenter && <button className="secondary-button" onClick={onSendPending} disabled={saving}>
        <Bell size={15} />{saving ? 'Enviando…' : `Procesar correos pendientes (${pendingCount} visibles)`}
      </button>}
    </div>
    {loading
      ? <EmptyState loading message="" />
      : rows.length
        ? <div className="notification-list">{rows.map((row) => <article className={`notification-item ${row.leida_en ? 'read' : ''}`} key={row.id}>
          <div className="notification-copy">
            <div className="notification-title"><strong>{row.titulo}</strong><span>{formatDate(row.creado_en)}</span></div>
            <p>{row.mensaje}</p>
            <small>Correo: {readable(row.email_estado)}</small>
          </div>
          {!row.leida_en && <button className="secondary-button" onClick={() => onMarkRead([row.id])} disabled={saving}>Marcar leída</button>}
        </article>)}</div>
        : <EmptyState message="No hay notificaciones para este centro." />}
    <p className="schema-note">Los avisos se generan al registrar solicitudes académicas e incidencias. El correo se envía de forma segura mediante Resend.</p>
  </section>
}

function SettingsPage({ tab, setTab, center, rows, members, loading, canManageCenter, search, setSearch, onSelect, onSelectMember, onEditCenter, onEditRole }) {
  const tabs = [
    ['centro', 'Centro educativo', Building2],
    ['roles', 'Roles y permisos', Shield],
    ['assignments', 'Puestos del personal', UserRoundCog],
    ['coordinators', 'Coordinadores', Users],
    ['billing', 'Facturación', CreditCard],
    ['audit', 'Auditoría de miembros', History],
    ['access', 'Auditoría de plataforma', SlidersHorizontal],
  ]
  const visibleTabs = tabs.filter(([id]) => id === 'centro' || canManageCenter)
  const activeTab = canManageCenter ? tab : 'centro'
  if (activeTab === 'centro') return <>
    <div className="module-tabs">{visibleTabs.map(([id, label, Icon]) => <button className={activeTab === id ? 'active' : ''} key={id} onClick={() => setTab(id)}><Icon size={15} /> {label}</button>)}</div>
    <CenterSettings center={center} canManageCenter={canManageCenter} onEdit={onEditCenter} />
  </>
  const memberSearchTabs = ['roles', 'assignments', 'coordinators']
  const searchTerm = normalizeSearchText(search.trim())
  const matchingMembers = memberSearchTabs.includes(activeTab) && searchTerm
    ? members.filter((member) => [
      member.nombre_completo,
      member.user_id,
      member.rol_perfil,
      ...(member.roles || []),
    ].some((value) => normalizeSearchText(value).includes(searchTerm)))
    : []
  const columns = activeTab === 'roles'
    ? [{ key: 'nombre', label: 'Puesto / categoría' }, { key: 'descripcion', label: 'Descripción' }, { label: 'Privilegios', render: (row) => row.permisos?.length || 0 }, { key: 'creado_en', label: 'Creado', render: (row) => formatDate(row.creado_en) }]
    : activeTab === 'assignments'
      ? [{ key: 'nombre_completo', label: 'Personal' }, { key: 'rol_nombre', label: 'Puesto / categoría' }, { key: 'alcance', label: 'Alcance' }, { key: 'asignado_en', label: 'Asignado', render: (row) => formatDate(row.asignado_en) }]
      : activeTab === 'coordinators'
      ? [{ key: 'nombre_completo', label: 'Personal' }, { key: 'area', label: 'Área' }, { key: 'asignado_en', label: 'Asignado', render: (row) => formatDate(row.asignado_en) }]
    : activeTab === 'billing'
      ? invoiceColumns()
      : activeTab === 'audit'
        ? [{ key: 'ocurrido_en', label: 'Fecha', render: (row) => formatDate(row.ocurrido_en) }, { key: 'accion', label: 'Acción' }, { key: 'target_user_id', label: 'Usuario afectado' }, { key: 'actor_id', label: 'Realizado por' }]
        : [{ key: 'ocurrido_en', label: 'Fecha', render: (row) => formatDate(row.ocurrido_en) }, { key: 'entidad', label: 'Entidad' }, { key: 'accion', label: 'Acción' }, { key: 'detalles', label: 'Detalles' }]
  return <>
    <div className="module-tabs">{visibleTabs.map(([id, label, Icon]) => <button className={activeTab === id ? 'active' : ''} key={id} onClick={() => setTab(id)}><Icon size={15} /> {label}</button>)}</div>
    {activeTab === 'roles' && <div className="schema-note">Busca puestos personalizados y miembros del centro por nombre o rol. Al seleccionar una persona puedes administrar sus roles.</div>}
    {activeTab === 'assignments' && <div className="schema-note">Esta lista muestra puestos personalizados asignados. Busca también miembros por nombre o rol del centro para abrir su ficha.</div>}
    {activeTab === 'coordinators' && <div className="schema-note">La lista muestra coordinaciones ya asignadas. Busca miembros por nombre o rol para abrir su ficha; usa “Asignar coordinador” para registrar una coordinación.</div>}
    <RecordsPage title={tabs.find(([id]) => id === activeTab)?.[1] || 'Configuración'} loading={loading} rows={rows} search={search} setSearch={setSearch} columns={columns}
      searchPlaceholder={memberSearchTabs.includes(activeTab) ? 'Buscar registros o personal por nombre o rol' : undefined}
      extraContent={memberSearchTabs.includes(activeTab) && searchTerm ? <>
        <div className="panel-header table-header"><div><p className="panel-kicker">Directorio</p><h2>Personal coincidente</h2></div></div>
        <DataTable loading={loading} rows={matchingMembers} columns={[
          { label: 'Miembro', render: (row) => <strong className="person-name">{row.nombre_completo}</strong> },
          { key: 'rol', label: 'Roles del centro' },
          { key: 'rol_perfil', label: 'Rol de perfil' },
        ]} empty="No hay miembros que coincidan por nombre o rol." onSelect={onSelectMember} />
      </> : null}
      empty={activeTab === 'roles'
        ? search.trim() ? 'No se encontraron puestos personalizados con este término.' : 'No hay puestos o categorías creados.'
        : activeTab === 'assignments' ? search.trim() ? 'No hay puestos personalizados asignados que coincidan.' : 'No hay puestos asignados al personal.'
          : activeTab === 'coordinators' ? search.trim() ? 'No hay coordinaciones que coincidan.' : 'No hay coordinadores asignados a este centro.'
            : 'No hay registros para mostrar.'}
      onSelect={activeTab === 'roles' ? onEditRole : onSelect} />
  </>
}

function CenterSettings({ center, canManageCenter, onEdit }) {
  const items = [
    ['Nombre oficial', center?.nombre], ['Código institucional', center?.codigo_institucional],
    ['Distrito', center?.distrito], ['Año lectivo', center?.periodo_escolar],
    ['Teléfono oficial', center?.telefono_oficial], ['Dirección física', center?.direccion_fisica],
  ]
  return <section className="settings-card panel">
    <div className="panel-header"><div><p className="panel-kicker">Datos institucionales</p><h2>Configuración del centro</h2></div>{canManageCenter && <button className="secondary-button" onClick={onEdit}><Settings size={15} /> Editar datos</button>}</div>
    <div className="settings-grid">{items.map(([label, value]) => <div key={label}><span>{label}</span><strong>{readable(value)}</strong></div>)}</div>
    <div className="schema-note"><Shield size={15} /> {canManageCenter ? 'Solo administración y dirección pueden modificar estos datos.' : 'La configuración se muestra en modo de lectura; solicita privilegios de administración para modificarla.'}</div>
  </section>
}

function SubscriptionPage({ loading, center, record, rows, search, setSearch, canManageCenter, onSelect }) {
  const subscription = record
  return <>
    <section className="subscription-card panel">
      <div className="panel-header"><div><p className="panel-kicker">Centro activo</p><h2>{center?.nombre || 'Centro educativo'}</h2></div><span className="status-badge">{readable(subscription?.estado || 'Sin suscripción')}</span></div>
      {subscription ? <div className="settings-grid">
        <div><span>Plan</span><strong>{readable(subscription.plan)}</strong></div><div><span>Vigencia</span><strong>{formatDate(subscription.vigente_desde)} – {formatDate(subscription.vigente_hasta)}</strong></div>
        <div><span>Cupo de matrículas</span><strong>{readable(subscription.cupo_matriculas)}</strong></div><div><span>Monto mensual</span><strong>{subscription.moneda || ''} {readable(subscription.monto_mensual)}</strong></div>
        <div><span>Contacto de facturación</span><strong>{readable(subscription.contacto_facturacion)}</strong></div><div><span>Notas</span><strong>{readable(subscription.notas)}</strong></div>
      </div> : <EmptyState loading={loading} message="No hay suscripción asociada al centro activo." />}
    </section>
    <RecordsPage title="Facturas del centro" loading={loading} rows={rows} search={search} setSearch={setSearch}
      columns={invoiceColumns()} empty="No hay facturas visibles para este centro." onSelect={onSelect} />
    <p className="schema-note">{canManageCenter
      ? 'La facturación es manual; registra el pago únicamente después de verificarlo fuera de la aplicación.'
      : 'La facturación es visible solo para administración y dirección.'}</p>
  </>
}

function invoiceColumns() {
  return [
    { key: 'referencia', label: 'Referencia' }, { key: 'periodo', label: 'Período' },
    { key: 'emitida_en', label: 'Emitida', render: (row) => formatDate(row.emitida_en) },
    { key: 'vence_en', label: 'Vence', render: (row) => formatDate(row.vence_en) },
    { label: 'Monto', render: (row) => `${row.moneda || ''} ${readable(row.monto)}` },
    { key: 'estado', label: 'Estado', render: (row) => <StatusBadge value={row.estado} /> },
  ]
}

function ProfilePage({ profile, session, membership, profileRoleLabel }) {
  return <section className="profile-card panel">
    <div className="profile-avatar">{(profile?.nombre || session.user.email || 'U').slice(0, 2).toUpperCase()}</div>
    <div><p className="panel-kicker">Perfil autenticado</p><h2>{[profile?.nombre, profile?.apellidos].filter(Boolean).join(' ') || 'Usuario'}</h2><p>{session.user.email}</p></div>
    <div className="settings-grid"><div><span>Rol del perfil</span><strong>{readable(profileRoleLabel)}</strong></div><div><span>Rol en el centro</span><strong>{readable(membership?.rol_usuario)}</strong></div><div><span>Centro activo</span><strong>{readable(membership?.nombre)}</strong></div><div><span>Autenticación</span><strong>Supabase Auth</strong></div></div>
  </section>
}

function HelpPage() {
  return <section className="panel help-grid">
    <article><CircleHelp size={20} /><h2>Navegación</h2><p>Utiliza el menú lateral para acceder a las áreas académicas, administrativas y técnicas. En pantallas pequeñas, abre el menú con el botón ☰.</p></article>
    <article><Shield size={20} /><h2>Permisos y privacidad</h2><p>Las consultas se limitan al centro autorizado y Supabase Row Level Security sigue aplicando en cada operación.</p></article>
    <article><DatabaseNotice /><h2>Datos disponibles</h2><p>Las pantallas muestran solo columnas y entidades que existen en el esquema conectado. Si falta un módulo, no se crean datos ficticios.</p></article>
  </section>
}

function DatabaseNotice() { return <Settings size={20} /> }

function SearchBox({ value, onChange, placeholder = 'Buscar en esta sección' }) {
  return <label className="search-box"><Search size={16} /><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /><kbd>/</kbd></label>
}

function DataTable({ loading, rows, columns, empty, onSelect }) {
  const [page, setPage] = useState(0)
  const pageSize = 50
  const pageCount = Math.ceil(rows.length / pageSize)
  const activePage = Math.min(page, Math.max(pageCount - 1, 0))
  const visibleRows = rows.slice(activePage * pageSize, (activePage + 1) * pageSize)
  return <div className="table-wrap">
    <table className="data-table">
      <thead><tr>{columns.map((column, index) => <th key={column.key || column.label || index}>{column.label}</th>)}{onSelect && <th className="action-heading">Detalle</th>}</tr></thead>
      <tbody>
        {visibleRows.map((row, rowIndex) => <tr key={row.id || row.user_id || activePage * pageSize + rowIndex} onClick={onSelect ? () => onSelect(row) : undefined} className={onSelect ? 'clickable-row' : ''}>
          {columns.map((column, index) => <td key={column.key || column.label || index}>{column.render ? column.render(row) : readable(row[column.key])}</td>)}
          {onSelect && <td className="action-cell"><ChevronRight size={16} /></td>}
        </tr>)}
        {!rows.length && <tr><td colSpan={columns.length + (onSelect ? 1 : 0)}><EmptyState loading={loading} message={empty} /></td></tr>}
      </tbody>
    </table>
    {rows.length > 0 && <div className="table-pagination">
      <span>{activePage * pageSize + 1}–{Math.min((activePage + 1) * pageSize, rows.length)} de {rows.length}</span>
      {pageCount > 1 && <div>
        <button type="button" className="secondary-button" onClick={() => setPage(activePage - 1)} disabled={activePage === 0}>Anterior</button>
        <span>Página {activePage + 1} de {pageCount}</span>
        <button type="button" className="secondary-button" onClick={() => setPage(activePage + 1)} disabled={activePage >= pageCount - 1}>Siguiente</button>
      </div>}
    </div>}
  </div>
}

function EmptyState({ loading, message }) {
  return <div className="empty-state">{loading ? <span className="loading-dot" /> : <FileText size={19} />}<span>{loading ? 'Cargando datos…' : message}</span></div>
}

function StatusBadge({ value }) {
  const status = String(value || '').toLowerCase()
  const tone = ['presente', 'resuelto', 'aprobada', 'aprobado', 'pagada', 'activo'].includes(status)
    ? 'success'
    : ['ausente', 'rechazada', 'rechazado', 'vencida', 'inactivo'].includes(status)
      ? 'danger'
      : ['tardanza', 'tarde', 'pendiente', 'en_proceso'].includes(status)
        ? 'warning'
        : 'neutral'
  return <span className={`status-badge ${tone}`}>{readable(value)}</span>
}

function teamColumns() {
  return [
    { label: 'Miembro', render: (row) => <strong className="person-name">{row.nombre_completo}</strong> },
    { key: 'rol', label: 'Rol en el centro' },
    { key: 'rol_perfil', label: 'Rol de perfil' },
    { key: 'assigned_at', label: 'Asignado', render: (row) => formatDate(row.assigned_at) },
  ]
}

function RecordDrawer({ record, page, students, sections, onClose, onEdit, onResolve, onRemove, saving, onOpenAttendance, evidenceUrls, evidenceError, canEdit, canDelete, canManageCenter, canManageMemberRoles, memberRoleOptions, administratorCount, onChangeMemberRole, onInviteStudent }) {
  const type = record.__type
  if (type === 'student') return <Drawer title={studentName(record)} onClose={onClose}>
    <div className="drawer-identity"><div className="profile-avatar">{studentName(record).slice(0, 2).toUpperCase()}</div><div><strong>{studentName(record)}</strong><span>Matrícula {readable(record.matricula)}</span></div></div>
    <DetailRows items={[
      ['Sección', sectionName(sections.find((section) => section.id === record.seccion_id))],
      ['Número de lista', record.numero_lista], ['Género', record.genero],
      ['Correo institucional', record.correo_institucional],
      ...(canManageCenter ? [['Acceso al portal', record.portal_vinculado === true
        ? 'Cuenta vinculada'
        : record.portal_vinculado === false ? 'Sin vincular' : 'No disponible']] : []),
      ['Fecha de nacimiento', formatDate(record.fecha_nacimiento)],
      ['Lugar de nacimiento', record.lugar_nacimiento], ['Nacionalidad', record.nacionalidad],
      ['Domicilio', record.domicilio], ['Teléfono del estudiante', record.telefono_contacto],
      ['Contacto del tutor', record.contacto_tutor], ['Notas', record.notas],
      ['Contacto de emergencia', record.contacto_emergencia],
      ['Parentesco del contacto', record.parentesco_emergencia],
      ['Fecha de registro', formatDate(record.created_at)],
    ]} />
    {record.demographicsAvailable === false && <div className="schema-note">Aplica la migración del registro curricular para guardar los datos personales ampliados.</div>}
    {canManageCenter && <button className="secondary-button drawer-action" disabled={saving || !record.correo_institucional || record.portal_vinculado}
      onClick={() => onInviteStudent(record)}><Mail size={16} />{record.portal_vinculado ? 'Portal vinculado' : 'Invitar al portal estudiantil'}</button>}
    {canManageCenter && !record.correo_institucional && <p className="schema-note">Registra primero el correo institucional en la ficha para habilitar el acceso.</p>}
    {canEdit && <button className="primary-button drawer-action" onClick={() => onEdit(record)}>Editar ficha</button>}
    {canManageCenter && <button className="secondary-button drawer-action" disabled={saving}
      onClick={() => onRemove(record)}><Trash2 size={16} />Eliminar inscripción errónea</button>}
  </Drawer>

  if (type === 'section') {
    const roster = students.filter((student) => student.seccion_id === record.id)
    return <Drawer title={`Sección ${sectionName(record)}`} onClose={onClose}>
      <DetailRows items={[
        ['Centro', record.centro], ['Año escolar', record.anio_escolar], ['Grado', record.grado],
        ['Módulo formativo', record.modulo_formativo], ['Estudiantes', roster.length],
        ['Docente ID', record.docente_id],
      ]} />
      <h3 className="drawer-section-title">Lista de estudiantes</h3>
      {roster.map((student) => <div className="drawer-list-row" key={student.id}><span>{student.numero_lista ?? '—'}</span><strong>{studentName(student)}</strong><small>{student.matricula || 'Sin matrícula'}</small></div>)}
      {!roster.length && <EmptyState message="No hay estudiantes asignados." />}
    </Drawer>
  }

  if (type === 'attendance') return <Drawer title="Registro de asistencia" onClose={onClose}>
    <DetailRows items={[
      ['Estudiante', studentName(students.find((student) => student.id === record.estudiante_id))],
      ['Fecha', formatDate(record.fecha)], ['Estado', readable(record.estado)],
      ['Observación', record.observacion], ['Hora de llegada', 'No disponible en el esquema'],
      ['Minutos de retraso', 'No disponible en el esquema'],
    ]} />
    {canEdit && <button className="primary-button drawer-action" onClick={() => onEdit(record)}>Editar estado / observación</button>}
    <button className="secondary-button drawer-action" onClick={onOpenAttendance}>Volver a asistencia</button>
  </Drawer>

  if (type === 'annualResult') return <Drawer title="Resultado anual" onClose={onClose}>
    <DetailRows items={[
      ['Estudiante', record.estudiante_nombre],
      ['Sección registrada', record.seccion_nombre],
      ['Año escolar', record.anio_escolar],
      ['Resultado', record.resultado],
      ['Observaciones', record.observaciones],
      ['Registrado', formatDate(record.registrado_en)],
    ]} />
    {canEdit && <button className="primary-button drawer-action" onClick={() => onEdit(record)}>Editar resultado</button>}
  </Drawer>

  if (type === 'invoice') return <Drawer title={`Factura ${record.referencia || ''}`} onClose={onClose}>
    <DetailRows items={[
      ['Período', record.periodo], ['Fecha de emisión', formatDate(record.emitida_en)],
      ['Fecha de vencimiento', formatDate(record.vence_en)],
      ['Monto', `${record.moneda || ''} ${readable(record.monto)}`],
      ['Estado', record.estado], ['Fecha de pago', formatDate(record.pagada_en)],
      ['Referencia de pago', record.referencia_pago], ['Notas', record.notas],
    ]} />
    {canEdit && <button className="primary-button drawer-action" onClick={() => onEdit(record)}>Editar factura</button>}
  </Drawer>

  if (type === 'incident') return <Drawer title="Detalle de incidencia" onClose={onClose}>
    <DetailRows items={[
      ['Fecha', formatDate(record.fecha)],
      ['Estado', readable(record.estado)],
      ['Categoría', record.categoria],
      ['Tipo de afectado', record.tipo_afectado],
      ['Persona o lugar', record.referencia_afectado],
      ['Sección', record.seccion_nombre],
      ['Estudiante', record.estudiante_nombre],
      ['Descripción', record.descripcion],
      ['Acciones tomadas', record.acciones_tomadas],
      ['Seguimiento', record.seguimiento],
      ['Aviso redactado para el estudiante', record.mensaje_estudiante],
      ['Registrada', formatDate(record.creado_en)],
    ]} />
    <h3 className="drawer-section-title">Evidencia fotográfica</h3>
    {evidenceError && <p className="incident-evidence-error">{evidenceError}</p>}
    {record.evidencias?.length
      ? evidenceUrls.map((evidence) => <a className="incident-evidence" href={evidence.url} target="_blank" rel="noreferrer" key={evidence.id}>
        <img src={evidence.url} alt={`Evidencia de incidencia ${formatDate(record.fecha)}`} />
        <span>{evidence.mime_type.replace('image/', '').toUpperCase()} · {(evidence.size_bytes / 1024 / 1024).toFixed(1)} MB</span>
      </a>)
      : <p className="incident-evidence-empty">Este reporte no tiene fotos adjuntas.</p>}
    {canEdit && <button className="primary-button drawer-action" disabled={saving} onClick={() => onEdit(record)}>Actualizar seguimiento</button>}
  </Drawer>

  if (type === 'request') return <Drawer title="Detalle de solicitud" onClose={onClose}>
    <DetailRows items={[
      ['Estudiante', record.estudiante_nombre], ['Docente', record.docente_nombre],
      ['Sección', record.seccion_etiqueta], ['Módulo formativo', record.modulo_formativo],
      ['Período', record.periodo], ['Tipo de calificación', record.tipo_calificacion],
      ['Valor anterior', record.valor_anterior], ['Valor propuesto', record.valor_propuesto],
      ['Motivo de solicitud', record.motivo], ['Estado', readable(record.estado)],
      ['Motivo de resolución', record.motivo_resolucion], ['Solicitada', formatDate(record.solicitado_en)],
    ]} />
    {String(record.estado).toLowerCase() === 'pendiente' && <div className="drawer-actions">
      <button className="secondary-button" disabled={saving} onClick={() => onResolve(record, 'rechazada')}>Rechazar</button>
      <button className="primary-button" disabled={saving} onClick={() => onResolve(record, 'aprobada')}><CheckCircle size={15} /> Aprobar</button>
    </div>}
  </Drawer>

  if (type === 'team') return <Drawer title={record.nombre_completo} onClose={onClose}>
    <DetailRows items={[['Roles en el centro', record.rol], ['Rol de perfil', record.rol_perfil], ['Usuario ID', record.user_id], ['Asignado', formatDate(record.assigned_at)]]} />
    {canManageMemberRoles
      ? <section className="member-role-manager">
        <h3 className="drawer-section-title">Administrar roles del centro</h3>
        <p className="schema-note">Cada rol se agrega o retira por separado. Los puestos personalizados y sus privilegios se administran en Configuración.</p>
        <div className="member-role-list">
          {memberRoleOptions.map((role) => {
            const assigned = (record.roles || []).some((currentRole) =>
              currentRole.toLocaleLowerCase() === role.toLocaleLowerCase())
            const isLastAdministrator = assigned
              && role.toLocaleLowerCase() === 'administrador'
              && administratorCount <= 1
            return <div className="member-role-row" key={role}>
              <span>{role}</span>
              <button type="button" className={assigned ? 'secondary-button' : 'primary-button'}
                disabled={saving || isLastAdministrator}
                onClick={() => onChangeMemberRole(record, role, !assigned)}>
                {assigned ? 'Retirar' : 'Agregar'}
              </button>
            </div>
          })}
        </div>
        {administratorCount <= 1 && <p className="schema-note">El centro debe conservar al menos un administrador.</p>}
      </section>
      : <div className="schema-note">Solo un administrador del centro puede cambiar los roles del personal.</div>}
    <div className="schema-note">Invitar cuentas requiere una operación administrativa de Supabase Auth; el cliente no expone credenciales privilegiadas.</div>
  </Drawer>

  if (type === 'grade' || type === 'competencias' || type === 'resultados') return <Drawer title="Detalle académico" onClose={onClose}>
    <DetailRows items={Object.entries(record).filter(([key]) => key !== '__type').map(([key, value]) => [key.replaceAll('_', ' '), readable(value)])} />
  </Drawer>

  if (type === 'role') return <Drawer title={record.nombre || 'Rol personalizado'} onClose={onClose}>
    <DetailRows items={[
      ['Descripción', record.descripcion],
      ['Privilegios configurados', (record.permisos || []).length],
      ['Creado', formatDate(record.creado_en)],
      ['Creado por', record.creado_por],
    ]} />
  </Drawer>

  if (type === 'roleAssignment') return <Drawer title={record.rol_nombre || 'Puesto asignado'} onClose={onClose}>
    <DetailRows items={[
      ['Personal', record.nombre_completo],
      ['Puesto o categoría', record.rol_nombre],
      ['Alcance', record.alcance],
      ['Asignado', formatDate(record.asignado_en)],
    ]} />
    {canDelete && <button className="secondary-button drawer-action" disabled={saving} onClick={() => onRemove(record)}>Retirar puesto</button>}
  </Drawer>

  if (type === 'subject') return <Drawer title={record.nombre || 'Asignatura'} onClose={onClose}>
    <DetailRows items={[
      ['Área', record.area], ['Sección', sectionName(sections.find((section) => section.id === record.seccion_id))],
      ['Código', record.codigo], ['Orden', record.orden], ['Creada', formatDate(record.creado_en)],
    ]} />
    {(canDelete || canEdit) && <div className="drawer-actions">
      {canDelete && <button className="secondary-button" disabled={saving} onClick={() => onRemove(record)}>Eliminar</button>}
      {canEdit && <button className="primary-button" disabled={saving} onClick={() => onEdit(record)}>Editar</button>}
    </div>}
  </Drawer>

  if (type === 'coordinator') return <Drawer title={record.nombre_completo || 'Coordinador'} onClose={onClose}>
    <DetailRows items={[
      ['Área', record.area], ['Usuario', record.user_id],
      ['Asignado', formatDate(record.asignado_en)], ['Asignado por', record.asignado_por],
    ]} />
    {(canDelete || canEdit) && <div className="drawer-actions">
      {canDelete && <button className="secondary-button" disabled={saving} onClick={() => onRemove(record)}>Retirar</button>}
      {canEdit && <button className="primary-button" disabled={saving} onClick={() => onEdit(record)}>Editar</button>}
    </div>}
  </Drawer>

  if (type === 'log') return <Drawer title="Evento de auditoría" onClose={onClose}>
    <DetailRows items={Object.entries(record).filter(([key]) => key !== '__type').map(([key, value]) => [key.replaceAll('_', ' '), readable(value)])} />
  </Drawer>

  if (['curriculumSpecification', 'teachingRecord', 'specialEvaluation'].includes(type)) {
    const title = type === 'curriculumSpecification'
      ? 'Especificación curricular'
      : type === 'specialEvaluation'
        ? 'Evaluación especial'
        : record.tipo === 'practica_docente' ? 'Práctica docente' : 'Registro de experiencia'
    return <Drawer title={title} onClose={onClose}>
      <DetailRows items={Object.entries(record)
        .filter(([key]) => !['__type', 'id'].includes(key))
        .map(([key, value]) => [key.replaceAll('_', ' '), readable(value)])} />
      {(canDelete || canEdit) && <div className="drawer-actions">
        {canDelete && <button className="secondary-button" disabled={saving} onClick={() => onRemove(record)}>Eliminar evaluación</button>}
        {canEdit && <button className="primary-button" disabled={saving} onClick={() => onEdit(record)}>Editar registro</button>}
      </div>}
    </Drawer>
  }

  return <Drawer title={pageTitles[page] || 'Detalle'} onClose={onClose}><DetailRows items={Object.entries(record).filter(([key]) => key !== '__type').map(([key, value]) => [key.replaceAll('_', ' '), readable(value)])} /></Drawer>
}

function Drawer({ title, children, onClose }) {
  return <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <aside className="record-drawer" aria-label={title}>
      <div className="drawer-header"><div><p className="panel-kicker">Registro del centro</p><h2>{title}</h2></div><button className="icon-button" onClick={onClose} aria-label="Cerrar detalle"><X size={19} /></button></div>
      <div className="drawer-content">{children}</div>
    </aside>
  </div>
}

function DetailRows({ items }) {
  return <dl className="detail-list">{items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{readable(value)}</dd></div>)}</dl>
}

function DataDialog({ dialog, onClose, onSubmit, saving, sections, students, competencies, outcomes, activities, members, subjects, roles, inviteRoles, allowedEvaluationAreas, studentEmailAvailable, permissionsBySection, canManageCenter, error, onClearError }) {
  const evaluationPermissionAction = dialog.record ? 'editar' : 'crear'
  function evaluationSectionsFor(area) {
    const module = area === 'academica' ? 'calificaciones_academicas' : 'calificaciones_tecnicas'
    return sections.filter((section) => canManageCenter || (permissionsBySection[section.id] || [])
      .some((permission) => permission.modulo === module && permission.accion === evaluationPermissionAction))
      .filter((section) => subjects.some((subject) => subject.area === area && subject.seccion_id === section.id))
  }

  const evaluationAreasWithSubjects = allowedEvaluationAreas.filter((area) => evaluationSectionsFor(area).length > 0)
  const initialEvaluationArea = dialog.record?.area || dialog.area || evaluationAreasWithSubjects[0] || allowedEvaluationAreas[0] || ''
  const initialEvaluationSections = evaluationSectionsFor(initialEvaluationArea)
  const initialEvaluationSection = initialEvaluationSections.some((section) => section.id === dialog.record?.seccion_id)
    ? dialog.record.seccion_id
    : initialEvaluationSections[0]?.id || ''
  const [evaluationArea, setEvaluationArea] = useState(initialEvaluationArea)
  const [evaluationSection, setEvaluationSection] = useState(initialEvaluationSection)
  const [evaluationStudent, setEvaluationStudent] = useState(dialog.record?.estudiante_id || '')
  const [evaluationSubject, setEvaluationSubject] = useState(dialog.record?.asignatura_id || '')
  const [evaluationYear, setEvaluationYear] = useState(
    dialog.record?.anio_escolar || sections.find((section) => section.id === initialEvaluationSection)?.anio_escolar || '',
  )
  const fields = getDialogFields(dialog, sections, students, competencies, outcomes, activities, members, subjects, roles, inviteRoles, evaluationAreasWithSubjects, studentEmailAvailable)
  const evaluationStudentOptions = students
    .filter((student) => evaluationSection && student.seccion_id === evaluationSection)
    .map((student) => ({ value: student.id, label: `${studentName(student)}${student.matricula ? ` · ${student.matricula}` : ''}` }))
  const evaluationSubjectOptions = subjects
    .filter((subject) => subject.area === evaluationArea && subject.seccion_id === evaluationSection)
    .map((subject) => ({
      value: subject.id,
      label: `${subject.codigo ? `${subject.codigo} · ` : ''}${subject.nombre} · ${sectionName(sections.find((section) => section.id === subject.seccion_id))}`,
    }))

  function evaluationOptions(field) {
    if (dialog.kind !== 'specialEvaluation') return field.options || []
    if (field.name === 'seccion_id') return evaluationSectionsFor(evaluationArea)
      .map((section) => ({ value: section.id, label: `${sectionName(section)} · ${section.anio_escolar}` }))
    if (field.name === 'estudiante_id') return evaluationStudentOptions
    if (field.name === 'asignatura_id') return evaluationSubjectOptions
    return field.options || []
  }

  function evaluationValue(fieldName) {
    if (fieldName === 'area') return evaluationArea
    if (fieldName === 'seccion_id') return evaluationSection
    if (fieldName === 'estudiante_id') return evaluationStudent
    if (fieldName === 'asignatura_id') return evaluationSubject
    return ''
  }

  function updateEvaluationField(fieldName, value) {
    if (fieldName === 'area') {
      setEvaluationArea(value)
      const areaSections = evaluationSectionsFor(value)
      const nextSection = areaSections.some((section) => section.id === evaluationSection)
        ? evaluationSection
        : areaSections[0]?.id || ''
      setEvaluationSection(nextSection)
      setEvaluationSubject('')
      setEvaluationStudent('')
      setEvaluationYear(sections.find((section) => section.id === nextSection)?.anio_escolar || '')
    } else if (fieldName === 'seccion_id') {
      setEvaluationSection(value)
      setEvaluationStudent('')
      setEvaluationSubject('')
      setEvaluationYear(sections.find((section) => section.id === value)?.anio_escolar || '')
    } else if (fieldName === 'estudiante_id') {
      setEvaluationStudent(value)
    } else if (fieldName === 'asignatura_id') {
      setEvaluationSubject(value)
    }
  }

  return <div className={`modal-backdrop ${dialog.kind === 'student' ? 'student-dialog-backdrop' : ''}`} onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose() }}>
    <form className={`data-dialog ${dialog.kind === 'student' ? 'student-data-dialog' : ''}`} onSubmit={onSubmit}>
      <div className="drawer-header"><div><p className="panel-kicker">Registro institucional</p><h2>{dialog.title}</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Cerrar formulario"><X size={19} /></button></div>
      {error && <div className="notice error dialog-error" role="alert"><span>{error}</span><button type="button" onClick={onClearError} aria-label="Cerrar aviso"><X size={15} /></button></div>}
      <div className="dialog-fields">
        {fields.map((field) => {
          if (field.type === 'permission-matrix') return <fieldset key={field.name} className="permission-matrix-field full">
            <legend>{field.label}</legend>
            <p className="field-help">Selecciona las operaciones permitidas para este puesto. Sin selección, no se conceden permisos.</p>
            <div className="permission-matrix">
              {rolePermissionModules.map((module) => <div className="permission-row" key={module.value}>
                <strong>{module.label}</strong>
                <div>{(module.actions || rolePermissionActions).map((action) => {
                  const value = `${module.value}:${action.value}`
                  return <label key={value}>
                    <input type="checkbox" name={field.name} value={value} defaultChecked={field.selected.includes(value)} />
                    <span>{action.label}</span>
                  </label>
                })}</div>
              </div>)}
            </div>
          </fieldset>
          const evaluationSelect = dialog.kind === 'specialEvaluation'
            && ['area', 'seccion_id', 'estudiante_id', 'asignatura_id'].includes(field.name)
          const options = evaluationOptions(field)
          const emptyLabel = dialog.kind === 'specialEvaluation' && field.name === 'estudiante_id' && !evaluationSection
            ? 'Selecciona primero una sección'
            : dialog.kind === 'specialEvaluation' && field.name === 'estudiante_id' && !options.length
              ? 'No hay estudiantes en esta sección'
              : dialog.kind === 'specialEvaluation' && field.name === 'asignatura_id' && !options.length
                ? 'No hay asignaturas para esta área y sección'
                : field.emptyLabel || 'Selecciona…'
          const isEvaluationSelectionBlocked = dialog.kind === 'specialEvaluation'
            && ((field.name === 'estudiante_id' && !evaluationSection)
              || (field.name === 'asignatura_id' && (!evaluationArea || !evaluationSection || !options.length)))

          return <label key={field.name} className={field.full ? 'full' : ''}>{field.label}
          {field.type === 'select'
            ? <select
              name={field.name}
              required={field.required}
              disabled={isEvaluationSelectionBlocked}
              {...(evaluationSelect
                ? { value: evaluationValue(field.name), onChange: (event) => updateEvaluationField(field.name, event.target.value) }
                : { defaultValue: field.value ?? dialog.record?.[field.name] ?? '' })}
            >
              <option value="">{emptyLabel}</option>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            : field.type === 'textarea'
              ? <textarea name={field.name} required={field.required} defaultValue={field.value ?? dialog.record?.[field.name] ?? ''} rows="3" />
              : field.type === 'file'
                ? <input name={field.name} type="file" accept={field.accept} multiple={field.multiple} />
                : <input
                  name={field.name}
                  type={field.type || 'text'}
                  required={field.required}
                  {...(dialog.kind === 'specialEvaluation' && field.name === 'anio_escolar'
                    ? { value: evaluationYear, readOnly: true }
                    : { defaultValue: field.value ?? dialog.record?.[field.name] ?? '' })}
                  step={field.step}
                  min={field.min}
                  max={field.max}
                  placeholder={field.placeholder}
                />}
          {field.help && <small className="field-help">{field.help}</small>}
          {dialog.kind === 'specialEvaluation' && field.name === 'area' && evaluationAreasWithSubjects.length < allowedEvaluationAreas.length
            && <small className="field-help">Solo se muestran áreas con asignaturas configuradas en secciones autorizadas.</small>}
          {dialog.kind === 'specialEvaluation' && field.name === 'asignatura_id' && evaluationSection && evaluationArea && !evaluationSubjectOptions.length
            && <small className="field-help">Configura una asignatura de esta área para la sección seleccionada o elige otra sección.</small>}
        </label>
        })}
      </div>
      <div className="dialog-actions"><button type="button" className="secondary-button" onClick={onClose} disabled={saving}>Cancelar</button><button type="submit" className="primary-button" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button></div>
    </form>
  </div>
}

function getDialogFields(dialog, sections, students, competencies, outcomes, activities, members, subjects, roles, inviteRoles, allowedEvaluationAreas, studentEmailAvailable) {
  const area = dialog.area || dialog.record?.area
  const sectionOptions = sections.map((section) => ({ value: section.id, label: `${sectionName(section)} · ${section.anio_escolar}` }))
  const studentOptions = students.map((student) => ({ value: student.id, label: `${studentName(student)}${student.matricula ? ` · ${student.matricula}` : ''}` }))
  const competencyOptions = competencies.map((item) => ({
    value: item.id,
    label: `${item.codigo} · ${item.nombre} · ${sectionName(sections.find((section) => section.id === item.seccion_id))}`,
  }))
  const outcomeOptions = outcomes.map((item) => ({ value: item.id, label: `${item.codigo} · ${item.nombre}` }))
  const activityOptions = activities.map((item) => ({
    value: item.id,
    label: `${item.codigo} · ${item.nombre} · ${outcomes.find((outcome) => outcome.id === item.resultado_aprendizaje_id)?.nombre || 'Resultado'}`,
  }))
  const subjectOptions = (area) => subjects
    .filter((subject) => subject.area === area)
    .map((subject) => ({
      value: subject.id,
      label: `${subject.codigo ? `${subject.codigo} · ` : ''}${subject.nombre} · ${sectionName(sections.find((section) => section.id === subject.seccion_id))}`,
    }))
  const specs = {
    student: [
      { name: 'seccion_id', label: 'Sección', type: 'select', required: true, options: sectionOptions },
      { name: 'numero_lista', label: 'Número de lista', type: 'number', min: 1 },
      { name: 'nombres', label: 'Nombres', required: true },
      { name: 'apellidos', label: 'Apellidos', required: true },
      { name: 'matricula', label: 'Matrícula' },
      { name: 'correo_institucional', label: 'Correo institucional', type: 'email', full: true },
      { name: 'genero', label: 'Género', type: 'select', emptyLabel: 'No especificado', options: [{ value: 'F', label: 'Femenino' }, { value: 'M', label: 'Masculino' }, { value: 'Otro', label: 'Otro' }] },
      { name: 'fecha_nacimiento', label: 'Fecha de nacimiento', type: 'date' },
      { name: 'lugar_nacimiento', label: 'Lugar de nacimiento' },
      { name: 'nacionalidad', label: 'Nacionalidad' },
      { name: 'domicilio', label: 'Domicilio', full: true },
      { name: 'telefono_contacto', label: 'Teléfono del estudiante' },
      { name: 'contacto_tutor', label: 'Contacto del tutor', full: true },
      { name: 'contacto_emergencia', label: 'Contacto de emergencia' },
      { name: 'parentesco_emergencia', label: 'Parentesco del contacto' },
      { name: 'notas', label: 'Notas', type: 'textarea', full: true },
    ],
    section: [
      { name: 'anio_escolar', label: 'Año escolar', required: true, placeholder: 'Ej. 2025-2026' },
      { name: 'grado', label: 'Grado', required: true },
      { name: 'seccion', label: 'Sección', required: true },
      { name: 'modulo_formativo', label: 'Módulo formativo', required: true, full: true },
    ],
    attendance: [
      { name: 'seccion_id', label: 'Sección', type: 'select', required: true, options: sectionOptions },
      { name: 'estudiante_id', label: 'Estudiante', type: 'select', required: true, options: studentOptions },
      { name: 'fecha', label: 'Fecha', type: 'date', required: true, value: today() },
      { name: 'estado', label: 'Estado', type: 'select', required: true, value: 'presente', options: ['presente', 'ausente', 'tardanza', 'excusa', 'retiro'].map((value) => ({ value, label: statusLabels[value] })) },
      { name: 'observacion', label: 'Observación', type: 'textarea', full: true },
      { name: 'mensaje_estudiante', label: 'Aviso visible para el estudiante (opcional)', type: 'textarea', full: true, help: 'Este texto es independiente de la observación interna y será visible en el portal estudiantil.' },
    ],
    annualResult: [
      { name: 'estudiante_id', label: 'Estudiante', type: 'select', required: true, options: studentOptions, full: true },
      { name: 'anio_escolar', label: 'Año escolar', required: true, value: dialog.record?.anio_escolar, placeholder: 'Ej. 2025-2026' },
      { name: 'resultado', label: 'Resultado final', type: 'select', required: true, options: [
        { value: 'aprobado', label: 'Aprobado' },
        { value: 'repitente', label: 'Repitente' },
        { value: 'retiro', label: 'Retiro' },
      ] },
      { name: 'observaciones', label: 'Observaciones', type: 'textarea', full: true },
    ],
    invoice: [
      { name: 'referencia', label: 'Referencia de factura', required: true },
      { name: 'periodo', label: 'Período facturado', required: true, placeholder: 'Ej. 2025-2026' },
      { name: 'emitida_en', label: 'Fecha de emisión', type: 'date', required: true, value: dialog.record?.emitida_en || today() },
      { name: 'vence_en', label: 'Fecha de vencimiento', type: 'date' },
      { name: 'monto', label: 'Monto', type: 'number', min: 0.01, step: '0.01', required: true },
      { name: 'moneda', label: 'Moneda', required: true, value: dialog.record?.moneda || 'DOP' },
      { name: 'estado', label: 'Estado', type: 'select', required: true, value: dialog.record?.estado || 'pendiente', options: [
        { value: 'pendiente', label: 'Pendiente' },
        { value: 'pagada', label: 'Pagada' },
        { value: 'vencida', label: 'Vencida' },
      ] },
      { name: 'pagada_en', label: 'Fecha de pago', type: 'date' },
      { name: 'referencia_pago', label: 'Referencia de pago' },
      { name: 'notas', label: 'Notas', type: 'textarea', full: true },
    ],
    subscription: [
      { name: 'plan', label: 'Plan', required: true },
      { name: 'estado', label: 'Estado', type: 'select', required: true, value: dialog.record?.estado || 'activo', options: [
        { value: 'activo', label: 'Activo' },
        { value: 'inactivo', label: 'Inactivo' },
      ] },
      { name: 'vigente_desde', label: 'Vigente desde', type: 'date' },
      { name: 'vigente_hasta', label: 'Vigente hasta', type: 'date' },
      { name: 'cupo_matriculas', label: 'Cupo de matrículas', type: 'number', min: 0 },
      { name: 'monto_mensual', label: 'Monto mensual', type: 'number', min: 0, step: '0.01' },
      { name: 'moneda', label: 'Moneda', value: dialog.record?.moneda || 'DOP' },
      { name: 'contacto_facturacion', label: 'Contacto de facturación', full: true },
      { name: 'notas', label: 'Notas', type: 'textarea', full: true },
    ],
    inviteMember: [
      { name: 'email', label: 'Correo electrónico', type: 'email', required: true, full: true },
      { name: 'rol', label: 'Categoría inicial', type: 'select', required: true, options: inviteRoles.map((value) => ({ value, label: value })) },
    ],
    grade: [
      { name: 'estudiante_id', label: 'Estudiante', type: 'select', required: true, options: studentOptions },
      { name: 'periodo', label: 'Período', required: true },
      { name: 'resultado_aprendizaje', label: 'Resultado de aprendizaje', required: true, full: true },
      { name: 'nota', label: 'Calificación', type: 'number', step: '0.01', required: true },
    ],
    result: [
      { name: 'seccion_id', label: 'Sección', type: 'select', required: true, options: sectionOptions },
      { name: 'codigo', label: 'Código', required: true },
      { name: 'nombre', label: 'Resultado de aprendizaje', required: true, full: true },
      { name: 'peso', label: 'Peso', type: 'number', step: '0.01', required: true },
      { name: 'orden', label: 'Orden', type: 'number', min: 1 },
      ...(subjectOptions('tecnica').length ? [{ name: 'asignatura_id', label: 'Asignatura técnica', type: 'select', options: subjectOptions('tecnica'), full: true }] : []),
    ],
    competency: [
      { name: 'seccion_id', label: 'Sección', type: 'select', required: true, options: sectionOptions },
      { name: 'codigo', label: 'Código', required: true },
      { name: 'nombre', label: 'Competencia', required: true, full: true },
      { name: 'orden', label: 'Orden', type: 'number', min: 1 },
      ...(subjectOptions('academica').length ? [{ name: 'asignatura_id', label: 'Asignatura académica', type: 'select', options: subjectOptions('academica'), full: true }] : []),
    ],
    academicGrade: [
      { name: 'estudiante_id', label: 'Estudiante', type: 'select', required: true, options: studentOptions },
      { name: 'competencia_id', label: 'Asignatura / competencia', type: 'select', required: true, options: competencyOptions },
      { name: 'periodo', label: 'Período', type: 'select', required: true, options: ['P1', 'P2', 'P3', 'P4'].map((value) => ({ value, label: value })) },
      { name: 'nota', label: 'Nota (0–100)', type: 'number', min: 0, max: 100, step: '0.01', required: true },
      { name: 'recuperacion_pedagogica', label: 'Recuperación pedagógica', type: 'number', min: 0, max: 100, step: '0.01' },
    ],
    curriculumSpecification: [
      { name: 'seccion_id', label: 'Sección', type: 'select', required: true, options: sectionOptions },
      { name: 'asignatura_id', label: 'Asignatura', type: 'select', required: true, options: subjectOptions(area), full: true },
      { name: 'periodo', label: 'Período', type: 'select', required: true, options: ['P1', 'P2', 'P3', 'P4'].map((value) => ({ value, label: value })) },
      { name: 'contenidos', label: 'Contenidos curriculares aplicados', type: 'textarea', required: true, full: true },
      { name: 'competencias_resultados', label: 'Competencias / resultados trabajados', type: 'textarea', full: true },
      { name: 'estrategias', label: 'Estrategias y actividades', type: 'textarea', full: true },
      { name: 'evidencias', label: 'Evidencias de aprendizaje', type: 'textarea', full: true },
      { name: 'observaciones', label: 'Observaciones', type: 'textarea', full: true },
    ],
    teachingRecord: [
      { name: 'seccion_id', label: 'Sección', type: 'select', required: true, options: sectionOptions },
      { name: 'asignatura_id', label: 'Asignatura (opcional)', type: 'select', options: subjectOptions(area), full: true },
      { name: 'fecha', label: 'Fecha', type: 'date', required: true, value: today() },
      { name: 'periodo', label: 'Período', type: 'select', options: ['P1', 'P2', 'P3', 'P4'].map((value) => ({ value, label: value })) },
      { name: 'titulo', label: 'Título de la práctica / experiencia', required: true, full: true },
      { name: 'descripcion', label: 'Descripción de lo realizado', type: 'textarea', required: true, full: true },
      { name: 'estrategias', label: 'Metodología / estrategias', type: 'textarea', full: true },
      { name: 'evidencias', label: 'Evidencias o productos', type: 'textarea', full: true },
      { name: 'reflexion', label: 'Reflexión y seguimiento', type: 'textarea', full: true },
    ],
    specialEvaluation: [
      { name: 'area', label: 'Área responsable', type: 'select', required: true, options: allowedEvaluationAreas.map((value) => ({ value, label: value === 'academica' ? 'Académica' : 'Técnica' })) },
      { name: 'seccion_id', label: 'Sección', type: 'select', required: true, options: sectionOptions },
      { name: 'estudiante_id', label: 'Estudiante', type: 'select', required: true, options: studentOptions, full: true },
      { name: 'asignatura_id', label: 'Asignatura', type: 'select', required: true, options: subjects.filter((subject) => allowedEvaluationAreas.includes(subject.area)).map((subject) => ({ value: subject.id, label: `${subject.nombre} · ${subject.area === 'academica' ? 'Académica' : 'Técnica'}` })), full: true },
      { name: 'tipo', label: 'Tipo de evaluación', type: 'select', required: true, options: [{ value: 'completiva', label: 'Completiva' }, { value: 'extraordinaria', label: 'Extraordinaria' }] },
      { name: 'anio_escolar', label: 'Año escolar', required: true, value: sections[0]?.anio_escolar || '' },
      { name: 'fecha', label: 'Fecha de evaluación', type: 'date', required: true, value: today() },
      { name: 'asistencia', label: 'Asistencia', type: 'select', required: true, options: [{ value: 'presente', label: 'Presente' }, { value: 'ausente', label: 'Ausente' }, { value: 'excusa', label: 'Excusa' }] },
      { name: 'calificacion', label: 'Calificación (0–100)', type: 'number', min: 0, max: 100, step: '0.01' },
      { name: 'observaciones', label: 'Observaciones', type: 'textarea', full: true },
    ],
    activity: [
      { name: 'resultado_aprendizaje_id', label: 'Resultado de aprendizaje', type: 'select', required: true, options: outcomeOptions, full: true },
      { name: 'codigo', label: 'Código', required: true },
      { name: 'nombre', label: 'Actividad', required: true },
      { name: 'puntos_maximos', label: 'Puntos máximos', type: 'number', min: 1, step: '0.01', required: true },
      { name: 'orden', label: 'Orden', type: 'number', min: 1 },
    ],
    activityGrade: [
      { name: 'estudiante_id', label: 'Estudiante', type: 'select', required: true, options: studentOptions },
      { name: 'actividad_id', label: 'Actividad técnica', type: 'select', required: true, options: activityOptions },
      { name: 'puntos', label: 'Puntos obtenidos', type: 'number', min: 0, step: '0.01', required: true },
    ],
    subject: [
      { name: 'seccion_id', label: 'Sección', type: 'select', required: true, options: sectionOptions },
      { name: 'codigo', label: 'Código', placeholder: 'Opcional' },
      { name: 'nombre', label: 'Nombre de la asignatura', required: true, full: true },
      { name: 'orden', label: 'Orden', type: 'number', min: 0 },
    ],
    role: [
      { name: 'nombre', label: 'Nombre del puesto o categoría', required: true },
      { name: 'descripcion', label: 'Descripción', type: 'textarea', full: true },
      { name: 'permisos', label: 'Privilegios', type: 'permission-matrix', full: true, selected: (dialog.record?.permisos || []).map((permission) => `${permission.modulo}:${permission.accion}`) },
    ],
    roleAssignment: [
      { name: 'rol_id', label: 'Puesto o categoría', type: 'select', required: true, options: roles.map((role) => ({ value: role.id, label: role.nombre })) },
      { name: 'user_id', label: 'Personal del centro', type: 'select', required: true, options: members.map((member) => ({ value: member.user_id, label: `${member.nombre_completo} · ${member.rol || 'Personal'}` })) },
      { name: 'seccion_id', label: 'Sección', type: 'select', required: true, options: sectionOptions, full: true, help: 'El puesto se aplicará únicamente en la sección seleccionada.' },
    ],
    coordinator: [
      { name: 'user_id', label: 'Miembro del centro', type: 'select', required: true, options: members.map((member) => ({ value: member.user_id, label: `${member.nombre_completo} · ${member.rol || 'Personal'}` })) },
      { name: 'area', label: 'Área', type: 'select', required: true, options: [{ value: 'academica', label: 'Académica' }, { value: 'tecnica', label: 'Técnica' }] },
    ],
    center: [
      { name: 'nombre', label: 'Nombre oficial', required: true },
      { name: 'codigo_institucional', label: 'Código institucional', required: true },
      { name: 'distrito', label: 'Distrito' },
      { name: 'periodo_escolar', label: 'Año lectivo' },
      { name: 'telefono_oficial', label: 'Teléfono oficial' },
      { name: 'direccion_fisica', label: 'Dirección física', full: true },
    ],
    incident: [
      { name: 'fecha', label: 'Fecha del reporte', type: 'date', required: true, value: dialog.record?.fecha || today() },
      { name: 'seccion_id', label: 'Sección (opcional)', type: 'select', options: sectionOptions },
      { name: 'tipo_afectado', label: 'Afectado', type: 'select', required: true, options: [
        { value: 'estudiante', label: 'Estudiante' },
        { value: 'personal', label: 'Personal' },
        { value: 'comunidad', label: 'Comunidad' },
        { value: 'infraestructura', label: 'Infraestructura' },
      ] },
      { name: 'estudiante_id', label: 'Estudiante (opcional)', type: 'select', options: studentOptions },
      { name: 'referencia_afectado', label: 'Persona o lugar afectado (opcional)' },
      { name: 'categoria', label: 'Categoría', type: 'select', required: true, options: [
        { value: 'convivencia', label: 'Convivencia' },
        { value: 'salud', label: 'Salud' },
        { value: 'seguridad', label: 'Seguridad' },
        { value: 'infraestructura', label: 'Infraestructura' },
        { value: 'academica', label: 'Académica' },
        { value: 'otra', label: 'Otra' },
      ] },
      { name: 'descripcion', label: 'Descripción', type: 'textarea', required: true, full: true },
      { name: 'acciones_tomadas', label: 'Acciones tomadas', type: 'textarea', full: true },
      { name: 'seguimiento', label: 'Seguimiento', type: 'textarea', full: true },
      { name: 'mensaje_estudiante', label: 'Aviso visible para el estudiante (opcional)', type: 'textarea', full: true, help: 'Solo se mostrará este texto en el portal. La descripción, las acciones internas y las notas de seguimiento permanecen privadas.' },
      { name: 'estado', label: 'Estado', type: 'select', required: true, value: dialog.record?.estado || 'pendiente', options: [
        { value: 'pendiente', label: 'Pendiente' },
        { value: 'en_proceso', label: 'En proceso' },
        { value: 'resuelto', label: 'Resuelto' },
      ] },
      { name: 'evidencias', label: 'Fotos de evidencia (opcional)', type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true, full: true, help: 'JPEG, PNG o WebP · máximo 5 MB por foto. Evita incluir datos personales innecesarios.' },
    ],
  }
  if (!studentEmailAvailable) specs.student = specs.student.filter((field) => field.name !== 'correo_institucional')
  if (dialog.kind === 'attendance' && dialog.record) {
    return [
      { name: 'estado', label: 'Estado', type: 'select', required: true, options: ['presente', 'ausente', 'tardanza', 'excusa', 'retiro'].map((value) => ({ value, label: statusLabels[value] })) },
      { name: 'observacion', label: 'Observación / seguimiento', type: 'textarea', full: true },
      { name: 'mensaje_estudiante', label: 'Aviso visible para el estudiante (opcional)', type: 'textarea', full: true, help: 'Este texto es independiente de la observación interna y será visible en el portal estudiantil.' },
    ]
  }
  if (dialog.kind === 'annualResult' && dialog.record) {
    return specs.annualResult.filter((field) => field.name !== 'estudiante_id')
  }
  if (dialog.kind === 'student' && dialog.record) {
    return specs.student.filter((field) => field.name !== 'seccion_id')
  }
  return specs[dialog.kind] || []
}

export default App
