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

- Añade series con temporadas, episodios por temporada, reparto, autor/creador, estudio, géneros, imagen de cabecera, estado, plataformas, comentarios y fecha prevista de retirada.
- Abre **Episodios** en una ficha para marcar o desmarcar episodios individuales.
- Guarda una opinión por serie y edítala cuando quieras desde **Mi comentario** en cada ficha.
- Filtra la biblioteca por estado, servicio, autor, estudio, género o si tiene retirada prevista; también puedes buscar por texto.
- Usa **Exportar copia** y **Restaurar copia** para transferir o guardar tu biblioteca.

El progreso se guarda en el almacenamiento local del navegador y del dispositivo. No se crea una cuenta ni se envían los datos a un servidor. Por tanto, el progreso no se sincroniza automáticamente entre el móvil y otro navegador; exporta e importa una copia para moverlo. Borrar los datos del navegador también puede borrar la biblioteca: guarda copias periódicas.

## Catálogo y disponibilidad

En **Explorar catálogo ES** busca por título usando TMDB. La aplicación consulta automáticamente la disponibilidad en España y muestra todas las plataformas encontradas, distinguiendo suscripción, gratis, anuncios, alquiler y compra. Pulsa **Añadir y seguir** para guardar directamente la ficha en tu biblioteca, con episodios sin marcar y estado **Siguiendo**; las fichas duplicadas no se pueden añadir otra vez. También importa temporadas, reparto, creador, géneros e imagen desde TMDB.

TMDB admite una **API Key v3** o un **API Read Access Token**: desde la cuenta de TMDB, abre **Settings → API**, copia una de esas credenciales y valídala/guárdala desde el panel del catálogo. La aplicación detecta el formato y usa el método de autenticación adecuado. Se conserva solo en el almacenamiento local de ese navegador y no se incluye en el repositorio ni en las copias de seguridad de la biblioteca. La API Key v3 se envía como parámetro de las solicitudes HTTPS a TMDB; el Read Access Token se envía en el encabezado Bearer. Tendrás que configurarla por separado en otros navegadores o dispositivos. Quien tenga acceso al navegador podría usarla, así que puedes eliminarla desde el panel y revocarla en TMDB. No la compartas ni la pegues en un issue o pull request. La disponibilidad se limita a España y puede cambiar; comprueba el proveedor y el título directamente antes de verlo. TMDB no proporciona una fecha de retirada fiable.

Esta aplicación utiliza la API de TMDB, pero no está avalada ni certificada por TMDB. “This product uses the TMDB API but is not endorsed or certified by TMDB.”

En **Añadir anime**, busca también en [Jikan API](https://jikan.moe/), un servicio público no oficial basado en datos de MyAnimeList que no requiere clave. Al seleccionar un resultado se importan episodios, estudio, géneros, imagen y enlaces de streaming listados por Jikan; se consultan también autores y voces japonesas cuando están disponibles. Revisa los datos antes de guardar. La búsqueda envía el texto del título a Jikan; la biblioteca y el progreso siguen guardándose localmente.

## Seguridad y sincronización futura

No guardes una contraseña de usuario en GitHub Secrets para esta aplicación. Secrets solo están disponibles para procesos de GitHub Actions y no son un almacén de credenciales para una web pública; cualquier secreto incluido en el JavaScript descargado sería visible para todos. La versión actual no necesita contraseña.

Si se necesita sincronización automática entre dispositivos, la siguiente evolución recomendada es un backend gestionado (por ejemplo, Supabase o Firebase) con autenticación y reglas de acceso limitadas al propietario. Las claves públicas de cliente no sustituyen las reglas de seguridad del servidor. No habilites sincronización hasta configurar y probar esas reglas.

## Registro de cambios

- **2026-12-17** — Primera versión: biblioteca adaptable a móvil, seguimiento individual de episodios, almacenamiento local, copia de seguridad JSON y soporte PWA/offline.
- **2026-12-17** — Filtros combinables por servicio, autor, estudio, género y retirada; ficha ampliada con autores, géneros y fecha de retirada.
- **2026-12-17** — Importación manual de metadatos de anime desde Jikan API con selección de resultados y atribución a MyAnimeList.
- **2026-12-17** — Catálogo de anime por plataforma en España mediante TMDB Watch Providers; añade comentarios personales editables por serie.
- **2026-12-17** — El catálogo ahora busca por título, muestra automáticamente todas las plataformas españolas y permite añadir y seguir la serie desde el resultado.
- **2026-12-17** — El catálogo acepta tanto la API Key v3 como el API Read Access Token de TMDB, guardándolos únicamente en el navegador.
