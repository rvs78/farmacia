# CLAUDE.md — Examen en línea MP0061 (FAR 1L)

1. La clave de respuestas NUNCA va al repositorio ni a la página: vive en la pestaña «Clave» de la Hoja y en `apps-script/Clave.gs` (en `.gitignore`).
2. Todo texto visible existe en catalán y en castellano: `L('català', 'castellano')` y `text`/opciones `{ ca, es }` en `js/questions.js`.
3. Contenido sanitario: no inventes; sale de la prueba RA1-RA2 de FAR 1L y del Gran Repàs. Sin sistema nervioso.
4. Sin corrección ni nota en pantalla: el alumno solo ve «Examen enviado».
5. Después de cualquier cambio: `sh tests/run.sh` (desde `examen-ra1-ra4/`) (servidor + ordenador + móvil).
6. Si cambias `Code.gs`, el profesor debe publicar una nueva versión de la implementación (la URL no cambia).
