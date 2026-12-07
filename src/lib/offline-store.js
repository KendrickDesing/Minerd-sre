import { today } from './dates.js'

const DB_STORAGE_KEY = 'registro-escolar:offline-db:v1'
const SESSION_STORAGE_KEY = 'registro-escolar:offline-session:v1'

const CENTER_1_ID = '11111111-1111-4111-8111-111111111101'
const CENTER_2_ID = '11111111-1111-4111-8111-111111111102'

const USER_KENDRI_ID = '22222222-2222-4222-8222-222222222201'
const USER_DOCENTE_ID = '22222222-2222-4222-8222-222222222202'
const USER_COORD_ID = '22222222-2222-4222-8222-222222222203'
const USER_ESTUDIANTE_ID = '22222222-2222-4222-8222-222222222204'

const SEC_1_ID = '33333333-3333-4333-8333-333333333301'
const SEC_2_ID = '33333333-3333-4333-8333-333333333302'
const SEC_3_ID = '33333333-3333-4333-8333-333333333303'

const STU_1_ID = '44444444-4444-4444-8444-444444444401'
const STU_2_ID = '44444444-4444-4444-8444-444444444402'
const STU_3_ID = '44444444-4444-4444-8444-444444444403'
const STU_4_ID = '44444444-4444-4444-8444-444444444404'
const STU_5_ID = '44444444-4444-4444-8444-444444444405'
const STU_6_ID = '44444444-4444-4444-8444-444444444406'
const STU_7_ID = '44444444-4444-4444-8444-444444444407'
const STU_8_ID = '44444444-4444-4444-8444-444444444408'

function uuid() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0
    const v = ch === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

function daysAgoIsoDate(offsetDays) {
  const base = new Date(`${today()}T12:00:00Z`)
  base.setUTCDate(base.getUTCDate() - offsetDays)
  return base.toISOString().slice(0, 10)
}

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage
    }
  } catch {
    return null
  }
  return null
}

