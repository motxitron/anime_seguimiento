const STORAGE_KEY = 'anime-seguimiento-library-v1';
const STATUS_LABELS = {
  watching: 'Siguiendo',
  plan: 'Por ver',
  completed: 'Completado',
  paused: 'En pausa',
};

const form = document.querySelector('#anime-form');
const list = document.querySelector('#anime-list');
const emptyState = document.querySelector('#empty-state');
const noResults = document.querySelector('#no-results');
const toast = document.querySelector('#toast');
const catalogQuery = document.querySelector('#catalog-query');
const catalogSearchButton = document.querySelector('#catalog-search-button');
const catalogStatus = document.querySelector('#catalog-status');
const catalogResults = document.querySelector('#catalog-results');
const TMDB_TOKEN_KEY = 'anime-seguimiento-tmdb-read-token-v1';
const TMDB_API = 'https://api.themoviedb.org/3';
const JIKAN_API = 'https://api.jikan.moe/v4';
let animeList = loadLibrary();
let toastTimer;
let tmdbProviders = [];
let tmdbResults = [];
let tmdbPage = 1;
let tmdbTotalPages = 1;
const expandedPanels = new Set();

function loadLibrary() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    const data = JSON.parse(saved);
    return Array.isArray(data) ? data.filter(isAnime) : [];
  } catch (error) {
    console.error('No se pudo leer la biblioteca local.', error);
    return [];
  }
}

