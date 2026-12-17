# Anime seguimiento

Una biblioteca personal para organizar anime, marcar episodios vistos y consultar en qué servicios de streaming está disponible. Es una aplicación web progresiva (PWA): se instala desde el navegador y puede abrirse sin conexión después de cargarla una vez.

## Abrir la aplicación

Cuando GitHub Pages esté activado, visita:

**https://motxitron.github.io/anime_seguimiento/**

Para publicarla, abre **Settings → Pages** en el repositorio y configura **Deploy from a branch**, seleccionando `main` y la carpeta `/ (root)`. GitHub Pages publicará `index.html` automáticamente. Los cambios pueden tardar unos minutos en aparecer.

## Instalar en Android

1. Abre la dirección anterior en Chrome.
2. Toca el menú de tres puntos y elige **Instalar aplicación** o **Añadir a pantalla de inicio**.
3. Confirma la instalación. La aplicación aparecerá como un icono y podrá abrirse a pantalla completa.

La primera visita requiere conexión para descargar la aplicación. Después, la interfaz se conserva para uso sin conexión. Las imágenes externas pueden no estar disponibles offline.

Al publicar cambios en los archivos de la aplicación, incrementa el sufijo de `CACHE_NAME` en `sw.js` para que los dispositivos descarten la versión offline anterior.

## Uso y almacenamiento

- Añade series con temporadas, episodios por temporada, reparto, autor/creador, estudio, géneros, imagen de cabecera, estado, plataformas y fecha prevista de retirada.
- Abre **Episodios** en una ficha para marcar o desmarcar episodios individuales.
- Filtra la biblioteca por estado, servicio, autor, estudio, género o si tiene retirada prevista; también puedes buscar por texto.
- Usa **Exportar copia** y **Restaurar copia** para transferir o guardar tu biblioteca.

El progreso se guarda en el almacenamiento local del navegador y del dispositivo. No se crea una cuenta ni se envían los datos a un servidor. Por tanto, el progreso no se sincroniza automáticamente entre el móvil y otro navegador; exporta e importa una copia para moverlo. Borrar los datos del navegador también puede borrar la biblioteca: guarda copias periódicas.

## Catálogo y disponibilidad

La aplicación permite registrar y actualizar manualmente los servicios, fechas y títulos. No consulta ni modifica los catálogos de Crunchyroll, Prime Video o Netflix automáticamente. Para automatizarlo habría que integrar una fuente de datos con licencia y cobertura territorial; la disponibilidad y las fechas de retirada varían por país y pueden cambiar.

## Seguridad y sincronización futura

No guardes una contraseña de usuario en GitHub Secrets para esta aplicación. Secrets solo están disponibles para procesos de GitHub Actions y no son un almacén de credenciales para una web pública; cualquier secreto incluido en el JavaScript descargado sería visible para todos. La versión actual no necesita contraseña.

Si se necesita sincronización automática entre dispositivos, la siguiente evolución recomendada es un backend gestionado (por ejemplo, Supabase o Firebase) con autenticación y reglas de acceso limitadas al propietario. Las claves públicas de cliente no sustituyen las reglas de seguridad del servidor. No habilites sincronización hasta configurar y probar esas reglas.

## Registro de cambios

- **2026-12-17** — Primera versión: biblioteca adaptable a móvil, seguimiento individual de episodios, almacenamiento local, copia de seguridad JSON y soporte PWA/offline.
- **2026-12-17** — Filtros combinables por servicio, autor, estudio, género y retirada; ficha ampliada con autores, géneros y fecha de retirada.
