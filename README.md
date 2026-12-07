# Registro Escolar

Aplicación web para gestionar los registros académicos y operativos de centros educativos desde Supabase.

## Modelo de gestión

- Cada usuario accede únicamente a centros donde tiene una membresía autorizada. El selector de centro cambia el contexto de trabajo y las consultas siguen sujetas a Row Level Security (RLS).
- Personal y roles se muestran por centro. Si una persona tiene más de un rol en el mismo centro, aparece una sola vez con sus roles agrupados.
- El área académica gestiona competencias y calificaciones por competencia.
- El área técnica gestiona resultados de aprendizaje, actividades asociadas y puntos obtenidos por estudiante.
- La migración `supabase/migrations/20261206000000_catalogo_asignaturas_y_coordinaciones.sql` crea un catálogo de asignaturas por sección y área, coordinaciones por centro y permisos RLS separados. Las referencias opcionales desde competencias académicas y resultados técnicos no reasignan los registros existentes. Esta migración ya fue aplicada al proyecto Supabase conectado.
- La migración `supabase/migrations/20261208000000_configuracion_centro_y_privilegios_personal.sql` habilita la edición del centro para administración/dirección y la gestión de puestos, privilegios y asignaciones por sección. Administración/dirección conserva acceso completo; el resto del personal necesita un puesto con permisos asignado a cada sección, y la coordinación académica/técnica conserva sus permisos explícitos por área. Esta migración ya fue aplicada al proyecto Supabase conectado.
- La migración `supabase/migrations/20261207000000_incidencias_y_evidencias.sql` instala reportes de estudiantes, personal, comunidad e infraestructura, seguimiento, estados y fotos en un bucket privado. Los reportes ligados a una sección respetan los permisos RLS de esa sección; los reportes generales quedan restringidos a dirección y administración. Las fotos admitidas son JPEG, PNG y WebP, hasta 5 MB cada una. Esta migración ya fue aplicada al proyecto Supabase conectado.
- La migración `supabase/migrations/20261209000000_mejoras_operativas.sql` amplía asistencia con el estado retiro y validación estudiante-sección, corrige el permiso de evidencias, habilita facturación manual solo para administración/dirección, añade captura de resultados anuales, notificaciones y lectura de privilegios efectivos. Ya fue aplicada al proyecto Supabase conectado.
- La migración `supabase/migrations/20261210000000_registro_curricular_y_evaluaciones_especiales.sql` agrega datos personales y de emergencia del estudiante, especificación curricular por período, bitácora de práctica docente y experiencias, y asistencia/calificación de evaluaciones completivas y extraordinarias, con políticas RLS por área y sección. Ya fue aplicada y registrada en el historial del proyecto Supabase conectado.
- La migración `supabase/migrations/20261211000000_portal_estudiantil_seguro.sql` agrega el correo institucional del estudiante, la vinculación única de cuentas, avisos separados de las notas internas y una función de resumen que devuelve únicamente el expediente de la cuenta autenticada. El portal muestra calificaciones académicas/técnicas, evaluaciones especiales, asistencia y avisos redactados para el estudiante; no expone observaciones de asistencia ni descripción, acciones o seguimiento interno de incidencias. Los avisos pueden redactarse al editar una asistencia o incidencia vinculada al estudiante.
- La migración `supabase/migrations/20261217000000_comunidad_escolar.sql` agrega la Comunidad Escolar para personal y estudiantes con cuentas verificadas: publicaciones, comentarios, reacciones, grupos moderados, eventos, solicitudes de mensajes privados entre estudiantes y reportes. Se aplicó y registró manualmente en el proyecto Supabase conectado, después de la migración del portal estudiantil. La comunidad no consulta ni muestra expedientes académicos.
- La migración `supabase/migrations/20261218000000_comunidad_imagenes.sql` agrega una imagen opcional por publicación con almacenamiento privado, acceso para cuentas verificadas y límites de JPG/PNG/WebP hasta 5 MB. Ya fue aplicada y registrada en el historial del proyecto Supabase conectado.
- La migración `supabase/migrations/20261215000000_seguimiento_tardanzas.sql` agrega seguimientos manuales para tardanzas, con RLS por permisos de asistencia y validación de la relación entre registro, estudiante, sección y centro. El tablero no envía notificaciones ni calcula minutos sin una hora de inicio configurada. Ya fue aplicada al proyecto Supabase conectado.
- En **Cierre anual → Registro imprimible**, dirección y administración pueden generar el expediente anual por año escolar y sección. Incluye matrícula e identificación, contactos y emergencia, asistencia capturada, rendimiento académico por competencia y período, especificación curricular, evaluaciones especiales, módulos formativos/calificaciones técnicas, práctica y experiencias, estadísticas finales y espacios de firma. Los resultados no capturados se muestran como pendientes y nunca se calculan automáticamente; la asistencia no registrada no se interpreta como ausencia. Si faltan tablas de la migración, el informe señala los apartados incompletos. El diseño es una adaptación imprimible organizada de los datos disponibles, no una reproducción facsimilar del formulario oficial.
- La migración `supabase/migrations/20261216000000_permisos_invitacion_personal.sql` concede a `service_role` solo las columnas necesarias para validar roles e insertar membresías desde la función Edge `invite-member`. Las invitaciones validan administración/dirección, evitan conceder esos roles y permiten agregar cuentas existentes. La función `send-notifications` envía avisos mediante Resend. Ambas funciones ya están desplegadas en el proyecto conectado y validan la sesión en su código. Ninguna clave de servicio o de Resend se incluye en el cliente web.
- Para habilitar el portal estudiantil, aplica primero la migración del portal y despliega `supabase/functions/invite-student`. Administración/dirección registra el correo institucional en la ficha y usa **Invitar al portal estudiantil**; la cuenta queda vinculada a un solo expediente y no se agrega a `miembros_centros`. Las cuentas nuevas reciben un enlace individual y deben crear su propia contraseña antes de entrar al portal; los estudiantes pueden cambiarla desde el portal y las cuentas existentes conservan su clave hasta que decidan actualizarla. El acceso estudiantil se concede por una función SQL sin parámetro de matrícula/estudiante, que determina la identidad por la sesión autenticada. La cuenta de estudiante debe ser exclusiva y no estar asociada al personal.
- Administración/dirección puede eliminar una inscripción errónea desde su ficha. La función `eliminar_inscripcion_erronea` verifica el rol en la base y bloquea la eliminación si existe cualquier asistencia, calificación, evaluación, incidencia, solicitud, cierre anual o vínculo al portal relacionado; no borra datos dependientes.
- El flujo del registro está organizado así: **Área Académica** captura asignaturas, competencias, especificación aplicada en P1–P4, rendimiento por competencia, práctica docente y experiencias académicas; **Área Técnica** registra asignaturas y módulos formativos/resultados, especificación por período, calificaciones de actividades, práctica docente y experiencias técnicas. **Evaluaciones especiales** concentra asistencia y notas completivas/extraordinarias de ambas áreas. **Cierre anual** resume matrícula/resultados y genera la nómina imprimible. El módulo formativo se asigna a la sección y los resultados de aprendizaje detallan su aplicación.