function isAnime(item) {
  if (!item || typeof item.id !== 'string' || typeof item.title !== 'string'
    || item.title.length === 0 || item.title.length > 120
    || item.id.length > 100 || !Array.isArray(item.episodes) || item.episodes.length === 0 || item.episodes.length > 50
    || !item.episodes.every((count) => Number.isInteger(count) && count > 0 && count <= 500)
    || item.episodes.reduce((sum, count) => sum + count, 0) > 2000
    || !Array.isArray(item.watched) || item.watched.length !== item.episodes.length
    || !item.watched.every((season, index) => Array.isArray(season)
      && season.length === item.episodes[index] && season.every((watched) => typeof watched === 'boolean'))
    || !['watching', 'plan', 'completed', 'paused'].includes(item.status)
    || !['studio', 'cast', 'image', 'services'].every((key) => typeof item[key] === 'string')
    || item.studio.length > 100 || item.cast.length > 300 || item.image.length > 1000
    || item.services.length > 500
    || (item.authors !== undefined && (typeof item.authors !== 'string' || item.authors.length > 300))
    || (item.genres !== undefined && (typeof item.genres !== 'string' || item.genres.length > 200))
    || (item.comments !== undefined && (typeof item.comments !== 'string' || item.comments.length > 1000))
    || (item.removalDate !== undefined && typeof item.removalDate !== 'string')
    || (item.sourceUrl !== undefined && (typeof item.sourceUrl !== 'string' || item.sourceUrl.length > 1000))
    || (item.sourceName !== undefined && (typeof item.sourceName !== 'string' || item.sourceName.length > 80))) return false;

  if (item.removalDate) {
    const date = new Date(`${item.removalDate}T00:00:00Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== item.removalDate) return false;
  }

  if (item.image) {
    try {
      if (!['http:', 'https:'].includes(new URL(item.image).protocol)) return false;
    } catch {
      return false;
    }
  }
  if (item.sourceUrl) {
    try {
      if (!['http:', 'https:'].includes(new URL(item.sourceUrl).protocol)) return false;
    } catch {
      return false;
    }
  }
  return true;
}

function saveLibrary() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(animeList));
  } catch (error) {
    console.error('No se pudo guardar la biblioteca local.', error);
    showToast('No se pudieron guardar los cambios. Exporta una copia y revisa el espacio disponible.');
    return false;
  }
  return true;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 3200);
}

function watchedTotal(anime) {
  return anime.watched.reduce((sum, season) => sum + season.filter(Boolean).length, 0);
}

function episodeTotal(anime) {
  return anime.episodes.reduce((sum, count) => sum + count, 0);
}

function splitTags(value = '') {
  return value.split(/[,;]/).map((tag) => tag.trim()).filter(Boolean);
}

function serviceNames(value = '') {
  return splitTags(value)
    .map((service) => service.replace(/\s*(?:[—–-]\s*)?hasta\b.*$/i, '').trim())
    .filter(Boolean);
}

function populateFacetFilter(id, values, placeholder) {
  const select = document.querySelector(`#${id}`);
  const selected = select.value;
  const unique = new Map();
  values.flat().forEach((value) => {
    const label = value.trim();
    if (label && !unique.has(label.toLocaleLowerCase('es'))) unique.set(label.toLocaleLowerCase('es'), label);
  });
  const options = [...unique.values()]
    .sort((left, right) => left.localeCompare(right, 'es'))
    .map((label) => new Option(label, label));
  select.replaceChildren(new Option(placeholder, 'all'), ...options);
  select.value = options.some((option) => option.value === selected) ? selected : 'all';
}

function matchesFacet(values, selected) {
  return selected === 'all' || values.some((value) => value.toLocaleLowerCase('es') === selected.toLocaleLowerCase('es'));
}

function updateStats() {
  document.querySelector('#series-count').textContent = animeList.length;
  document.querySelector('#watching-count').textContent = animeList.filter((anime) => anime.status === 'watching').length;
  document.querySelector('#watched-count').textContent = animeList.reduce((sum, anime) => sum + watchedTotal(anime), 0);
}

function createCard(anime) {
  const card = document.createElement('article');
  card.className = 'anime-card';

  const art = document.createElement('div');
  art.className = 'card-art';
  const fallback = document.createElement('span');
  fallback.className = 'card-art-fallback';
  fallback.textContent = anime.title.trim().charAt(0).toUpperCase() || 'ア';
  art.append(fallback);

  if (anime.image) {
    const image = document.createElement('img');
    image.alt = '';
    image.loading = 'lazy';
    image.referrerPolicy = 'no-referrer';
    image.src = anime.image;
    image.addEventListener('load', () => fallback.remove(), { once: true });
    image.addEventListener('error', () => image.remove(), { once: true });
    art.prepend(image);
  }

  const badge = document.createElement('span');
  badge.className = 'card-status';
  badge.textContent = STATUS_LABELS[anime.status] || STATUS_LABELS.plan;
  art.append(badge);

  const remove = document.createElement('button');
  remove.className = 'delete-button';
  remove.type = 'button';
  remove.textContent = '×';
  remove.setAttribute('aria-label', `Eliminar ${anime.title}`);
  remove.addEventListener('click', () => {
    if (!window.confirm(`¿Eliminar "${anime.title}" de tu biblioteca?`)) return;
    const previous = animeList;
    animeList = animeList.filter((item) => item.id !== anime.id);
    if (saveLibrary()) render();
    else animeList = previous;
  });
  art.append(remove);

  const body = document.createElement('div');
  body.className = 'card-body';
  const title = document.createElement('h3');
  title.className = 'card-title';
  title.textContent = anime.title;
  title.title = anime.title;
  const meta = document.createElement('p');
  meta.className = 'card-meta';
  const details = [`${anime.episodes.length} ${anime.episodes.length === 1 ? 'temporada' : 'temporadas'}`];
  if (anime.studio) details.push(anime.studio);
  if (anime.authors) details.push(`Autor: ${anime.authors}`);
  if (anime.genres) details.push(anime.genres);
  if (anime.cast) details.push(anime.cast);
  meta.textContent = details.join(' · ');
  meta.title = details.join(' · ');
  if (anime.sourceUrl) {
    const source = document.createElement('a');
    source.className = 'source-link';
    source.href = anime.sourceUrl;
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    source.textContent = `Fuente: ${anime.sourceName || 'MyAnimeList'}`;
    body.append(title, meta, source);
  } else {
    body.append(title, meta);
  }

  const watched = watchedTotal(anime);
  const total = episodeTotal(anime);
  const progressLine = document.createElement('div');
  progressLine.className = 'progress-line';
  const progressLabel = document.createElement('span');
  progressLabel.textContent = 'Progreso';
  const progressCount = document.createElement('span');
  progressCount.textContent = `${watched} / ${total} episodios`;
  progressLine.append(progressLabel, progressCount);
  const progress = document.createElement('div');
  progress.className = 'progress-track';
  progress.setAttribute('role', 'progressbar');
  progress.setAttribute('aria-label', `Episodios vistos de ${anime.title}`);
  progress.setAttribute('aria-valuenow', String(watched));
  progress.setAttribute('aria-valuemin', '0');
  progress.setAttribute('aria-valuemax', String(total));
  const fill = document.createElement('div');
  fill.className = 'progress-fill';
  fill.style.width = `${total ? Math.round((watched / total) * 100) : 0}%`;
  progress.append(fill);

  const footer = document.createElement('div');
  footer.className = 'card-footer';
  const providers = document.createElement('span');
  providers.className = 'provider-list';
  const removal = anime.removalDate
    ? `Retirada prevista: ${new Date(`${anime.removalDate}T00:00:00`).toLocaleDateString('es')}`
    : '';
  providers.textContent = [anime.services || 'Sin plataformas indicadas', removal].filter(Boolean).join(' · ');
  providers.title = providers.textContent;
  const toggle = document.createElement('button');
  toggle.className = 'episode-toggle';
  toggle.type = 'button';
  toggle.textContent = 'Episodios';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-label', `Mostrar episodios de ${anime.title}`);
  footer.append(providers, toggle);

  const panel = document.createElement('div');
  panel.className = 'episode-panel';
  panel.hidden = !expandedPanels.has(anime.id);
  toggle.setAttribute('aria-expanded', String(!panel.hidden));
  anime.episodes.forEach((count, seasonIndex) => {
    const season = document.createElement('section');
    season.className = 'season-block';
    const seasonTitle = document.createElement('h4');
    seasonTitle.className = 'season-title';
    seasonTitle.textContent = `Temporada ${seasonIndex + 1}`;
    const episodeList = document.createElement('div');
    episodeList.className = 'episode-list';
    for (let episodeIndex = 0; episodeIndex < count; episodeIndex += 1) {
      const episode = document.createElement('button');
      const watchedState = Boolean(anime.watched[seasonIndex]?.[episodeIndex]);
      episode.className = `episode-button${watchedState ? ' watched' : ''}`;
      episode.type = 'button';
      episode.textContent = String(episodeIndex + 1);
      episode.setAttribute('aria-pressed', String(watchedState));
      episode.setAttribute('aria-label', `Temporada ${seasonIndex + 1}, episodio ${episodeIndex + 1}${watchedState ? ', visto' : ', no visto'}`);
      episode.addEventListener('click', () => {
        anime.watched[seasonIndex][episodeIndex] = !anime.watched[seasonIndex][episodeIndex];
        if (saveLibrary()) render();
        else anime.watched[seasonIndex][episodeIndex] = !anime.watched[seasonIndex][episodeIndex];
      });
      episodeList.append(episode);
    }
    season.append(seasonTitle, episodeList);
    panel.append(season);
  });
  toggle.addEventListener('click', () => {
    const expanded = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!expanded));
    panel.hidden = expanded;
    if (expanded) expandedPanels.delete(anime.id);
    else expandedPanels.add(anime.id);
  });

  const comments = document.createElement('details');
  comments.className = 'comments-section';
  comments.open = Boolean(anime.comments);
  const commentsSummary = document.createElement('summary');
  commentsSummary.textContent = anime.comments ? 'Mi comentario · editado' : 'Añadir comentario';
  const commentsForm = document.createElement('form');
  commentsForm.className = 'comment-form';
  const commentsLabel = document.createElement('label');
  commentsLabel.className = 'field';
  commentsLabel.textContent = '¿Qué te está pareciendo?';
  const commentsInput = document.createElement('textarea');
  commentsInput.maxLength = 1000;
  commentsInput.rows = 3;
  commentsInput.value = anime.comments || '';
  commentsInput.placeholder = 'Escribe una opinión o una nota personal…';
  commentsInput.setAttribute('aria-label', `Comentario sobre ${anime.title}`);
  const commentsFooter = document.createElement('div');
  commentsFooter.className = 'comment-footer';
  const commentCount = document.createElement('span');
  commentCount.className = 'field-hint';
  const updateCommentCount = () => { commentCount.textContent = `${commentsInput.value.length}/1000`; };
  updateCommentCount();
  commentsInput.addEventListener('input', updateCommentCount);
  const saveComment = document.createElement('button');
  saveComment.className = 'button button-primary';
  saveComment.type = 'submit';
  saveComment.textContent = 'Guardar comentario';
  commentsLabel.append(commentsInput);
  commentsFooter.append(commentCount, saveComment);
  commentsForm.append(commentsLabel, commentsFooter);
  commentsForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const previous = anime.comments || '';
    anime.comments = commentsInput.value.trim();
    if (saveLibrary()) {
      showToast('Comentario guardado.');
      render();
    } else {
      anime.comments = previous;
    }
  });
  comments.append(commentsSummary, commentsForm);

  body.append(progressLine, progress, footer);
  card.append(art, body, panel, comments);
  return card;
}

