# Examen en línea MP0061 · FAR 1L · RA1–RA4

Prueba de 15 preguntas de opción múltiple (9 de nivel medio y 6 de nivel alto) sobre RA1–RA4, sin sistema nervioso. Dura 25 minutos y se valora sobre 10 (aciertos × 10/15, sin restar por error).

**Autor:** Rubén Vallejo Sáez · ISVH · ruben.vallejo@isvh.cat

## Cómo funciona

- **Página** (esta carpeta, en GitHub Pages): idioma, identificación (nombre, apellidos, correo `@isvh.cat`, código del día), normas, preguntas, repaso y envío. No contiene la clave de respuestas.
- **Servidor** (`apps-script/Code.gs`, en un Apps Script ligado a una Hoja de Google): da la hora de inicio y fin, recibe los latidos cada 30 s, corrige y escribe una fila por alumno.
- **Modo examen sin SEB:** pantalla completa obligatoria (con la tecla Esc retenida en Chrome y Edge). Se detecta el cambio de pestaña, la ventana minimizada, el paso a otro programa, la salida de pantalla completa, la ventana reducida o partida y una segunda pantalla. Cuenta como salida cambiar de pestaña o abrir una nueva, minimizar, ir a otro programa o salir de la pantalla completa. Cada salida tapa el examen y queda registrada con la hora y la duración; la primera muestra un aviso y **a la segunda (configurable) el examen se bloquea y se envía** con lo que haya marcado. No puede detectar un móvil ni otro dispositivo.
- **NESE:** panel de accesibilidad (letra grande, contraste alto, más espacio, lectura en voz alta, sin animaciones) y minutos extra por alumno en la pestaña «NESE» de la Hoja.

## Puesta en marcha (una vez)

1. En tu Drive, crea una Hoja de cálculo nueva (por ejemplo «Examen MP0061 · resultados»).
2. Menú **Extensiones → Apps Script**. Borra el contenido de `Código.gs` y pega `apps-script/Code.gs`.
3. Añade un archivo de script llamado `Clave` y pega el contenido de `Clave.gs`. **Ese archivo no está en GitHub**: te lo pasa el autor aparte, porque contiene las respuestas.
4. En **Configuración del proyecto**, marca «Mostrar el archivo de manifiesto» y sustituye `appsscript.json` por el de esta carpeta (zona horaria de Madrid).
5. Elige la función `configurar` y pulsa **Ejecutar**. Acepta los permisos. Se crean las pestañas Config, Clave, NESE y En curso. Si quieres, borra después el archivo `Clave` del proyecto: la clave ya está en la pestaña «Clave».
6. **Implementar → Nueva implementación → Aplicación web.** Ejecutar como: *yo*. Quién tiene acceso: *cualquier usuario*. Copia la URL que acaba en `/exec`.
7. Pega esa URL en `js/config.js` (`api: '…/exec'`) y publica la página. Sin URL, la página funciona en **modo de demostración** (no corrige ni guarda nada).

Si más adelante cambias `Code.gs`: **Implementar → Gestionar implementaciones → editar → Nueva versión**. La URL no cambia.

## El día del examen

1. En la pestaña **Config**, cambia el `codigo` (el que dirás en clase) y revisa `minutos` (25) y `salidas maximas` (2).
2. En la pestaña **NESE**, una fila por alumno con tiempo ampliado: correo y minutos extra.
3. Menú **Examen → Abrir el examen** justo antes de empezar.
4. Durante el examen, la pestaña **En curso** muestra quién ha empezado, cuántas respuestas lleva, cuántas salidas y el último contacto. **Examen → Ver quién falta por enviar** lo resume.
5. Al acabar, **Examen → Cerrar el examen** (quien ya había empezado puede terminar; nadie nuevo puede empezar) y **Examen → Exportar resultados a JSON**, que crea el archivo en tu Drive.

**Si un alumno cambia de ordenador a mitad** (se le ha colgado el portátil): en «En curso», borra el contenido de la celda «equipo» de su fila y podrá seguir en otro equipo con el tiempo que le quede.

## Resultados

La pestaña **Resultados** tiene una fila por alumno: inicio, correo, nombre, idioma, envío, segundos, tipo de envío (manual, tiempo agotado, bloqueado por salidas de pantalla; «fuera de plazo» si llega más de 2 minutos tarde), aciertos, nota sobre 10, aciertos por RA y por nivel, salidas, incidencias con hora y duración, adaptaciones de accesibilidad, dispositivo y la opción elegida en cada pregunta (a–d, tal como están en la clave).

## Pruebas

```sh
sh tests/run.sh   # lógica del servidor (Node) + recorrido completo en ordenador y móvil (Playwright)
```

`tests/serve.mjs` ejecuta el `Code.gs` real con una Hoja simulada en memoria; `tests/e2e.py` comprueba el envío manual, el envío por salidas de pantalla, el envío por tiempo con la red cortada, el correo repetido, el tiempo NESE y la letra muy grande sin desbordamientos.