function createSeedDatabase() {
  const currentDay = today()
  const yesterday = daysAgoIsoDate(1)
  const twoDaysAgo = daysAgoIsoDate(2)
  const threeDaysAgo = daysAgoIsoDate(3)
  const monthPrefix = currentDay.slice(0, 7)

  return {
    users: [
      {
        id: USER_KENDRI_ID,
        username: 'kendri',
        email: 'kendri@registro.edu.do',
        password: '2580',
        user_metadata: { nombre: 'Kendri', apellidos: 'Martínez' },
      },
      {
        id: USER_DOCENTE_ID,
        username: 'laura',
        email: 'laura.gomez@registro.edu.do',
        password: '2580',
        user_metadata: { nombre: 'Laura', apellidos: 'Gómez' },
      },
      {
        id: USER_COORD_ID,
        username: 'carlos',
        email: 'carlos.ramirez@registro.edu.do',
        password: '2580',
        user_metadata: { nombre: 'Carlos', apellidos: 'Ramírez' },
      },
      {
        id: USER_ESTUDIANTE_ID,
        username: 'estudiante',
        email: 'mateo.perez@estudiantes.edu.do',
        password: '2580',
        user_metadata: { nombre: 'Mateo', apellidos: 'Pérez Almonte' },
      },
    ],
    profiles: [
      { id: USER_KENDRI_ID, nombre: 'Kendri', apellidos: 'Martínez', rol: 'Directora Administrativa' },
      { id: USER_DOCENTE_ID, nombre: 'Laura', apellidos: 'Gómez', rol: 'Docente Titular' },
      { id: USER_COORD_ID, nombre: 'Carlos', apellidos: 'Ramírez', rol: 'Coordinador Técnico' },
      { id: USER_ESTUDIANTE_ID, nombre: 'Mateo', apellidos: 'Pérez Almonte', rol: 'Estudiante' },
    ],
    centros_educativos: [
      {
        id: CENTER_1_ID,
        nombre: 'Politécnico Prof. Juan Bosch',
        distrito: 'Distrito Educativo 15-03',
        codigo_institucional: '04821',
        periodo_escolar: '2026-2027',
        telefono_oficial: '809-555-0148',
        direccion_fisica: 'Av. Máximo Gómez #142, Santo Domingo',
      },
      {
        id: CENTER_2_ID,
        nombre: 'Liceo Técnico Salomé Ureña',
        distrito: 'Distrito Educativo 15-04',
        codigo_institucional: '05109',
        periodo_escolar: '2026-2027',
        telefono_oficial: '809-555-0290',
        direccion_fisica: 'Calle El Conde #88, Zona Colonial',
      },
    ],
    miembros_centros: [
      {
        centro_id: CENTER_1_ID,
        user_id: USER_KENDRI_ID,
        rol: 'administrador',
        assigned_by: USER_KENDRI_ID,
        assigned_at: '2026-08-15T10:00:00.000Z',
      },
      {
        centro_id: CENTER_1_ID,
        user_id: USER_KENDRI_ID,
        rol: 'director',
        assigned_by: USER_KENDRI_ID,
        assigned_at: '2026-08-15T10:00:00.000Z',
      },
      {
        centro_id: CENTER_2_ID,
        user_id: USER_KENDRI_ID,
        rol: 'administrador',
        assigned_by: USER_KENDRI_ID,
        assigned_at: '2026-08-20T09:30:00.000Z',
      },
      {
        centro_id: CENTER_1_ID,
        user_id: USER_DOCENTE_ID,
        rol: 'docente',
        assigned_by: USER_KENDRI_ID,
        assigned_at: '2026-08-18T11:20:00.000Z',
      },
      {
        centro_id: CENTER_1_ID,
        user_id: USER_COORD_ID,
        rol: 'coordinador',
        assigned_by: USER_KENDRI_ID,
        assigned_at: '2026-08-19T14:15:00.000Z',
      },
    ],
    cuentas_estudiantes: [
      {
        id: 'ce-1',
        estudiante_id: STU_1_ID,
        user_id: USER_ESTUDIANTE_ID,
        created_at: '2026-09-01T12:00:00.000Z',
      },
    ],
    secciones: [
      {
        id: SEC_1_ID,
        docente_id: USER_DOCENTE_ID,
        centro: 'Politécnico Prof. Juan Bosch',
        anio_escolar: '2026-2027',
        grado: '4to',
        seccion: 'A',
        modulo_formativo: 'Desarrollo y Administración de Aplicaciones Informáticas',
        centro_id: CENTER_1_ID,
        created_at: '2026-08-25T09:00:00.000Z',
      },
      {
        id: SEC_2_ID,
        docente_id: USER_COORD_ID,
        centro: 'Politécnico Prof. Juan Bosch',
        anio_escolar: '2026-2027',
        grado: '5to',
        seccion: 'B',
        modulo_formativo: 'Soporte de Redes y Sistemas Informáticos',
        centro_id: CENTER_1_ID,
        created_at: '2026-08-25T09:10:00.000Z',
      },
      {
        id: SEC_3_ID,
        docente_id: USER_KENDRI_ID,
        centro: 'Politécnico Prof. Juan Bosch',
        anio_escolar: '2026-2027',
        grado: '6to',
        seccion: 'A',
        modulo_formativo: 'Gestión Administrativa y Tributaria',
        centro_id: CENTER_1_ID,
        created_at: '2026-08-25T09:20:00.000Z',
      },
    ],
    estudiantes: [
      {
        id: STU_1_ID,
        seccion_id: SEC_1_ID,
        numero_lista: 1,
        nombres: 'Mateo',
        apellidos: 'Pérez Almonte',
        matricula: '2026-0401',
        genero: 'M',
        contacto_tutor: 'Ana Almonte · 809-555-3101',
        correo_institucional: 'mateo.perez@estudiantes.edu.do',
        fecha_nacimiento: '2010-04-12',
        lugar_nacimiento: 'Santo Domingo',
        nacionalidad: 'Dominicana',
        domicilio: 'Ensanche Ozama, Calle 4 #22',
        telefono_contacto: '829-555-4410',
        contacto_emergencia: 'Ana Almonte',
        parentesco_emergencia: 'Madre',
        notas: 'Participa en club de robótica escolar.',
        created_at: '2026-09-01T08:00:00.000Z',
      },
      {
        id: STU_2_ID,
        seccion_id: SEC_1_ID,
        numero_lista: 2,
        nombres: 'Sofía',
        apellidos: 'Valdez Herrera',
        matricula: '2026-0402',
        genero: 'F',
        contacto_tutor: 'Roberto Valdez · 809-555-3102',
        correo_institucional: 'sofia.valdez@estudiantes.edu.do',
        fecha_nacimiento: '2010-07-23',
        lugar_nacimiento: 'Santiago',
        nacionalidad: 'Dominicana',
        domicilio: 'Gazcue, Calle César Nicolás Penson #18',
        telefono_contacto: '829-555-4412',
        contacto_emergencia: 'Roberto Valdez',
        parentesco_emergencia: 'Padre',
        notas: '',
        created_at: '2026-09-01T08:05:00.000Z',
      },
      {
        id: STU_3_ID,
        seccion_id: SEC_1_ID,
        numero_lista: 3,
        nombres: 'Diego',
        apellidos: 'Castillo Núñez',
        matricula: '2026-0403',
        genero: 'M',
        contacto_tutor: 'María Núñez · 809-555-3103',
        correo_institucional: 'diego.castillo@estudiantes.edu.do',
        fecha_nacimiento: '2010-02-09',
        lugar_nacimiento: 'La Vega',
        nacionalidad: 'Dominicana',
        domicilio: 'Los Prados, Calle 12 #5',
        telefono_contacto: '829-555-4418',
        contacto_emergencia: 'María Núñez',
        parentesco_emergencia: 'Madre',
        notas: 'Seguimiento por llegadas tardías matutinas.',
        created_at: '2026-09-01T08:10:00.000Z',
      },
      {
        id: STU_4_ID,
        seccion_id: SEC_1_ID,
        numero_lista: 4,
        nombres: 'Valentina',
        apellidos: 'Rojas Medina',
        matricula: '2026-0404',
        genero: 'F',
        contacto_tutor: 'Elena Medina · 809-555-3104',
        correo_institucional: 'valentina.rojas@estudiantes.edu.do',
        fecha_nacimiento: '2010-11-14',
        lugar_nacimiento: 'Santo Domingo',
        nacionalidad: 'Dominicana',
        domicilio: 'Naco, Av. Tiradentes #34',
        telefono_contacto: '829-555-4422',
        contacto_emergencia: 'Elena Medina',
        parentesco_emergencia: 'Madre',
        notas: '',
        created_at: '2026-09-01T08:15:00.000Z',
      },
      {
        id: STU_5_ID,
        seccion_id: SEC_2_ID,
        numero_lista: 1,
        nombres: 'Camila',
        apellidos: 'Santos Peña',
        matricula: '2026-0501',
        genero: 'F',
        contacto_tutor: 'José Santos · 809-555-3201',
        correo_institucional: 'camila.santos@estudiantes.edu.do',
        fecha_nacimiento: '2009-05-30',
        lugar_nacimiento: 'San Cristóbal',
        nacionalidad: 'Dominicana',
        domicilio: 'Mirador Sur, Calle 3 #11',
        telefono_contacto: '809-555-7721',
        contacto_emergencia: 'José Santos',
        parentesco_emergencia: 'Padre',
        notas: '',
        created_at: '2026-09-01T08:20:00.000Z',
      },
      {
        id: STU_6_ID,
        seccion_id: SEC_2_ID,
        numero_lista: 2,
        nombres: 'Gabriel',
        apellidos: 'Morales Díaz',
        matricula: '2026-0502',
        genero: 'M',
        contacto_tutor: 'Carmen Díaz · 809-555-3202',
        correo_institucional: 'gabriel.morales@estudiantes.edu.do',
        fecha_nacimiento: '2009-08-19',
        lugar_nacimiento: 'Baní',
        nacionalidad: 'Dominicana',
        domicilio: 'Bella Vista, Calle Sarasota #90',
        telefono_contacto: '809-555-7729',
        contacto_emergencia: 'Carmen Díaz',
        parentesco_emergencia: 'Madre',
        notas: '',
        created_at: '2026-09-01T08:25:00.000Z',
      },
      {
        id: STU_7_ID,
        seccion_id: SEC_3_ID,
        numero_lista: 1,
        nombres: 'Lucía',
        apellidos: 'Fernández Ortiz',
        matricula: '2026-0601',
        genero: 'F',
        contacto_tutor: 'Pedro Fernández · 809-555-3301',
        correo_institucional: 'lucia.fernandez@estudiantes.edu.do',
        fecha_nacimiento: '2008-03-04',
        lugar_nacimiento: 'Santo Domingo',
        nacionalidad: 'Dominicana',
        domicilio: 'Piantini, Calle Federico Geraldino #14',
        telefono_contacto: '809-555-8801',
        contacto_emergencia: 'Pedro Fernández',
        parentesco_emergencia: 'Padre',
        notas: 'Delegada estudiantil de 6to A.',
        created_at: '2026-09-01T08:30:00.000Z',
      },
      {
        id: STU_8_ID,
        seccion_id: SEC_3_ID,
        numero_lista: 2,
        nombres: 'Sebastián',
        apellidos: 'Cruz Polanco',
        matricula: '2026-0602',
        genero: 'M',
        contacto_tutor: 'Rosa Polanco · 809-555-3302',
        correo_institucional: '',
        fecha_nacimiento: '2008-09-27',
        lugar_nacimiento: 'Puerto Plata',
        nacionalidad: 'Dominicana',
        domicilio: 'Evaristo Morales, Calle 8 #19',
        telefono_contacto: '809-555-8809',
        contacto_emergencia: 'Rosa Polanco',
        parentesco_emergencia: 'Madre',
        notas: '',
        created_at: '2026-09-01T08:35:00.000Z',
      },
    ],
    asignaturas_centro: [
      { id: 'asig-1', seccion_id: SEC_1_ID, area: 'academica', codigo: 'MAT-401', nombre: 'Matemática Aplicada', orden: 1, creado_en: '2026-09-01T10:00:00.000Z' },
      { id: 'asig-2', seccion_id: SEC_1_ID, area: 'academica', codigo: 'ESP-401', nombre: 'Lengua Española', orden: 2, creado_en: '2026-09-01T10:05:00.000Z' },
      { id: 'asig-3', seccion_id: SEC_1_ID, area: 'tecnica', codigo: 'INF-401', nombre: 'Programación Estructurada', orden: 1, creado_en: '2026-09-01T10:10:00.000Z' },
      { id: 'asig-4', seccion_id: SEC_2_ID, area: 'tecnica', codigo: 'RED-501', nombre: 'Infraestructura de Redes', orden: 1, creado_en: '2026-09-01T10:15:00.000Z' },
      { id: 'asig-5', seccion_id: SEC_3_ID, area: 'academica', codigo: 'CON-601', nombre: 'Economía y Ciudadanía', orden: 1, creado_en: '2026-09-01T10:20:00.000Z' },
    ],
    competencias_academicas: [
      { id: 'comp-1', seccion_id: SEC_1_ID, asignatura_id: 'asig-1', codigo: 'C1', nombre: 'Resolución de problemas algebraicos y funcionales', orden: 1, created_at: '2026-09-05T09:00:00.000Z' },
      { id: 'comp-2', seccion_id: SEC_1_ID, asignatura_id: 'asig-2', codigo: 'C2', nombre: 'Comprensión y producción de textos argumentativos', orden: 2, created_at: '2026-09-05T09:10:00.000Z' },
    ],
    calificaciones_competencias: [
      { id: 'cg-1', estudiante_id: STU_1_ID, competencia_id: 'comp-1', periodo: 'P1', nota: 94, recuperacion_pedagogica: null, created_at: '2026-10-15T15:00:00.000Z' },
      { id: 'cg-2', estudiante_id: STU_2_ID, competencia_id: 'comp-1', periodo: 'P1', nota: 91, recuperacion_pedagogica: null, created_at: '2026-10-15T15:05:00.000Z' },
      { id: 'cg-3', estudiante_id: STU_3_ID, competencia_id: 'comp-1', periodo: 'P1', nota: 78, recuperacion_pedagogica: 84, created_at: '2026-10-15T15:10:00.000Z' },
      { id: 'cg-4', estudiante_id: STU_1_ID, competencia_id: 'comp-2', periodo: 'P1', nota: 89, recuperacion_pedagogica: null, created_at: '2026-10-16T15:00:00.000Z' },
    ],
    calificaciones_periodo: [
      { id: 'cp-1', estudiante_id: STU_1_ID, periodo: 'P1', resultado_aprendizaje: 'RA1 · Lógica y algoritmos', nota: 95, created_at: '2026-10-20T14:00:00.000Z' },
      { id: 'cp-2', estudiante_id: STU_2_ID, periodo: 'P1', resultado_aprendizaje: 'RA1 · Lógica y algoritmos', nota: 92, created_at: '2026-10-20T14:05:00.000Z' },
      { id: 'cp-3', estudiante_id: STU_5_ID, periodo: 'P1', resultado_aprendizaje: 'RA1 · Cableado estructurado', nota: 88, created_at: '2026-10-20T14:10:00.000Z' },
      { id: 'cp-4', estudiante_id: STU_7_ID, periodo: 'P1', resultado_aprendizaje: 'RA1 · Contabilidad básica', nota: 96, created_at: '2026-10-20T14:15:00.000Z' },
    ],
    resultados_aprendizaje: [
      { id: 'ra-1', seccion_id: SEC_1_ID, asignatura_id: 'asig-3', codigo: 'RA1', nombre: 'Diseñar algoritmos estructurados y pseudocódigo', peso: 40, orden: 1, created_at: '2026-09-06T09:00:00.000Z' },
      { id: 'ra-2', seccion_id: SEC_2_ID, asignatura_id: 'asig-4', codigo: 'RA1', nombre: 'Configurar redes locales cableadas e inalámbricas', peso: 50, orden: 1, created_at: '2026-09-06T09:15:00.000Z' },
    ],
    actividades_resultados_aprendizaje: [
      { id: 'act-1', resultado_aprendizaje_id: 'ra-1', codigo: 'ACT-01', nombre: 'Diagramas de flujo y condicionales', puntos_maximos: 30, orden: 1, created_at: '2026-09-20T10:00:00.000Z' },
      { id: 'act-2', resultado_aprendizaje_id: 'ra-1', codigo: 'ACT-02', nombre: 'Proyecto integrador en consola', puntos_maximos: 70, orden: 2, created_at: '2026-10-05T10:00:00.000Z' },
      { id: 'act-3', resultado_aprendizaje_id: 'ra-2', codigo: 'ACT-01', nombre: 'Certificación de puntos de red', puntos_maximos: 50, orden: 1, created_at: '2026-09-25T10:00:00.000Z' },
    ],
    calificaciones_actividades_resultados: [
      { id: 'car-1', estudiante_id: STU_1_ID, actividad_id: 'act-1', puntos: 28, created_at: '2026-10-12T11:00:00.000Z' },
      { id: 'car-2', estudiante_id: STU_1_ID, actividad_id: 'act-2', puntos: 66, created_at: '2026-10-18T11:00:00.000Z' },
      { id: 'car-3', estudiante_id: STU_2_ID, actividad_id: 'act-1', puntos: 29, created_at: '2026-10-12T11:10:00.000Z' },
      { id: 'car-4', estudiante_id: STU_5_ID, actividad_id: 'act-3', puntos: 47, created_at: '2026-10-14T11:00:00.000Z' },
    ],
    especificaciones_curriculares: [
      {
        id: 'esp-1',
        seccion_id: SEC_1_ID,
        asignatura_id: 'asig-1',
        area: 'academica',
        periodo: 'P1',
        contenidos: 'Funciones lineales, cuadráticas y modelado de datos escolares.',
        competencias_resultados: 'C1 · Pensamiento lógico y resolución de problemas.',
        estrategias: 'Aprendizaje basado en problemas y prácticas guiadas.',
        evidencias: 'Cuaderno de ejercicios y rúbrica de proyecto.',
        observaciones: 'Completado al 100% según calendario.',
        registrado_en: '2026-10-10T12:00:00.000Z',
      },
      {
        id: 'esp-2',
        seccion_id: SEC_1_ID,
        asignatura_id: 'asig-3',
        area: 'tecnica',
        periodo: 'P1',
        contenidos: 'Variables, estructuras de control, funciones y arreglos.',
        competencias_resultados: 'RA1 · Diseño de algoritmos estructurados.',
        estrategias: 'Taller en laboratorio de cómputo.',
        evidencias: 'Repositorio de prácticas evaluadas.',
        observaciones: '',
        registrado_en: '2026-10-11T12:00:00.000Z',
      },
    ],
    registros_experiencia_docente: [
      {
        id: 'exp-1',
        seccion_id: SEC_1_ID,
        asignatura_id: 'asig-3',
        area: 'tecnica',
        tipo: 'practica_docente',
        fecha: yesterday,
        periodo: 'P1',
        titulo: 'Taller colaborativo de depuración de algoritmos',
        descripcion: 'Los estudiantes trabajaron en parejas revisando casos de prueba reales.',
        estrategias: 'Revisión por pares con lista de cotejo.',
        evidencias: 'Bitácora de laboratorio',
        reflexion: 'Mejoró notablemente la detección temprana de errores lógicos.',
        registrado_en: '2026-11-10T16:00:00.000Z',
      },
    ],
    evaluaciones_especiales: [
      {
        id: 'ev-1',
        seccion_id: SEC_1_ID,
        estudiante_id: STU_3_ID,
        asignatura_id: 'asig-1',
        area: 'academica',
        tipo: 'completiva',
        anio_escolar: '2026-2027',
        fecha: yesterday,
        asistencia: 'presente',
        calificacion: 86,
        observaciones: 'Superó el mínimo requerido con tutoría previa.',
        registrado_en: '2026-11-20T14:00:00.000Z',
      },
    ],
    asistencia: [
      { id: 'att-1', seccion_id: SEC_1_ID, estudiante_id: STU_1_ID, fecha: currentDay, estado: 'presente', observacion: '', created_at: `${currentDay}T08:02:00.000Z` },
      { id: 'att-2', seccion_id: SEC_1_ID, estudiante_id: STU_2_ID, fecha: currentDay, estado: 'presente', observacion: '', created_at: `${currentDay}T08:03:00.000Z` },
      { id: 'att-3', seccion_id: SEC_1_ID, estudiante_id: STU_3_ID, fecha: currentDay, estado: 'tardanza', observacion: 'Llegó 15 minutos después del timbre.', created_at: `${currentDay}T08:15:00.000Z` },
      { id: 'att-4', seccion_id: SEC_1_ID, estudiante_id: STU_4_ID, fecha: currentDay, estado: 'excusa', observacion: 'Cita médica reportada por tutor.', created_at: `${currentDay}T08:05:00.000Z` },
      { id: 'att-5', seccion_id: SEC_2_ID, estudiante_id: STU_5_ID, fecha: currentDay, estado: 'presente', observacion: '', created_at: `${currentDay}T08:01:00.000Z` },
      { id: 'att-6', seccion_id: SEC_2_ID, estudiante_id: STU_6_ID, fecha: currentDay, estado: 'ausente', observacion: 'Sin notificación previa.', created_at: `${currentDay}T08:10:00.000Z` },
      { id: 'att-7', seccion_id: SEC_1_ID, estudiante_id: STU_3_ID, fecha: yesterday, estado: 'tardanza', observacion: 'Retraso en transporte.', created_at: `${yesterday}T08:18:00.000Z` },
      { id: 'att-8', seccion_id: SEC_1_ID, estudiante_id: STU_3_ID, fecha: twoDaysAgo, estado: 'tardanza', observacion: 'Ingreso en segunda hora.', created_at: `${twoDaysAgo}T08:22:00.000Z` },
      { id: 'att-9', seccion_id: SEC_1_ID, estudiante_id: STU_1_ID, fecha: yesterday, estado: 'presente', observacion: '', created_at: `${yesterday}T08:00:00.000Z` },
      { id: 'att-10', seccion_id: SEC_1_ID, estudiante_id: STU_1_ID, fecha: threeDaysAgo, estado: 'presente', observacion: '', created_at: `${threeDaysAgo}T08:00:00.000Z` },
    ],
    seguimientos_tardanzas: [
      {
        id: 'seg-1',
        asistencia_id: 'att-7',
        centro_id: CENTER_1_ID,
        seccion_id: SEC_1_ID,
        estudiante_id: STU_3_ID,
        motivo: 'Congestión vehicular en ruta matutina.',
        acuerdos: 'Salir 15 minutos antes y confirmar asistencia con orientación.',
        estado: 'atendido',
        registrado_por: USER_KENDRI_ID,
        atendido_por: USER_KENDRI_ID,
        atendido_en: `${yesterday}T10:30:00.000Z`,
        creado_en: `${yesterday}T10:30:00.000Z`,
        actualizado_en: `${yesterday}T10:30:00.000Z`,
      },
    ],
    avisos_estudiantes: [
      {
        id: 'av-1',
        incidencia_id: null,
        asistencia_id: 'att-1',
        estudiante_id: STU_1_ID,
        fecha: currentDay,
        titulo: 'Reconocimiento de puntualidad',
        mensaje: 'Excelente asistencia continua durante todo el mes.',
        registrado_por: USER_KENDRI_ID,
      },
    ],
    solicitudes_cambio_calificacion: [
      {
        id: 'sol-1',
        seccion_id: SEC_1_ID,
        estudiante_id: STU_3_ID,
        tipo_calificacion: 'Competencia C1',
        periodo: 'P1',
        seccion_etiqueta: '4to A',
        modulo_formativo: 'Desarrollo y Administración de Aplicaciones Informáticas',
        estudiante_nombre: 'Diego Castillo Núñez',
        docente_nombre: 'Laura Gómez',
        valor_anterior: '78',
        valor_propuesto: '84',
        motivo: 'Actualización tras entregar práctica de recuperación pedagógica.',
        estado: 'pendiente',
        solicitado_en: `${yesterday}T14:20:00.000Z`,
        resuelto_en: null,
        motivo_resolucion: '',
      },
      {
        id: 'sol-2',
        seccion_id: SEC_2_ID,
        estudiante_id: STU_5_ID,
        tipo_calificacion: 'Actividad ACT-01',
        periodo: 'P1',
        seccion_etiqueta: '5to B',
        modulo_formativo: 'Soporte de Redes y Sistemas Informáticos',
        estudiante_nombre: 'Camila Santos Peña',
        docente_nombre: 'Carlos Ramírez',
        valor_anterior: '43',
        valor_propuesto: '47',
        motivo: 'Corrección de sumatoria en rúbrica de laboratorio.',
        estado: 'aprobada',
        solicitado_en: `${threeDaysAgo}T11:00:00.000Z`,
        resuelto_en: `${twoDaysAgo}T09:15:00.000Z`,
        motivo_resolucion: 'Verificado con acta de laboratorio.',
      },
    ],
    auditoria_calificaciones: [
      {
        id: 'aud-1',
        seccion_id: SEC_2_ID,
        centro: 'Politécnico Prof. Juan Bosch',
        seccion_etiqueta: '5to B',
        modulo_formativo: 'Soporte de Redes y Sistemas Informáticos',
        estudiante_nombre: 'Camila Santos Peña',
        actor_nombre: 'Kendri Martínez',
        accion: 'aprobacion_rectificacion',
        detalles: '43 → 47 en ACT-01 (P1)',
        creado_en: `${twoDaysAgo}T09:15:00.000Z`,
      },
      {
        id: 'aud-2',
        seccion_id: SEC_1_ID,
        centro: 'Politécnico Prof. Juan Bosch',
        seccion_etiqueta: '4to A',
        modulo_formativo: 'Desarrollo y Administración de Aplicaciones Informáticas',
        estudiante_nombre: 'Mateo Pérez Almonte',
        actor_nombre: 'Laura Gómez',
        accion: 'registro_calificacion',
        detalles: 'Nota 94 registrada en Competencia C1 (P1)',
        creado_en: `${threeDaysAgo}T15:00:00.000Z`,
      },
    ],
    incidencias: [
      {
        id: 'inc-1',
        centro_id: CENTER_1_ID,
        seccion_id: SEC_1_ID,
        estudiante_id: STU_3_ID,
        fecha: yesterday,
        tipo_afectado: 'estudiante',
        referencia_afectado: 'Entrada principal',
        categoria: 'convivencia',
        descripcion: 'Llegadas reiteradas después de la hora de inicio en el bloque matutino.',
        acciones_tomadas: 'Conversación inicial con el estudiante y registro en seguimiento.',
        seguimiento: 'Pendiente reunión breve con tutor.',
        estado: 'en_proceso',
        creado_por: USER_KENDRI_ID,
        creado_en: `${yesterday}T09:00:00.000Z`,
        actualizado_en: `${yesterday}T09:00:00.000Z`,
      },
      {
        id: 'inc-2',
        centro_id: CENTER_1_ID,
        seccion_id: SEC_2_ID,
        estudiante_id: null,
        fecha: twoDaysAgo,
        tipo_afectado: 'infraestructura',
        referencia_afectado: 'Laboratorio de Redes B-2',
        categoria: 'infraestructura',
        descripcion: 'Revisión preventiva de switch principal y puntos de energía.',
        acciones_tomadas: 'Mantenimiento completado por soporte técnico.',
        seguimiento: 'Operativo al 100%.',
        estado: 'resuelto',
        creado_por: USER_COORD_ID,
        creado_en: `${twoDaysAgo}T13:10:00.000Z`,
        actualizado_en: `${yesterday}T10:00:00.000Z`,
      },
    ],
    incidencias_evidencias: [],
    cierres_anuales: [
      {
        id: 'ca-1',
        centro_id: CENTER_1_ID,
        seccion_id: SEC_3_ID,
        estudiante_id: STU_7_ID,
        anio_escolar: '2025-2026',
        resultado: 'aprobado',
        observaciones: 'Excelencia académica en cierre del período anterior.',
        registrado_por: USER_KENDRI_ID,
        registrado_en: '2026-06-28T16:00:00.000Z',
      },
    ],
    suscripciones_centros: [
      {
        centro_id: CENTER_1_ID,
        plan: 'Institucional Plus (Demo Local)',
        estado: 'activo',
        vigente_desde: '2026-08-01',
        vigente_hasta: '2027-07-31',
        cupo_matriculas: 650,
        monto_mensual: 0,
        moneda: 'DOP',
        contacto_facturacion: 'kendri@registro.edu.do',
        notas: 'Entorno desconectado en modo demostración local.',
        actualizado_en: '2026-08-15T10:00:00.000Z',
      },
    ],
    facturas_centros: [
      {
        id: 'fac-1',
        centro_id: CENTER_1_ID,
        referencia: 'FAC-2026-001',
        periodo: `${monthPrefix}`,
        emitida_en: `${monthPrefix}-01`,
        vence_en: `${monthPrefix}-15`,
        monto: 0,
        moneda: 'DOP',
        estado: 'pagada',
        pagada_en: `${monthPrefix}-02`,
        referencia_pago: 'DEMO-LOCAL',
        notas: 'Licencia local de prueba.',
      },
    ],
    roles_personalizados_centro: [
      {
        id: 'rol-1',
        centro_id: CENTER_1_ID,
        nombre: 'Docente de Área Técnica',
        descripcion: 'Acceso a secciones asignadas, asistencia y calificaciones técnicas.',
        creado_por: USER_KENDRI_ID,
        creado_en: '2026-08-20T10:00:00.000Z',
      },
    ],
    permisos_roles_personalizados: [
      { rol_id: 'rol-1', modulo: 'secciones', accion: 'ver' },
      { rol_id: 'rol-1', modulo: 'estudiantes', accion: 'ver' },
      { rol_id: 'rol-1', modulo: 'asistencia', accion: 'ver' },
      { rol_id: 'rol-1', modulo: 'asistencia', accion: 'crear' },
      { rol_id: 'rol-1', modulo: 'curriculo_tecnico', accion: 'ver' },
      { rol_id: 'rol-1', modulo: 'calificaciones_tecnicas', accion: 'ver' },
      { rol_id: 'rol-1', modulo: 'calificaciones_tecnicas', accion: 'crear' },
    ],
    asignaciones_roles_personalizados: [
      {
        centro_id: CENTER_1_ID,
        rol_id: 'rol-1',
        user_id: USER_DOCENTE_ID,
        seccion_id: SEC_1_ID,
        asignado_por: USER_KENDRI_ID,
        asignado_en: '2026-08-21T09:00:00.000Z',
      },
    ],
    coordinaciones_area: [
      {
        id: 'coord-1',
        centro_id: CENTER_1_ID,
        user_id: USER_COORD_ID,
        area: 'tecnica',
        asignado_por: USER_KENDRI_ID,
        asignado_en: '2026-08-22T09:00:00.000Z',
      },
    ],
    notificaciones_centro: [
      {
        id: 'not-1',
        centro_id: CENTER_1_ID,
        destinatario_id: USER_KENDRI_ID,
        tipo: 'rectificacion',
        titulo: 'Solicitud de rectificación pendiente',
        mensaje: 'Laura Gómez solicitó actualizar una calificación en 4to A.',
        destino: 'kendri@registro.edu.do',
        leida_en: null,
        email_estado: 'enviado',
        creado_en: `${yesterday}T14:25:00.000Z`,
      },
      {
        id: 'not-2',
        centro_id: CENTER_1_ID,
        destinatario_id: USER_KENDRI_ID,
        tipo: 'asistencia',
        titulo: 'Alerta de tardanzas frecuentes',
        mensaje: 'Un estudiante de 4to A acumula 3 tardanzas registradas esta semana.',
        destino: 'kendri@registro.edu.do',
        leida_en: null,
        email_estado: 'pendiente',
        creado_en: `${currentDay}T08:20:00.000Z`,
      },
    ],
    auditoria_miembros_centros: [
      {
        id: 'am-1',
        centro_id: CENTER_1_ID,
        target_user_id: USER_DOCENTE_ID,
        actor_id: USER_KENDRI_ID,
        accion: 'asignar_rol:docente',
        ocurrido_en: '2026-08-18T11:20:00.000Z',
      },
    ],
    auditoria_plataforma_saas: [
      {
        id: 'ap-1',
        centro_id: CENTER_1_ID,
        entidad: 'modo_offline',
        entidad_id: CENTER_1_ID,
        accion: 'inicializacion_local',
        detalles: 'Entorno local sin conexión a base de datos externa.',
        ocurrido_en: `${currentDay}T08:00:00.000Z`,
      },
    ],
    comunidad_publicaciones: [
      {
        id: 'post-1',
        centro_id: CENTER_1_ID,
        autor_id: USER_KENDRI_ID,
        contenido: 'Bienvenidos al nuevo ciclo escolar 2026-2027. Recuerden revisar el calendario de prácticas técnicas y evaluaciones de período.',
        imagen_path: null,
        created_at: `${yesterday}T10:00:00.000Z`,
      },
      {
        id: 'post-2',
        centro_id: CENTER_1_ID,
        autor_id: USER_COORD_ID,
        contenido: 'El laboratorio de redes B-2 ya está habilitado con los nuevos equipos para las prácticas de 5to B.',
        imagen_path: null,
        created_at: `${twoDaysAgo}T15:30:00.000Z`,
      },
    ],
    comunidad_reacciones: [
      { id: 'react-1', publicacion_id: 'post-1', usuario_id: USER_DOCENTE_ID, created_at: `${yesterday}T11:00:00.000Z` },
    ],
    comunidad_comentarios: [
      {
        id: 'com-1',
        publicacion_id: 'post-1',
        autor_id: USER_DOCENTE_ID,
        contenido: 'Excelente inicio de año escolar para toda la comunidad.',
        created_at: `${yesterday}T11:15:00.000Z`,
      },
    ],
    comunidad_reportes: [],
    comunidad_grupos: [
      {
        id: 'grp-1',
        centro_id: CENTER_1_ID,
        nombre: 'Equipo Docente Informática',
        descripcion: 'Coordinación de proyectos integradores y prácticas de laboratorio.',
        moderador_id: USER_KENDRI_ID,
        created_at: '2026-09-02T09:00:00.000Z',
      },
      {
        id: 'grp-2',
        centro_id: CENTER_1_ID,
        nombre: 'Orientación y Convivencia',
        descripcion: 'Seguimiento estudiantil y actividades de bienestar escolar.',
        moderador_id: USER_COORD_ID,
        created_at: '2026-09-05T09:00:00.000Z',
      },
    ],
    comunidad_grupos_miembros: [
      { id: 'gm-1', grupo_id: 'grp-1', usuario_id: USER_KENDRI_ID, created_at: '2026-09-02T09:00:00.000Z' },
      { id: 'gm-2', grupo_id: 'grp-1', usuario_id: USER_DOCENTE_ID, created_at: '2026-09-02T09:05:00.000Z' },
    ],
    comunidad_mensajes_grupos: [
      {
        id: 'gmsg-1',
        grupo_id: 'grp-1',
        autor_id: USER_KENDRI_ID,
        contenido: 'Compartan por aquí las rúbricas actualizadas del primer período.',
        created_at: `${yesterday}T13:00:00.000Z`,
      },
    ],
    comunidad_eventos: [
      {
        id: 'evt-1',
        centro_id: CENTER_1_ID,
        grupo_id: null,
        creador_id: USER_KENDRI_ID,
        titulo: 'Feria de Innovación Tecnológica Escolar',
        descripcion: 'Presentación de proyectos de 4to, 5to y 6to grado ante familias y docentes.',
        lugar: 'Salón Multiusos del Politécnico',
        inicia_en: new Date(Date.now() + 7 * 86400000).toISOString(),
        termina_en: null,
      },
    ],
    comunidad_solicitudes_mensaje: [],
    comunidad_mensajes_privados: [],
    storage_files: {},
  }
}