function render() {
  const query = document.querySelector('#search-input').value.trim().toLocaleLowerCase('es');
  const filter = document.querySelector('#status-filter').value;
  populateFacetFilter('service-filter', animeList.map((anime) => serviceNames(anime.services)), 'Todos los servicios');
  populateFacetFilter('author-filter', animeList.map((anime) => splitTags(anime.authors)), 'Todos los autores');
  populateFacetFilter('studio-filter', animeList.map((anime) => [anime.studio]), 'Todos los estudios');
  populateFacetFilter('genre-filter', animeList.map((anime) => splitTags(anime.genres)), 'Todos los géneros');
  const facets = {
    service: document.querySelector('#service-filter').value,
    author: document.querySelector('#author-filter').value,
    studio: document.querySelector('#studio-filter').value,
    genre: document.querySelector('#genre-filter').value,
    removal: document.querySelector('#removal-filter').value,
  };
  const filtered = animeList.filter((anime) => {
    const searchable = `${anime.title} ${anime.studio} ${anime.authors || ''} ${anime.genres || ''} ${anime.cast} ${anime.services}`
      .toLocaleLowerCase('es');
    return searchable.includes(query)
      && (filter === 'all' || anime.status === filter)
      && matchesFacet(serviceNames(anime.services), facets.service)
      && matchesFacet(splitTags(anime.authors), facets.author)
      && matchesFacet([anime.studio].filter(Boolean), facets.studio)
      && matchesFacet(splitTags(anime.genres), facets.genre)
      && (facets.removal === 'all' || (facets.removal === 'planned' ? Boolean(anime.removalDate) : !anime.removalDate));
  });
  list.replaceChildren(...filtered.map(createCard));
  document.querySelector('#visible-count').textContent = filtered.length;
  updateStats();
  emptyState.hidden = animeList.length > 0;
  noResults.hidden = animeList.length === 0 || filtered.length > 0;
}

