# Pilas

**Tú enseñas. Pilas avisa.** Prototipo de una app para registrar cobros y recordar mensualidades en academias deportivas.

- La app: https://app.usapilas.com/ (abre `v1/`). La página con los prototipos para quienes la probaron está en https://app.usapilas.com/prototipo/
- Tres marcas con la misma app: `bateria/` (La i que carga), `ojo/` (Ojo pelao) y `monedas/` (La pila de monedas).
- Ojo pelao en tres paletas nuevas (regla 60-30-10 y colores de estado fijos): `senal/` (marino y amarillo, la recomendada), `usopen/` (azul pista y naranja arcilla) y `fintech/` (azul petróleo y verde esmeralda). Guardan sus datos aparte. Página para abrirlas: https://gabrielelc02.github.io/pilas/paletas/
- Cada marca se instala en el teléfono como app (PWA) y funciona sin internet.
- Usa datos de ejemplo y guarda todo solo en el teléfono de quien la prueba.
- Versión definitiva para enseñar: `app/` (Señal «De noche»: noche, marfil y amarillo solo sobre noche). Link: https://gabrielelc02.github.io/pilas/app/
- `slice/` (Pilas · Slice): la misma app sin datos de ejemplo, que trae los datos de Slice desde el Excel del Sheet de la app madre (`slice/importar.js`). El Excel se lee dentro del teléfono y no se sube a ningún lado; **nunca subas datos reales a este repositorio, que es público**. Guarda sus datos aparte (`pilas-slice`) y no los borra al cambiar de año. Es una copia de `app/index.html` con cambios marcados «Pilas · Slice»: si cambias `app/`, repite el cambio aquí.

- `v1/` (Pilas v1): la app con cuentas y servidor (Supabase: el proyecto `pilas`, y `pilas-pruebas` para `v1/?pruebas` y las pruebas automáticas). Se entra con correo y contraseña; cada academia ve solo lo suyo (seguridad por fila en el servidor), el equipo ve lo mismo en vivo y lo anotado sin internet se sube solo al volver. Es una copia de `slice/` sin el puente del Sheet; la sincronización está en la sección «Pilas v1 · Nube» de `v1/index.html`. La clave publicable de Supabase va en el código a propósito: es pública y el servidor solo deja ver a cada quien lo suyo. **Nunca pongas aquí la secret key ni la contraseña de la base de datos.**
