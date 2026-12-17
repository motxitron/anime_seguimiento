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
let animeList = loadLibrary();
let toastTimer;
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
    || (item.removalDate !== undefined && typeof item.removalDate !== 'string')) return false;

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

  body.append(title, meta, progressLine, progress, footer);
  card.append(art, body, panel);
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

document.querySelector('#show-form').addEventListener('click', openForm);
document.querySelector('#empty-add').addEventListener('click', openForm);
document.querySelector('#close-form').addEventListener('click', () => { form.hidden = true; });
document.querySelector('#search-input').addEventListener('input', render);
document.querySelector('#status-filter').addEventListener('change', render);
['service-filter', 'author-filter', 'studio-filter', 'genre-filter', 'removal-filter'].forEach((id) => {
  document.querySelector(`#${id}`).addEventListener('change', render);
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