function openForm() {
  form.hidden = false;
  form.querySelector('[name="title"]').focus();
  form.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function getTmdbToken() {
  try {
    return localStorage.getItem(TMDB_TOKEN_KEY) || '';
  } catch (error) {
    console.error('No se pudo leer el token local de TMDB.', error);
    return '';
  }
}

async function fetchTmdbJson(path, token = getTmdbToken()) {
  if (!token) throw new Error('Configura primero tu token de lectura de TMDB.');
  const response = await fetch(`${TMDB_API}${path}`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error('TMDB rechazó el token. Revisa que sea un API Read Access Token válido.');
    if (response.status === 429) throw new Error('TMDB ha limitado las consultas. Espera un momento y vuelve a intentarlo.');
    throw new Error(`TMDB respondió con el error ${response.status}.`);
  }
  return response.json();
}

function setTmdbTokenStatus(message) {
  document.querySelector('#tmdb-token-status').textContent = message;
}

function populateTmdbProviders(providers) {
  const select = document.querySelector('#tmdb-provider');
  const sorted = providers
    .filter((provider) => provider && Number.isInteger(provider.provider_id) && typeof provider.provider_name === 'string')
    .sort((left, right) => (left.display_priority || 0) - (right.display_priority || 0));
  select.replaceChildren(...sorted.map((provider) => new Option(provider.provider_name, String(provider.provider_id))));
  tmdbProviders = sorted;
  document.querySelector('#tmdb-browser').hidden = !sorted.length;
  if (!sorted.length) setTmdbTokenStatus('TMDB no devolvió plataformas para España.');
}

async function loadTmdbProviders() {
  const token = getTmdbToken();
  if (!token) return;
  setTmdbTokenStatus('Cargando plataformas disponibles en España…');
  document.querySelector('#clear-tmdb-token').hidden = false;
  try {
    const response = await fetchTmdbJson('/watch/providers/tv?watch_region=ES&language=es-ES', token);
    if (!Array.isArray(response.results)) throw new Error('La respuesta de plataformas de TMDB no tiene el formato esperado.');
    populateTmdbProviders(response.results);
    setTmdbTokenStatus(`${response.results.length} plataformas disponibles para consultar en España.`);
  } catch (error) {
    console.error('No se pudieron cargar las plataformas de TMDB.', error);
    setTmdbTokenStatus(error instanceof TypeError ? 'No se pudo conectar con TMDB. Comprueba tu conexión.' : error.message);
  }
}

async function saveTmdbToken() {
  const input = document.querySelector('#tmdb-token');
  const token = input.value.trim();
  if (!token) {
    setTmdbTokenStatus('Pega primero tu API Read Access Token de TMDB.');
    input.focus();
    return;
  }

  const button = document.querySelector('#save-tmdb-token');
  button.disabled = true;
  setTmdbTokenStatus('Validando token con TMDB…');
  try {
    await fetchTmdbJson('/configuration', token);
    localStorage.setItem(TMDB_TOKEN_KEY, token);
    input.value = '';
    setTmdbTokenStatus('Token validado y guardado solo en este navegador.');
    await loadTmdbProviders();
  } catch (error) {
    console.error('No se pudo validar o guardar el token de TMDB.', error);
    if (error instanceof TypeError) {
      setTmdbTokenStatus('No se pudo conectar con TMDB. Comprueba tu conexión.');
    } else if (error instanceof DOMException) {
      setTmdbTokenStatus('TMDB validó el token, pero este navegador no pudo guardarlo.');
    } else {
      setTmdbTokenStatus(error.message);
    }
  } finally {
    button.disabled = false;
  }
}

function renderTmdbResults() {
  const results = document.querySelector('#tmdb-results');
  const query = document.querySelector('#tmdb-title-filter').value.trim().toLocaleLowerCase('es');
  const matches = tmdbResults.filter((item) => `${item.name || ''} ${item.original_name || ''}`.toLocaleLowerCase('es').includes(query));
  results.replaceChildren();

  matches.forEach((item) => {
    const card = document.createElement('article');
    card.className = 'tmdb-card';
    if (item.poster_path) {
      const poster = document.createElement('img');
      poster.className = 'tmdb-poster';
      poster.src = `https://image.tmdb.org/t/p/w342${item.poster_path}`;
      poster.alt = '';
      poster.loading = 'lazy';
      card.append(poster);
    }

    const content = document.createElement('div');
    content.className = 'tmdb-card-content';
    const title = document.createElement('h3');
    title.textContent = item.name || item.original_name || 'Anime sin título';
    const year = document.createElement('p');
    year.className = 'field-hint';
    year.textContent = item.first_air_date ? item.first_air_date.slice(0, 4) : 'Año sin indicar';
    const overview = document.createElement('p');
    overview.className = 'tmdb-overview';
    overview.textContent = item.overview || 'Sin sinopsis disponible.';
    const addButton = document.createElement('button');
    addButton.className = 'button button-primary';
    addButton.type = 'button';
    addButton.textContent = 'Importar ficha';
    addButton.addEventListener('click', () => importTmdbAnime(item, addButton));
    content.append(title, year, overview, addButton);
    card.append(content);
    results.append(card);
  });

  document.querySelector('#tmdb-catalog-status').textContent = matches.length
    ? `${matches.length} títulos en esta página${query ? ' que coinciden con el filtro' : ''}.`
    : query ? 'No hay coincidencias en esta página.' : 'No se encontraron anime para esta plataforma y disponibilidad.';
}

async function loadTmdbCatalog(page = 1) {
  const providerId = document.querySelector('#tmdb-provider').value;
  const provider = tmdbProviders.find((item) => String(item.provider_id) === providerId);
  if (!providerId || !provider) {
    document.querySelector('#tmdb-catalog-status').textContent = 'Elige una plataforma.';
    return;
  }

  const monetization = document.querySelector('#tmdb-monetization').value;
  const button = document.querySelector('#load-tmdb-catalog');
  button.disabled = true;
  document.querySelector('#tmdb-catalog-status').textContent = 'Buscando anime en el catálogo de TMDB…';
  const params = new URLSearchParams({
    with_origin_country: 'JP',
    with_genres: '16',
    with_watch_providers: providerId,
    watch_region: 'ES',
    with_watch_monetization_types: monetization,
    sort_by: 'popularity.desc',
    page: String(page),
    language: 'es-ES',
  });
  try {
    const response = await fetchTmdbJson(`/discover/tv?${params}`);
    if (!Array.isArray(response.results)) throw new Error('La respuesta del catálogo TMDB no tiene el formato esperado.');
    tmdbResults = response.results.filter((item) => item && Number.isInteger(item.id) && item.id > 0);
    tmdbPage = response.page || page;
    tmdbTotalPages = Math.min(response.total_pages || page, 500);
    document.querySelector('#tmdb-title-filter').value = '';
    document.querySelector('#tmdb-page-label').textContent = `Página ${tmdbPage} de ${tmdbTotalPages}`;
    document.querySelector('#tmdb-previous').disabled = tmdbPage <= 1;
    document.querySelector('#tmdb-next').disabled = tmdbPage >= tmdbTotalPages;
    renderTmdbResults();
    if (tmdbResults.length) {
      document.querySelector('#tmdb-catalog-status').textContent =
        `${response.total_results || tmdbResults.length} series encontradas en ${provider.provider_name}, España.`;
    }
  } catch (error) {
    console.error('No se pudo consultar el catálogo de TMDB.', error);
    document.querySelector('#tmdb-catalog-status').textContent = error instanceof TypeError
      ? 'No se pudo conectar con TMDB. Comprueba tu conexión.'
      : error.message;
    document.querySelector('#tmdb-results').replaceChildren();
    document.querySelector('#tmdb-page-label').textContent = '';
    document.querySelector('#tmdb-previous').disabled = true;
    document.querySelector('#tmdb-next').disabled = true;
  } finally {
    button.disabled = false;
  }
}

function fillAnimeForm(values) {
  Object.entries(values).forEach(([name, value]) => {
    const field = form.elements.namedItem(name);
    if (field) field.value = value;
  });
  form.querySelector('[name="title"]').focus();
  form.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function importTmdbAnime(item, button) {
  if (!item || !Number.isInteger(item.id) || item.id < 1) {
    document.querySelector('#tmdb-catalog-status').textContent = 'La ficha seleccionada no tiene un identificador TMDB válido.';
    return;
  }
  button.disabled = true;
  document.querySelector('#tmdb-catalog-status').textContent = 'Descargando ficha, temporadas y reparto de TMDB…';
  const provider = tmdbProviders.find((candidate) => candidate.provider_id === Number(document.querySelector('#tmdb-provider').value));
  try {
    const [details, credits, watchProviders] = await Promise.all([
      fetchTmdbJson(`/tv/${item.id}?language=es-ES`),
      fetchTmdbJson(`/tv/${item.id}/credits?language=es-ES`).catch((error) => {
        console.error('No se pudo consultar el reparto en TMDB.', error);
        return null;
      }),
      fetchTmdbJson(`/tv/${item.id}/watch/providers`).catch((error) => {
        console.error('No se pudo consultar la disponibilidad regional en TMDB.', error);
        return null;
      }),
    ]);
    const episodes = (details.seasons || [])
      .filter((season) => season.season_number > 0 && Number.isInteger(season.episode_count) && season.episode_count > 0)
      .map((season) => season.episode_count);
    const validEpisodes = episodes.length > 0 && episodes.length <= 50
      && episodes.every((count) => count <= 500)
      && episodes.reduce((sum, count) => sum + count, 0) <= 2000;
    const imagePath = details.backdrop_path || details.poster_path;
    const creators = (details.created_by || []).map((person) => person.name).filter(Boolean);
    const cast = (credits?.cast || []).map((person) => person.name).filter(Boolean);
    const spainAvailability = watchProviders?.results?.ES;
    const availabilityTypes = [
      ['flatrate', 'suscripción'],
      ['free', 'gratis'],
      ['ads', 'con anuncios'],
      ['rent', 'alquiler'],
      ['buy', 'compra'],
    ];
    const services = [...new Set(availabilityTypes.flatMap(([key, label]) => (
      (spainAvailability?.[key] || []).map((service) => `${service.provider_name} (${label})`)
    )))];
    document.querySelector('#anime-form').hidden = false;
    fillAnimeForm({
      title: (details.name || details.original_name || item.name || '').slice(0, 120),
      studio: (details.production_companies || []).map((company) => company.name).filter(Boolean).join(', ').slice(0, 100),
      authors: [...new Set(creators)].join(', ').slice(0, 300),
      genres: (details.genres || []).map((genre) => genre.name).filter(Boolean).join(', ').slice(0, 200),
      cast: [...new Set(cast)].slice(0, 8).join(', ').slice(0, 300),
      episodes: validEpisodes ? episodes.join(', ') : '',
      image: imagePath ? `https://image.tmdb.org/t/p/w1280${imagePath}` : '',
      services: (services.length ? services.join(', ') : provider?.provider_name || '').slice(0, 500),
      removalDate: '',
      sourceUrl: `https://www.themoviedb.org/tv/${encodeURIComponent(details.id)}`,
      sourceName: 'TMDB',
    });
    const notes = [];
    if (!credits) notes.push('No se pudo cargar el reparto.');
    if (!spainAvailability) notes.push('No se pudo cargar la lista de plataformas; se conserva la seleccionada.');
    document.querySelector('#tmdb-catalog-status').textContent = (validEpisodes
      ? 'Ficha importada. Revisa los datos y añade tu estado o comentario antes de guardar.'
      : 'Ficha importada, pero las temporadas o episodios necesitan revisión manual antes de guardar.')
      + (notes.length ? ` ${notes.join(' ')}` : ' Se importaron las plataformas registradas para España.');
  } catch (error) {
    console.error('No se pudo importar la ficha de TMDB.', error);
    document.querySelector('#tmdb-catalog-status').textContent = error instanceof TypeError
      ? 'No se pudo conectar con TMDB. Comprueba tu conexión.'
      : error.message;
  } finally {
    button.disabled = false;
  }
}

document.querySelector('#show-form').addEventListener('click', openForm);
document.querySelector('#empty-add').addEventListener('click', openForm);
document.querySelector('#close-form').addEventListener('click', () => { form.hidden = true; });
document.querySelector('#show-streaming-catalog').addEventListener('click', async () => {
  const panel = document.querySelector('#streaming-catalog');
  panel.hidden = false;
  panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (getTmdbToken() && !tmdbProviders.length) await loadTmdbProviders();
});
document.querySelector('#close-streaming-catalog').addEventListener('click', () => {
  document.querySelector('#streaming-catalog').hidden = true;
});
document.querySelector('#save-tmdb-token').addEventListener('click', saveTmdbToken);
document.querySelector('#clear-tmdb-token').addEventListener('click', () => {
  try {
    localStorage.removeItem(TMDB_TOKEN_KEY);
    document.querySelector('#tmdb-token').value = '';
    tmdbProviders = [];
    tmdbResults = [];
    document.querySelector('#tmdb-browser').hidden = true;
    document.querySelector('#clear-tmdb-token').hidden = true;
    document.querySelector('#tmdb-results').replaceChildren();
    setTmdbTokenStatus('Token eliminado de este navegador.');
  } catch (error) {
    console.error('No se pudo eliminar el token local de TMDB.', error);
    setTmdbTokenStatus('No se pudo eliminar el token. Revisa los permisos de almacenamiento del navegador.');
  }
});
document.querySelector('#load-tmdb-catalog').addEventListener('click', () => loadTmdbCatalog(1));
document.querySelector('#tmdb-previous').addEventListener('click', () => loadTmdbCatalog(tmdbPage - 1));
document.querySelector('#tmdb-next').addEventListener('click', () => loadTmdbCatalog(tmdbPage + 1));
document.querySelector('#tmdb-title-filter').addEventListener('input', renderTmdbResults);
document.querySelector('#search-input').addEventListener('input', render);
document.querySelector('#status-filter').addEventListener('change', render);
['service-filter', 'author-filter', 'studio-filter', 'genre-filter', 'removal-filter'].forEach((id) => {
  document.querySelector(`#${id}`).addEventListener('change', render);
});

async function fetchJikanJson(path) {
  const response = await fetch(`${JIKAN_API}${path}`, {
    headers: { Accept: 'application/json' },
  });
  if (response.status === 429) throw new Error('El catálogo está recibiendo demasiadas búsquedas. Espera un momento y vuelve a intentarlo.');
  if (!response.ok) throw new Error(`Jikan respondió con el error ${response.status}.`);
  return response.json();
}

function showCatalogResults(items) {
  catalogResults.replaceChildren();
  const validItems = items.filter((anime) => anime && Number.isInteger(anime.mal_id) && anime.mal_id > 0 && typeof anime.title === 'string');
  if (!validItems.length) {
    catalogResults.hidden = true;
    catalogStatus.textContent = 'No se encontraron títulos. Prueba con otro nombre.';
    return;
  }

  validItems.forEach((anime) => {
    const button = document.createElement('button');
    button.className = 'catalog-result';
    button.type = 'button';
    const title = document.createElement('span');
    title.className = 'catalog-result-title';
    title.textContent = anime.title_english || anime.title || 'Título sin nombre';
    const detail = document.createElement('span');
    detail.className = 'catalog-result-detail';
    const info = [anime.type, anime.year, anime.episodes ? `${anime.episodes} episodios` : 'episodios desconocidos']
      .filter(Boolean);
    detail.textContent = info.join(' · ');
    button.append(title, detail);
    button.addEventListener('click', () => importCatalogAnime(anime, button));
    catalogResults.append(button);
  });
  catalogResults.hidden = false;
  catalogStatus.textContent = `${validItems.length} resultados. Selecciona la serie que quieras importar.`;
}

async function searchJikanCatalog() {
  const query = catalogQuery.value.trim();
  if (!query) {
    catalogStatus.textContent = 'Escribe un título para buscar en el catálogo.';
    catalogQuery.focus();
    return;
  }

  catalogSearchButton.disabled = true;
  catalogStatus.textContent = 'Buscando en Jikan…';
  catalogResults.hidden = true;
  try {
    const params = new URLSearchParams({ q: query, limit: '8', sfw: 'true' });
    const result = await fetchJikanJson(`/anime?${params}`);
    if (!Array.isArray(result.data)) throw new Error('La respuesta del catálogo no tiene el formato esperado.');
    showCatalogResults(result.data);
  } catch (error) {
    console.error('No se pudo buscar en el catálogo Jikan.', error);
    catalogStatus.textContent = error instanceof TypeError
      ? 'No se pudo conectar con Jikan. Comprueba tu conexión e inténtalo de nuevo.'
      : error.message;
  } finally {
    catalogSearchButton.disabled = false;
  }
}

function imageFromJikan(anime) {
  const image = anime.images?.webp?.large_image_url || anime.images?.jpg?.large_image_url || '';
  if (!image) return '';
  try {
    return ['http:', 'https:'].includes(new URL(image).protocol) ? image : '';
  } catch {
    return '';
  }
}

async function importCatalogAnime(anime, selectedButton) {
  catalogResults.hidden = true;
  catalogStatus.textContent = 'Importando ficha y consultando autores/reparto…';
  catalogResults.querySelectorAll('button').forEach((button) => { button.disabled = true; });

  const genres = [...(Array.isArray(anime.genres) ? anime.genres : []), ...(Array.isArray(anime.themes) ? anime.themes : [])]
    .map((entry) => entry.name).filter(Boolean);
  const values = {
    title: (anime.title_english || anime.title || '').slice(0, 120),
    studio: (Array.isArray(anime.studios) ? anime.studios : []).map((studio) => studio.name).filter(Boolean).join(', ').slice(0, 100),
    authors: '',
    genres: [...new Set(genres)].join(', ').slice(0, 200),
    cast: '',
    episodes: Number.isInteger(anime.episodes) && anime.episodes > 0 ? String(anime.episodes) : '',
    image: imageFromJikan(anime),
    services: (Array.isArray(anime.streaming) ? anime.streaming : []).map((service) => service.name).filter(Boolean).join(', ').slice(0, 500),
    sourceUrl: `https://myanimelist.net/anime/${encodeURIComponent(anime.mal_id)}`,
    sourceName: 'MyAnimeList',
  };
  for (const [name, value] of Object.entries(values)) {
    const field = form.elements.namedItem(name);
    if (field) field.value = value;
  }

  const errors = [];
  if (Number.isInteger(anime.mal_id) && anime.mal_id > 0) {
    const requests = [
      fetchJikanJson(`/anime/${anime.mal_id}/staff`).then((result) => {
        const creators = (result.data || [])
          .filter((member) => (member.positions || []).some((position) => /original creator|original story|story & art/i.test(position)))
          .map((member) => member.person?.name).filter(Boolean);
        form.elements.namedItem('authors').value = [...new Set(creators)].join(', ').slice(0, 300);
      }),
      fetchJikanJson(`/anime/${anime.mal_id}/characters`).then((result) => {
        const actors = (result.data || []).flatMap((character) => character.voice_actors || [])
          .filter((actor) => actor.language === 'Japanese')
          .map((actor) => actor.person?.name).filter(Boolean);
        form.elements.namedItem('cast').value = [...new Set(actors)].slice(0, 8).join(', ').slice(0, 300);
      }),
    ];
    const outcomes = await Promise.allSettled(requests);
    if (outcomes.some((outcome) => outcome.status === 'rejected')) {
      errors.push('No se pudieron cargar algunos datos de autores o reparto; puedes completarlos manualmente.');
      console.error('Jikan no pudo completar todos los datos adicionales.', outcomes.filter((outcome) => outcome.status === 'rejected'));
    }
  }

  catalogQuery.value = values.title;
  catalogStatus.textContent = errors[0]
    || (values.episodes ? 'Datos importados. Revísalos antes de guardar.' : 'Datos importados. Jikan no indica episodios: escribe el número para poder guardar.');
  form.querySelector('[name="title"]').focus();
  if (selectedButton.isConnected) selectedButton.disabled = false;
}

catalogSearchButton.addEventListener('click', searchJikanCatalog);
catalogQuery.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    searchJikanCatalog();
  }
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const values = new FormData(form);
  const episodes = String(values.get('episodes')).split(',').map((part) => Number(part.trim()));
  if (!episodes.length || episodes.some((count) => !Number.isInteger(count) || count < 1 || count > 500)
    || episodes.length > 50 || episodes.reduce((sum, count) => sum + count, 0) > 2000) {
    showToast('Indica hasta 50 temporadas y 2.000 episodios en total (máximo 500 por temporada).');
    return;
  }

  let image = String(values.get('image')).trim();
  if (image) {
    try {
      const url = new URL(image);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('URL no permitida');
      image = url.href;
    } catch {
      showToast('La imagen debe ser una dirección web válida (https://).');
      return;
    }
  }
  const title = String(values.get('title')).trim();
  if (!title) {
    showToast('Escribe el título del anime.');
    return;
  }
  if (animeList.some((anime) => anime.title.toLocaleLowerCase('es') === title.toLocaleLowerCase('es'))) {
    showToast('Ese anime ya está en tu biblioteca.');
    return;
  }

  const anime = {
    id: crypto.randomUUID(),
    title,
    studio: String(values.get('studio')).trim(),
    authors: String(values.get('authors')).trim(),
    genres: String(values.get('genres')).trim(),
    cast: String(values.get('cast')).trim(),
    episodes,
    watched: episodes.map((count) => Array(count).fill(false)),
    image,
    services: String(values.get('services')).trim(),
    removalDate: String(values.get('removalDate')).trim(),
    comments: String(values.get('comments')).trim(),
    sourceUrl: String(values.get('sourceUrl')).trim(),
    sourceName: String(values.get('sourceName')).trim(),
    status: String(values.get('status')),
  };
  animeList.unshift(anime);
  if (saveLibrary()) {
    form.reset();
    form.hidden = true;
    render();
    showToast(`${title} se añadió a tu biblioteca.`);
  } else {
    animeList.shift();
  }
});