## Configuración

Crear `.env.local` con la URL del proyecto y la clave pública `anon`:

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<public-anon-key>
```

No añadir claves `service_role` al cliente web. La aplicación requiere inicio de sesión con Supabase Auth y políticas RLS correctamente configuradas.

Las migraciones se versionan en `supabase/migrations/` y no se aplican automáticamente. La migración del catálogo separa los permisos técnicos (`curriculo_tecnico`) de los académicos (`curriculo`). Los registros curriculares existentes conservan sus datos y quedan sin asignatura vinculada hasta que se asocien manualmente. La migración de privilegios elimina el acceso amplio automático de docentes: para acceder a las secciones deben tener puestos asignados por sección. El portal estudiantil requiere ejecutar su migración de forma explícita antes de desplegar la función Edge correspondiente.

Las funciones Edge ya están desplegadas. Para activar el envío de correos, define estos secretos del proyecto:

```sh
supabase secrets set RESEND_API_KEY=<clave-de-resend> EMAIL_FROM="Registro Escolar <notificaciones@tu-dominio>"
```

`EMAIL_FROM` ya está configurado como `Registro Escolar <rafy.montero@educacion.edu.do>`. El panel de secretos debe mostrar también `RESEND_API_KEY`; no compartas esta clave en el chat. Configura y verifica el dominio remitente en Resend. Las invitaciones de cuentas nuevas usan el correo de Supabase Auth, por lo que también requieren un proveedor SMTP configurado en Auth; las cuentas existentes se agregan al centro sin volver a invitarlas. Los resultados anuales no deciden promoción automática. La facturación registra estados y referencias manualmente y no procesa pagos en línea. Los correos de notificación pendientes se pueden enviar desde la vista de notificaciones, accesible a administración/dirección.

## Desarrollo

```sh
npm install
npm run dev
npm run build
npm run lint
npm test
```