function loadDatabase() {
  const storage = getStorage()
  if (storage) {
    try {
      const raw = storage.getItem(DB_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.centros_educativos)) {
          return parsed
        }
      }
    } catch {
      // Fallback to fresh seed
    }
  }
  const seed = createSeedDatabase()
  saveDatabase(seed)
  return seed
}

function saveDatabase(db) {
  const storage = getStorage()
  if (storage) {
    try {
      storage.setItem(DB_STORAGE_KEY, JSON.stringify(db))
    } catch {
      // Ignore storage quota errors in demo mode
    }
  }
}

function loadSession() {
  const storage = getStorage()
  if (storage) {
    try {
      const raw = storage.getItem(SESSION_STORAGE_KEY)
      if (raw) return JSON.parse(raw)
    } catch {
      return null
    }
  }
  return null
}

function saveSession(session) {
  const storage = getStorage()
  if (storage) {
    try {
      if (session) storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
      else storage.removeItem(SESSION_STORAGE_KEY)
    } catch {
      // Ignore storage errors
    }
  }
}

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value))
}

function compareValues(a, b) {
  if (a === b) return 0
  if (a === null || a === undefined) return 1
  if (b === null || b === undefined) return -1
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b), 'es', { numeric: true })
}

function fileToDataUrl(file) {
  return new Promise((resolve) => {
    if (typeof FileReader !== 'undefined' && file instanceof Blob) {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () => resolve('')
      reader.readAsDataURL(file)
      return
    }
    resolve('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=')
  })
}