document.querySelector('#export-button').addEventListener('click', () => {
  const backup = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), anime: animeList }, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(backup);
  link.download = 'mi-biblioteca-anime.json';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 0);
  showToast('Copia de seguridad descargada.');
});

const importFile = document.querySelector('#import-file');
document.querySelector('#import-button').addEventListener('click', () => importFile.click());
importFile.addEventListener('change', async () => {
  const file = importFile.files?.[0];
  if (!file) return;
  try {
    const backup = JSON.parse(await file.text());
    const imported = Array.isArray(backup) ? backup : backup.anime;
    if (!Array.isArray(imported) || !imported.every(isAnime)) throw new Error('Formato de copia no reconocido.');
    if (!window.confirm(`¿Reemplazar tu biblioteca actual por los ${imported.length} títulos de la copia?`)) return;
    const previous = animeList;
    animeList = imported;
    if (saveLibrary()) {
        expandedPanels.clear();
      render();
      showToast('Biblioteca restaurada correctamente.');
    } else {
      animeList = previous;
    }
  } catch (error) {
    console.error('No se pudo restaurar la copia.', error);
    showToast('No se pudo leer la copia. Comprueba que sea un JSON exportado por esta aplicación.');
  } finally {
    importFile.value = '';
  }
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error) => {
      console.error('No se pudo activar el modo sin conexión.', error);
    });
  });
}

render();
