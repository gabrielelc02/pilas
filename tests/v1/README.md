# Pruebas automáticas de Pilas v1

Abren Pilas v1 en Chrome con tres cuentas de prueba (dueño, ayudante e intruso) contra el
servidor de **pruebas** (`pilas-pruebas` en Supabase) y revisan:

- **seguridad**: un intruso y alguien sin sesión no pueden leer, cambiar ni borrar nada de otra academia; el ayudante no maneja el equipo ni los ajustes.
- **interfaz**: alumnos nuevos, cobros (también a la familia), pago repetido, deshacer, gastos, "no vino", precio especial, cambio de nombre, tiempo real.
- **ajustes**: solo el dueño sube los ajustes; Ajustes y Equipo en los dos roles.
- **familia**: el link de cada familia (sin cuenta) muestra solo lo suyo, manda "Ya pagué" con captura o referencia, llega a la bandeja de todo el equipo, y si dos aprueban a la vez el pago se anota una sola vez.
- **recorrido**: la ficha del alumno, tasa a mano, pago en bolívares, recibo, estado de cuenta, aviso y reporte, en los dos roles.
- **revision**: lo que encontró la revisión del 23 dic 2026 (subir la mensualidad, deudas de más de 3 meses, descuento desde el link, cambio de día, cruces entre academias).
- **internetLento**: lo que se anota mientras sube otra cosa no se pierde.
- **sinInternet**: lo anotado sin internet sobrevive a cerrar la app y sube al volver.
- **conflictos**: dos teléfonos anotando sin internet a la vez, cambios de nombre, borrar mientras el otro cobra.
- **borrados**: el freno a muchos borrados de golpe.
- **borrarTodo**: "Borrar todos los datos" quita también familias, comprobantes y fotos; el ayudante no puede borrar fotos. Necesita la migración `borrar_fotos_de_la_academia` en el servidor.
- **carga**: 120 alumnos y 600 pagos.
- **bienvenida**: las preguntas para quien crea su cuenta, el camino de condominios y quién puede ver las respuestas.
- **quienDebe**: el ojo de la barra dice cuántos deben y abre la lista, que se ve por mes o completa, en los dos roles.
- **noDebeMas**: quien pagó medio mes queda al día con un toque, solo ese mes, y se puede deshacer.
- **rechazos**: tope de los montos; un cambio que el servidor rechaza no frena a los demás, se dice cuál es y se corrige o se quita solo ese.
- **ataques**: lo que sí pasaba en la revisión de seguridad del 30 dic 2026 (fotos de otra academia, invitaciones sin permiso, montos inflados, código en los ajustes, firmar por otro, links filtrados). Necesita la migración `revision_de_seguridad`.
- **duenoNuevo**: lo que trababa a un dueño nuevo: contraseña que no se borra, corregir el correo, varios alumnos seguidos y datos para pagar.
- **lista**: subir el archivo de Excel (`lista-ejemplo.xlsx`, datos inventados) o CSV, o pegar la lista completa de alumnos, revisarla y guardarla.
- **cobro**: avisos del plan, «solo ver» en los dos roles, lo pendiente sube al pagar y la descarga en Excel. Lo del servidor usa la migración `cobro`.
- **fallas**: el aviso que recibe Pilas cuando algo se rompe no lleva nombres, teléfonos, montos ni links. Necesita la migración `avisos_de_fallas_y_terminos`.
- **terminos**: la casilla al crear la cuenta y al entrar, encendida solo en el teléfono de prueba (en la app está apagada hasta tener los textos aprobados).
- **monos**: cientos de toques al azar en los dos teléfonos a la vez; al final todo tiene que coincidir.

La página abierta en local usa siempre el servidor de pruebas. En internet, `v1/` usa el servidor real y `v1/?pruebas` el de pruebas.

Solo tocan la academia "Pruebas automáticas". Nunca academias reales.

```
PILAS_PRUEBA_CLAVE=... node tests/v1/pruebas.mjs              # todas
PILAS_PRUEBA_CLAVE=... node tests/v1/pruebas.mjs conflictos   # una
```

La clave de las cuentas de prueba **no va en el repositorio** (en GitHub es el secreto `PILAS_PRUEBA_CLAVE`).
Si algo falla, deja fotos de las pantallas en `/tmp/pilas-pruebas/`. `PILAS_MONOS=1000` cambia cuántos toques al azar hace.