export function createOfflineSupabaseClient() {
  let db = loadDatabase()
  let currentSession = loadSession()
  const listeners = new Set()

  function notifyAuth(event, session) {
    for (const listener of listeners) {
      try {
        listener(event, clone(session))
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  function buildSessionForUser(user) {
    if (!user) return null
    return {
      access_token: `offline-token-${user.id}`,
      token_type: 'bearer',
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        user_metadata: clone(user.user_metadata || {}),
      },
    }
  }

  function currentUserId() {
    return currentSession?.user?.id || null
  }

  function tableOf(name) {
    if (!Array.isArray(db[name])) db[name] = []
    return db[name]
  }

  function enrichNewRow(tableName, item) {
    const nowIso = new Date().toISOString()
    const uid = currentUserId()
    const row = { ...clone(item) }
    if (!row.id && tableName !== 'suscripciones_centros' && tableName !== 'miembros_centros' && tableName !== 'asignaciones_roles_personalizados') {
      row.id = uuid()
    }
    if (!row.created_at && ['estudiantes', 'secciones', 'asistencia', 'calificaciones_periodo', 'competencias_academicas', 'calificaciones_competencias', 'resultados_aprendizaje', 'actividades_resultados_aprendizaje', 'calificaciones_actividades_resultados', 'comunidad_publicaciones', 'comunidad_reacciones', 'comunidad_comentarios', 'comunidad_grupos', 'comunidad_grupos_miembros', 'comunidad_mensajes_grupos', 'comunidad_solicitudes_mensaje', 'comunidad_mensajes_privados'].includes(tableName)) {
      row.created_at = nowIso
    }
    if (!row.creado_en && ['asignaturas_centro', 'incidencias', 'incidencias_evidencias', 'notificaciones_centro', 'roles_personalizados_centro', 'seguimientos_tardanzas'].includes(tableName)) {
      row.creado_en = nowIso
    }
    if (!row.registrado_en && ['especificaciones_curriculares', 'registros_experiencia_docente', 'evaluaciones_especiales', 'cierres_anuales'].includes(tableName)) {
      row.registrado_en = nowIso
    }
    if (tableName === 'incidencias' || tableName === 'seguimientos_tardanzas') {
      row.actualizado_en = nowIso
    }
    if (uid) {
      if (['comunidad_publicaciones', 'comunidad_comentarios', 'comunidad_mensajes_grupos', 'comunidad_mensajes_privados'].includes(tableName) && !row.autor_id) {
        row.autor_id = uid
      }
      if (tableName === 'comunidad_eventos' && !row.creador_id) row.creador_id = uid
      if (tableName === 'comunidad_reportes' && !row.reportado_por) row.reportado_por = uid
      if (tableName === 'seguimientos_tardanzas' && !row.registrado_por) row.registrado_por = uid
    }
    return row
  }

  function createQueryBuilder(tableName) {
    const state = {
      operation: 'select',
      selectOptions: {},
      payload: null,
      upsertOptions: null,
      filters: [],
      orders: [],
      rangeBounds: null,
      limitCount: null,
      singleMode: null, // 'single' | 'maybeSingle'
      returnRows: false,
    }

    function applyFilters(rows) {
      return rows.filter((row) => state.filters.every((fn) => fn(row)))
    }

    function execute() {
      try {
        const rows = tableOf(tableName)
        let working = []

        if (state.operation === 'select') {
          working = applyFilters(rows)
        } else if (state.operation === 'insert') {
          const items = Array.isArray(state.payload) ? state.payload : [state.payload]
          const inserted = items.map((item) => enrichNewRow(tableName, item))
          rows.push(...inserted)
          saveDatabase(db)
          working = inserted
        } else if (state.operation === 'upsert') {
          const items = Array.isArray(state.payload) ? state.payload : [state.payload]
          const conflictKeys = String(state.upsertOptions?.onConflict || 'id')
            .split(',')
            .map((key) => key.trim())
            .filter(Boolean)
          const affected = []
          for (const item of items) {
            const matchIdx = rows.findIndex((existing) =>
              conflictKeys.every((key) => item[key] !== undefined && existing[key] === item[key]),
            )
            if (matchIdx >= 0) {
              rows[matchIdx] = { ...rows[matchIdx], ...clone(item) }
              affected.push(rows[matchIdx])
            } else {
              const inserted = enrichNewRow(tableName, item)
              rows.push(inserted)
              affected.push(inserted)
            }
          }
          saveDatabase(db)
          working = affected
        } else if (state.operation === 'update') {
          const matched = []
          for (let i = 0; i < rows.length; i += 1) {
            if (state.filters.every((fn) => fn(rows[i]))) {
              const updated = { ...rows[i], ...clone(state.payload) }
              if (tableName === 'seguimientos_tardanzas' && updated.estado === 'atendido' && !updated.atendido_en) {
                updated.atendido_en = new Date().toISOString()
                updated.atendido_por = currentUserId()
              }
              if (['incidencias', 'seguimientos_tardanzas', 'suscripciones_centros'].includes(tableName)) {
                updated.actualizado_en = new Date().toISOString()
              }
              rows[i] = updated
              matched.push(updated)
            }
          }
          saveDatabase(db)
          working = matched
        } else if (state.operation === 'delete') {
          const kept = []
          const removed = []
          for (const row of rows) {
            if (state.filters.every((fn) => fn(row))) removed.push(row)
            else kept.push(row)
          }
          db[tableName] = kept
          saveDatabase(db)
          working = removed
        }

        if (state.orders.length) {
          working = [...working].sort((left, right) => {
            for (const { column, ascending } of state.orders) {
              const cmp = compareValues(left[column], right[column])
              if (cmp !== 0) return ascending ? cmp : -cmp
            }
            return 0
          })
        }

        const totalCount = working.length

        if (state.rangeBounds) {
          const [from, to] = state.rangeBounds
          working = working.slice(from, to + 1)
        } else if (state.limitCount !== null) {
          working = working.slice(0, state.limitCount)
        }

        if (state.operation === 'select' && state.selectOptions?.head) {
          return { data: null, count: totalCount, error: null }
        }

        if (state.singleMode === 'single') {
          if (!working.length) {
            return { data: null, error: { message: `No se encontró ningún registro en ${tableName}.`, code: 'PGRST116' } }
          }
          return { data: clone(working[0]), error: null }
        }

        if (state.singleMode === 'maybeSingle') {
          return { data: working.length ? clone(working[0]) : null, error: null }
        }

        if (state.operation !== 'select' && !state.returnRows) {
          return { data: null, error: null }
        }

        return {
          data: clone(working),
          count: state.selectOptions?.count === 'exact' ? totalCount : undefined,
          error: null,
        }
      } catch (err) {
        return { data: null, error: { message: err?.message || 'Error en base de datos local.' } }
      }
    }

    const builder = {
      select(_columns = '*', options = {}) {
        if (state.operation === 'select') {
          state.selectOptions = options || {}
        } else {
          state.returnRows = true
        }
        return builder
      },
      insert(payload) {
        state.operation = 'insert'
        state.payload = payload
        return builder
      },
      upsert(payload, options = {}) {
        state.operation = 'upsert'
        state.payload = payload
        state.upsertOptions = options
        return builder
      },
      update(payload) {
        state.operation = 'update'
        state.payload = payload
        return builder
      },
      delete() {
        state.operation = 'delete'
        return builder
      },
      eq(column, value) {
        state.filters.push((row) => row?.[column] === value)
        return builder
      },
      in(column, values) {
        const allowed = new Set(values || [])
        state.filters.push((row) => allowed.has(row?.[column]))
        return builder
      },
      gte(column, value) {
        state.filters.push((row) => row?.[column] !== undefined && row?.[column] !== null && String(row[column]) >= String(value))
        return builder
      },
      lt(column, value) {
        state.filters.push((row) => row?.[column] !== undefined && row?.[column] !== null && String(row[column]) < String(value))
        return builder
      },
      order(column, options = {}) {
        state.orders.push({ column, ascending: options.ascending !== false })
        return builder
      },
      range(from, to) {
        state.rangeBounds = [from, to]
        return builder
      },
      limit(count) {
        state.limitCount = count
        return builder
      },
      single() {
        state.singleMode = 'single'
        return builder
      },
      maybeSingle() {
        state.singleMode = 'maybeSingle'
        return builder
      },
      then(resolve, reject) {
        return Promise.resolve(execute()).then(resolve, reject)
      },
    }

    return builder
  }

  function communityProfileForUser(uid, requestedCenterId = null) {
    const profile = db.profiles.find((item) => item.id === uid)
    const memberships = db.miembros_centros.filter((item) => item.user_id === uid)
    const studentAccount = db.cuentas_estudiantes.find((item) => item.user_id === uid)
    const nombreCompleto = [profile?.nombre, profile?.apellidos].filter(Boolean).join(' ') || 'Usuario'

    if (memberships.length) {
      const targetMembership = (requestedCenterId
        ? memberships.find((item) => item.centro_id === requestedCenterId)
        : null) || memberships[0]
      const center = db.centros_educativos.find((item) => item.id === targetMembership.centro_id)
      const roles = [...new Set(memberships.filter((m) => m.centro_id === targetMembership.centro_id).map((m) => m.rol))]
      return {
        user_id: uid,
        nombre_completo: nombreCompleto,
        rol: roles.join(' · ') || profile?.rol || 'Personal',
        centro_id: targetMembership.centro_id,
        centro_nombre: center?.nombre || 'Centro educativo',
      }
    }

    if (studentAccount) {
      const student = db.estudiantes.find((item) => item.id === studentAccount.estudiante_id)
      const section = db.secciones.find((item) => item.id === student?.seccion_id)
      const center = db.centros_educativos.find((item) => item.id === section?.centro_id)
      return {
        user_id: uid,
        nombre_completo: student ? `${student.nombres} ${student.apellidos}`.trim() : nombreCompleto,
        rol: 'Estudiante',
        centro_id: center?.id || CENTER_1_ID,
        centro_nombre: center?.nombre || 'Centro educativo',
      }
    }

    return null
  }

  async function runRpc(name, params = {}) {
    const uid = currentUserId()

    if (name === 'permisos_usuario_secciones') {
      const sectionIds = params.p_seccion_ids || []
      const allModules = [
        'secciones', 'estudiantes', 'asistencia', 'curriculo',
        'calificaciones_academicas', 'curriculo_tecnico', 'calificaciones_tecnicas', 'incidencias',
      ]
      const allActions = ['ver', 'crear', 'editar', 'eliminar']
      const map = {}
      const userMemberships = db.miembros_centros.filter((m) => m.user_id === uid)
      const isManager = userMemberships.some((m) => ['administrador', 'director'].includes(String(m.rol || '').toLowerCase()))

      for (const sectionId of sectionIds) {
        if (isManager) {
          map[sectionId] = allModules.flatMap((modulo) =>
            allActions.map((accion) => ({ modulo, accion })),
          )
        } else {
          const assignments = db.asignaciones_roles_personalizados.filter(
            (a) => a.user_id === uid && (!a.seccion_id || a.seccion_id === sectionId),
          )
          const roleIds = new Set(assignments.map((a) => a.rol_id))
          map[sectionId] = db.permisos_roles_personalizados
            .filter((p) => roleIds.has(p.rol_id))
            .map(({ modulo, accion }) => ({ modulo, accion }))
        }
      }
      return { data: map, error: null }
    }

    if (name === 'guardar_rol_personalizado') {
      const { p_centro_id, p_rol_id, p_nombre, p_descripcion, p_permisos } = params
      let roleId = p_rol_id
      if (roleId) {
        db.roles_personalizados_centro = db.roles_personalizados_centro.map((role) =>
          role.id === roleId ? { ...role, nombre: p_nombre, descripcion: p_descripcion } : role,
        )
        db.permisos_roles_personalizados = db.permisos_roles_personalizados.filter((p) => p.rol_id !== roleId)
      } else {
        roleId = uuid()
        db.roles_personalizados_centro.push({
          id: roleId,
          centro_id: p_centro_id,
          nombre: p_nombre,
          descripcion: p_descripcion,
          creado_por: uid,
          creado_en: new Date().toISOString(),
        })
      }
      for (const perm of p_permisos || []) {
        db.permisos_roles_personalizados.push({ rol_id: roleId, modulo: perm.modulo, accion: perm.accion })
      }
      saveDatabase(db)
      return { data: roleId, error: null }
    }

    if (name === 'asignar_rol_personalizado') {
      const { p_centro_id, p_rol_id, p_user_id, p_seccion_id } = params
      const exists = db.asignaciones_roles_personalizados.some(
        (item) => item.centro_id === p_centro_id && item.rol_id === p_rol_id && item.user_id === p_user_id && item.seccion_id === p_seccion_id,
      )
      if (!exists) {
        db.asignaciones_roles_personalizados.push({
          centro_id: p_centro_id,
          rol_id: p_rol_id,
          user_id: p_user_id,
          seccion_id: p_seccion_id,
          asignado_por: uid,
          asignado_en: new Date().toISOString(),
        })
        saveDatabase(db)
      }
      return { data: null, error: null }
    }

    if (name === 'retirar_asignacion_rol_personalizado') {
      const { p_centro_id, p_rol_id, p_user_id, p_seccion_id } = params
      db.asignaciones_roles_personalizados = db.asignaciones_roles_personalizados.filter(
        (item) => !(item.centro_id === p_centro_id && item.rol_id === p_rol_id && item.user_id === p_user_id && item.seccion_id === p_seccion_id),
      )
      saveDatabase(db)
      return { data: null, error: null }
    }

    if (name === 'gestionar_rol_miembro_centro') {
      const { p_centro_id, p_user_id, p_rol, p_asignar } = params
      if (p_asignar) {
        const exists = db.miembros_centros.some(
          (m) => m.centro_id === p_centro_id && m.user_id === p_user_id && m.rol === p_rol,
        )
        if (!exists) {
          db.miembros_centros.push({
            centro_id: p_centro_id,
            user_id: p_user_id,
            rol: p_rol,
            assigned_by: uid,
            assigned_at: new Date().toISOString(),
          })
        }
      } else {
        db.miembros_centros = db.miembros_centros.filter(
          (m) => !(m.centro_id === p_centro_id && m.user_id === p_user_id && m.rol === p_rol),
        )
      }
      db.auditoria_miembros_centros.unshift({
        id: uuid(),
        centro_id: p_centro_id,
        target_user_id: p_user_id,
        actor_id: uid,
        accion: `${p_asignar ? 'asignar' : 'retirar'}_rol:${p_rol}`,
        ocurrido_en: new Date().toISOString(),
      })
      saveDatabase(db)
      return { data: null, error: null }
    }

    if (name === 'eliminar_inscripcion_erronea') {
      const studentId = params.p_estudiante_id
      const student = db.estudiantes.find((item) => item.id === studentId)
      if (!student) return { data: { deleted: false, reason: 'not_found' }, error: null }

      const related = []
      if (db.asistencia.some((item) => item.estudiante_id === studentId)) related.push('asistencia')
      if (db.calificaciones_competencias.some((item) => item.estudiante_id === studentId)) related.push('calificaciones académicas')
      if (db.calificaciones_periodo.some((item) => item.estudiante_id === studentId)) related.push('calificaciones por período')
      if (db.calificaciones_actividades_resultados.some((item) => item.estudiante_id === studentId)) related.push('calificaciones técnicas')
      if (db.evaluaciones_especiales.some((item) => item.estudiante_id === studentId)) related.push('evaluaciones especiales')
      if (db.incidencias.some((item) => item.estudiante_id === studentId)) related.push('incidencias')
      if (db.cierres_anuales.some((item) => item.estudiante_id === studentId)) related.push('cierre anual')

      if (related.length) {
        return { data: { deleted: false, related }, error: null }
      }
      db.estudiantes = db.estudiantes.filter((item) => item.id !== studentId)
      db.cuentas_estudiantes = db.cuentas_estudiantes.filter((item) => item.estudiante_id !== studentId)
      saveDatabase(db)
      return { data: { deleted: true }, error: null }
    }

    if (name === 'marcar_notificaciones_leidas') {
      const ids = new Set(params.p_ids || [])
      const nowIso = new Date().toISOString()
      db.notificaciones_centro = db.notificaciones_centro.map((item) =>
        ids.has(item.id) ? { ...item, leida_en: nowIso } : item,
      )
      saveDatabase(db)
      return { data: null, error: null }
    }

    if (name === 'portal_estudiante_resumen') {
      const link = db.cuentas_estudiantes.find((item) => item.user_id === uid)
      const student = link ? db.estudiantes.find((item) => item.id === link.estudiante_id) : null
      if (!student) return { data: null, error: { message: 'No se encontró un expediente vinculado.' } }
      const section = db.secciones.find((item) => item.id === student.seccion_id) || null
      const center = section ? db.centros_educativos.find((item) => item.id === section.centro_id) || null : null
      const subjectById = new Map(db.asignaturas_centro.map((item) => [item.id, item]))
      const compById = new Map(db.competencias_academicas.map((item) => [item.id, item]))
      const actById = new Map(db.actividades_resultados_aprendizaje.map((item) => [item.id, item]))
      const raById = new Map(db.resultados_aprendizaje.map((item) => [item.id, item]))

      const attendance = db.asistencia
        .filter((item) => item.estudiante_id === student.id)
        .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))
      const periodGrades = db.calificaciones_periodo
        .filter((item) => item.estudiante_id === student.id)
        .map((item) => ({ ...item, resultado: item.resultado_aprendizaje }))
      const academicGrades = db.calificaciones_competencias
        .filter((item) => item.estudiante_id === student.id)
        .map((item) => {
          const comp = compById.get(item.competencia_id)
          const subject = comp ? subjectById.get(comp.asignatura_id) : null
          return {
            ...item,
            asignatura: subject?.nombre || '',
            competencia: comp?.nombre || 'Competencia',
          }
        })
      const technicalGrades = db.calificaciones_actividades_resultados
        .filter((item) => item.estudiante_id === student.id)
        .map((item) => {
          const act = actById.get(item.actividad_id)
          const ra = act ? raById.get(act.resultado_aprendizaje_id) : null
          const subject = ra ? subjectById.get(ra.asignatura_id) : null
          return {
            ...item,
            asignatura: subject?.nombre || '',
            resultado: ra?.nombre || 'Resultado',
            actividad: act?.nombre || 'Actividad',
            puntos_maximos: act?.puntos_maximos ?? 100,
          }
        })
      const specialEvaluations = db.evaluaciones_especiales
        .filter((item) => item.estudiante_id === student.id)
        .map((item) => ({ ...item, asignatura: subjectById.get(item.asignatura_id)?.nombre || 'Asignatura' }))
      const notices = db.avisos_estudiantes.filter((item) => item.estudiante_id === student.id)

      return {
        data: clone({
          student,
          section,
          center,
          attendance,
          periodGrades,
          academicGrades,
          technicalGrades,
          specialEvaluations,
          notices,
        }),
        error: null,
      }
    }

    if (name === 'comunidad_perfil_actual') {
      const profile = communityProfileForUser(uid, params.p_centro_id || null)
      return { data: profile ? [profile] : [], error: null }
    }

    if (name === 'comunidad_centros_red') {
      return {
        data: db.centros_educativos.map((c) => ({ centro_id: c.id, centro_nombre: c.nombre })),
        error: null,
      }
    }

    if (name === 'comunidad_perfiles_comentarios') {
      const authorIds = [...new Set(params.p_autores || [])]
      const profiles = authorIds
        .map((authorId) => communityProfileForUser(authorId))
        .filter(Boolean)
      return { data: profiles, error: null }
    }

    if (name === 'comunidad_directorio') {
      const term = String(params.p_query || '').trim().toLowerCase()
      const limit = params.p_limit || 50
      const allProfiles = db.profiles
        .map((item) => communityProfileForUser(item.id))
        .filter(Boolean)
        .filter((item) => !term || item.nombre_completo.toLowerCase().includes(term) || item.rol.toLowerCase().includes(term))
        .slice(0, limit)
      return { data: allProfiles, error: null }
    }

    if (name === 'comunidad_feed') {
      const limit = params.p_limit || 30
      const sorted = [...db.comunidad_publicaciones]
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
        .slice(0, limit)
        .map((post) => {
          const author = communityProfileForUser(post.autor_id, post.centro_id)
          const center = db.centros_educativos.find((c) => c.id === post.centro_id)
          const reactions = db.comunidad_reacciones.filter((r) => r.publicacion_id === post.id)
          const comments = db.comunidad_comentarios.filter((c) => c.publicacion_id === post.id)
          return {
            ...post,
            autor_nombre: author?.nombre_completo || 'Usuario',
            autor_rol: author?.rol || 'Miembro',
            centro_nombre: center?.nombre || 'Centro educativo',
            total_reacciones: reactions.length,
            total_comentarios: comments.length,
            reaccion_usuario: reactions.some((r) => r.usuario_id === uid),
          }
        })
      return { data: sorted, error: null }
    }

    if (name === 'comunidad_crear_grupo') {
      const group = {
        id: uuid(),
        centro_id: params.p_centro_id,
        nombre: params.p_nombre,
        descripcion: params.p_descripcion,
        moderador_id: uid,
        created_at: new Date().toISOString(),
      }
      db.comunidad_grupos.push(group)
      if (uid) {
        db.comunidad_grupos_miembros.push({
          id: uuid(),
          grupo_id: group.id,
          usuario_id: uid,
          created_at: new Date().toISOString(),
        })
      }
      saveDatabase(db)
      return { data: group.id, error: null }
    }

    return { data: null, error: { message: `RPC local no implementada: ${name}` } }
  }

  return {
    auth: {
      async getSession() {
        return { data: { session: clone(currentSession) }, error: null }
      },
      async getUser() {
        return { data: { user: clone(currentSession?.user || null) }, error: null }
      },
      onAuthStateChange(callback) {
        listeners.add(callback)
        return {
          data: {
            subscription: {
              unsubscribe() {
                listeners.delete(callback)
              },
            },
          },
        }
      },
      async signInWithPassword({ email, password }) {
        const identifier = String(email || '').trim().toLowerCase()
        const secret = String(password || '')
        const matched = db.users.find(
          (user) =>
            (user.username.toLowerCase() === identifier || user.email.toLowerCase() === identifier)
            && user.password === secret,
        )
        if (!matched) {
          return {
            data: { user: null, session: null },
            error: { message: 'Usuario o clave incorrectos. Para probar ingresa con usuario "kendri" y clave "2580".' },
          }
        }
        currentSession = buildSessionForUser(matched)
        saveSession(currentSession)
        notifyAuth('SIGNED_IN', currentSession)
        return { data: { user: clone(currentSession.user), session: clone(currentSession) }, error: null }
      },
      async signOut() {
        currentSession = null
        saveSession(null)
        notifyAuth('SIGNED_OUT', null)
        return { error: null }
      },
      async updateUser(attrs = {}) {
        const uid = currentUserId()
        const idx = db.users.findIndex((u) => u.id === uid)
        if (idx < 0) return { data: { user: null }, error: { message: 'No hay sesión activa.' } }
        if (attrs.password) db.users[idx].password = attrs.password
        if (attrs.data) {
          db.users[idx].user_metadata = { ...(db.users[idx].user_metadata || {}), ...attrs.data }
        }
        currentSession = buildSessionForUser(db.users[idx])
        saveDatabase(db)
        saveSession(currentSession)
        notifyAuth('USER_UPDATED', currentSession)
        return { data: { user: clone(currentSession.user) }, error: null }
      },
      async resetPasswordForEmail() {
        return { data: {}, error: null }
      },
    },
    from(tableName) {
      return createQueryBuilder(tableName)
    },
    rpc(name, params) {
      return runRpc(name, params)
    },
    functions: {
      async invoke(name, { body = {} } = {}) {
        if (name === 'send-notifications') {
          let sent = 0
          db.notificaciones_centro = db.notificaciones_centro.map((item) => {
            if (item.centro_id === body.centro_id && item.email_estado === 'pendiente') {
              sent += 1
              return { ...item, email_estado: 'enviado' }
            }
            return item
          })
          saveDatabase(db)
          return { data: { sent, failed: 0 }, error: null }
        }
        if (name === 'invite-student') {
          const student = db.estudiantes.find((item) => item.id === body.estudiante_id)
          if (!student) return { data: null, error: { message: 'Estudiante no encontrado.' } }
          const existingLink = db.cuentas_estudiantes.find((item) => item.estudiante_id === student.id)
          if (existingLink) {
            return { data: { already_linked: true, invited: false }, error: null }
          }
          const userId = uuid()
          const email = student.correo_institucional || `${student.matricula || userId}@estudiantes.edu.do`
          db.users.push({
            id: userId,
            username: email.split('@')[0],
            email,
            password: '2580',
            user_metadata: { nombre: student.nombres, apellidos: student.apellidos },
          })
          db.profiles.push({
            id: userId,
            nombre: student.nombres,
            apellidos: student.apellidos,
            rol: 'Estudiante',
          })
          db.cuentas_estudiantes.push({
            id: uuid(),
            estudiante_id: student.id,
            user_id: userId,
            created_at: new Date().toISOString(),
          })
          saveDatabase(db)
          return { data: { already_linked: false, invited: true }, error: null }
        }
        if (name === 'invite-member') {
          const email = String(body.email || '').trim().toLowerCase()
          const rol = String(body.rol || 'docente').trim()
          const centroId = body.centro_id
          let user = db.users.find((u) => u.email.toLowerCase() === email)
          const wasExisting = Boolean(user)
          if (!user) {
            const namePart = email.split('@')[0] || 'Nuevo'
            user = {
              id: uuid(),
              username: namePart,
              email,
              password: '2580',
              user_metadata: { nombre: namePart, apellidos: '' },
            }
            db.users.push(user)
            db.profiles.push({
              id: user.id,
              nombre: namePart.charAt(0).toUpperCase() + namePart.slice(1),
              apellidos: 'Miembro',
              rol: rol.charAt(0).toUpperCase() + rol.slice(1),
            })
          }
          const alreadyMember = db.miembros_centros.some(
            (m) => m.centro_id === centroId && m.user_id === user.id,
          )
          if (!alreadyMember) {
            db.miembros_centros.push({
              centro_id: centroId,
              user_id: user.id,
              rol,
              assigned_by: currentUserId(),
              assigned_at: new Date().toISOString(),
            })
          }
          saveDatabase(db)
          return { data: { already_member: alreadyMember, was_existing: wasExisting }, error: null }
        }
        return { data: {}, error: null }
      },
    },
    storage: {
      from(bucket) {
        return {
          async upload(path, file) {
            const dataUrl = await fileToDataUrl(file)
            db.storage_files[`${bucket}/${path}`] = dataUrl
            saveDatabase(db)
            return { data: { path }, error: null }
          },
          async remove(paths) {
            for (const path of paths || []) {
              delete db.storage_files[`${bucket}/${path}`]
            }
            saveDatabase(db)
            return { data: {}, error: null }
          },
          async createSignedUrl(path) {
            return { data: { signedUrl: db.storage_files[`${bucket}/${path}`] || '' }, error: null }
          },
          async createSignedUrls(paths) {
            return {
              data: (paths || []).map((path) => ({
                path,
                signedUrl: db.storage_files[`${bucket}/${path}`] || '',
              })),
              error: null,
            }
          },
        }
      },
    },
    resetOfflineDatabase() {
      db = createSeedDatabase()
      currentSession = null
      saveDatabase(db)
      saveSession(null)
      notifyAuth('SIGNED_OUT', null)
    },
  }
}
