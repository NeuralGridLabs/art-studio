type SearchItem = {
  title: string;
  subtitle?: string;
  url: string;
  type: string;
  image?: string;
};

const SAVED_WORKS = 'as:saved-works';
const SAVED_ARTISTS = 'as:saved-artists';
const RECENT_SEARCHES = 'as:recent-searches';
const ANNOUNCEMENT_DISMISSED = 'as:announcement-dismissed';
const timers: number[] = [];

let searchItems: SearchItem[] | null = null;
let searchLoading: Promise<void> | null = null;
let searchHighlight = -1;
let searchDebounce = 0;

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function readList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    const value = raw ? JSON.parse(raw) : [];
    return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function writeList(key: string, value: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify([...new Set(value)]));
  } catch {
    /* storage unavailable */
  }
}

function clearTimers() {
  while (timers.length) {
    const id = timers.pop();
    if (id) window.clearInterval(id);
  }
}

function currentTheme(): 'light' | 'dark' {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function applyTheme(theme: 'light' | 'dark') {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((button) => {
    button.setAttribute('aria-pressed', String(theme === 'dark'));
    button.setAttribute(
      'aria-label',
      theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
    );
  });
}

function toggleTheme() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem('theme', next);
  } catch {
    /* ignore */
  }
  applyTheme(next);
}

function updateSavedCount() {
  const total = readList(SAVED_WORKS).length + readList(SAVED_ARTISTS).length;
  document.querySelectorAll<HTMLElement>('[data-saved-count]').forEach((el) => {
    el.textContent = total > 99 ? '99+' : String(total);
    el.dataset.empty = total === 0 ? 'true' : 'false';
  });
}

function syncSaveButtons() {
  const works = readList(SAVED_WORKS);
  const artists = readList(SAVED_ARTISTS);

  document.querySelectorAll<HTMLButtonElement>('[data-save-work]').forEach((button) => {
    const slug = button.dataset.saveWork ?? '';
    const saved = works.includes(slug);
    const title = button.dataset.title ?? 'this work';
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', saved ? `Remove ${title} from saved` : `Save ${title}`);
    const label = button.querySelector<HTMLElement>('[data-save-label]');
    if (label) label.textContent = saved ? 'Saved' : button.dataset.label ?? 'Save work';
  });

  document.querySelectorAll<HTMLButtonElement>('[data-save-artist]').forEach((button) => {
    const slug = button.dataset.saveArtist ?? '';
    const saved = artists.includes(slug);
    const name = button.dataset.name ?? 'this artist';
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', saved ? `Remove ${name} from saved` : `Save ${name}`);
    const label = button.querySelector<HTMLElement>('[data-save-label]');
    if (label) label.textContent = saved ? 'Saved' : 'Save artist';
  });
}

function toggleSaved(kind: 'work' | 'artist', slug: string) {
  const key = kind === 'work' ? SAVED_WORKS : SAVED_ARTISTS;
  const list = readList(key);
  const next = list.includes(slug) ? list.filter((item) => item !== slug) : [...list, slug];
  writeList(key, next);
  syncSaveButtons();
  updateSavedCount();
  applySavedPage();
}

function initTheme() {
  applyTheme(currentTheme());
}

const desktopMenu = () => window.matchMedia('(min-width: 901px)').matches;

function closeMegaPanels(focusToggle = false) {
  const header = document.querySelector<HTMLElement>('[data-site-header]');
  if (!header) return;
  let firstOpen: HTMLButtonElement | null = null;
  header.querySelectorAll<HTMLButtonElement>('[data-mega-toggle]').forEach((button) => {
    if (button.getAttribute('aria-expanded') === 'true' && !firstOpen) firstOpen = button;
    button.setAttribute('aria-expanded', 'false');
  });
  header.querySelectorAll<HTMLElement>('[data-mega-panel]').forEach((panel) => {
    panel.hidden = true;
  });
  delete header.dataset.menuOpen;
  if (focusToggle) firstOpen?.focus();
}

function initHeader() {
  const header = document.querySelector<HTMLElement>('[data-site-header]');
  const toggle = document.querySelector<HTMLButtonElement>('[data-mobile-toggle]');
  const nav = document.querySelector<HTMLElement>('[data-mobile-nav]');

  if (toggle && nav && !toggle.dataset.bound) {
    toggle.dataset.bound = '1';
    const setOpen = (open: boolean, focusToggle = false) => {
      nav.classList.toggle('is-open', open);
      document.body.classList.toggle('menu-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      header?.classList.remove('is-hidden');
      if (!open && focusToggle) toggle.focus();
    };
    toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        event.preventDefault();
        setOpen(false, true);
      }
    };
    toggle.addEventListener('keydown', closeOnEscape);
    nav.addEventListener('keydown', closeOnEscape);
    nav.querySelector<HTMLButtonElement>('[data-mobile-close]')?.addEventListener('click', () => {
      setOpen(false, true);
    });
    nav.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((link) => {
      link.addEventListener('click', () => setOpen(false));
    });
  }

  if (!header || header.dataset.megaReady) return;
  header.dataset.megaReady = '1';

  const toggles = [...header.querySelectorAll<HTMLButtonElement>('[data-mega-toggle]')];
  const openPanel = (button: HTMLButtonElement) => {
    const panel = document.getElementById(button.getAttribute('aria-controls') ?? '');
    if (!panel) return;
    closeMegaPanels();
    button.setAttribute('aria-expanded', 'true');
    panel.hidden = false;
    header.dataset.menuOpen = 'true';
  };

  toggles.forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      if (button.getAttribute('aria-expanded') === 'true') closeMegaPanels(true);
      else openPanel(button);
    });
  });

  header.addEventListener('mouseleave', () => {
    if (desktopMenu()) closeMegaPanels();
  });
  header.addEventListener('focusout', (event) => {
    if (header.contains(event.relatedTarget as Node | null)) return;
    if (header.dataset.menuOpen === 'true') closeMegaPanels();
  });

  header.querySelectorAll<HTMLButtonElement>('[data-mega-letter]').forEach((button) => {
    button.addEventListener('click', () => {
      const panel = button.closest<HTMLElement>('[data-mega-panel]');
      if (!panel) return;
      const letter = button.dataset.megaLetter ?? '';
      const active = button.getAttribute('aria-pressed') === 'true';
      panel.querySelectorAll<HTMLButtonElement>('[data-mega-letter]').forEach((other) => {
        other.setAttribute('aria-pressed', 'false');
      });
      panel.querySelectorAll<HTMLElement>('[data-mega-artist-letter]').forEach((artist) => {
        artist.hidden = active || !artist.dataset.megaArtistLetter?.startsWith(letter);
      });
      if (!active) button.setAttribute('aria-pressed', 'true');
    });
  });
}

function initAnnouncement() {
  const bar = document.querySelector<HTMLElement>('[data-announcement]');
  if (!bar || bar.dataset.bound) return;
  bar.dataset.bound = '1';
  const key = bar.dataset.announcementKey ?? 'fallback';
  const dismissed = readList(ANNOUNCEMENT_DISMISSED);
  if (dismissed.includes(key)) {
    bar.hidden = true;
    return;
  }
  bar.querySelector<HTMLButtonElement>('[data-announcement-close]')?.addEventListener('click', () => {
    bar.hidden = true;
    writeList(ANNOUNCEMENT_DISMISSED, [key, ...dismissed].slice(0, 10));
  });
}

function initHours() {
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  document.querySelectorAll<HTMLElement>('[data-hours-status]').forEach((status) => {
    let hours: { day: string; open: string; close: string }[] = [];
    try {
      const parsed: unknown = JSON.parse(status.dataset.hours ?? '[]');
      if (Array.isArray(parsed)) hours = parsed as typeof hours;
    } catch {
      /* keep unknown state */
    }
    const label = status.querySelector<HTMLElement>('[data-hours-label]');
    const now = new Date();
    const today = hours.find((entry) =>
      entry.day.toLowerCase().startsWith(DAY_NAMES[now.getDay()].toLowerCase()),
    );
    if (!today || today.open.toLowerCase() === 'closed') {
      status.dataset.state = today ? 'closed' : 'unknown';
      if (label) label.textContent = today ? 'Closed today' : 'Hours TO CONFIRM';
      return;
    }
    const toMinutes = (value: string) => {
      const [hour, minute] = value.split(':').map(Number);
      return hour * 60 + minute;
    };
    if (!/^\d{1,2}:\d{2}$/.test(today.open) || !/^\d{1,2}:\d{2}$/.test(today.close)) {
      status.dataset.state = 'unknown';
      if (label) label.textContent = 'Hours TO CONFIRM';
      return;
    }
    const current = now.getHours() * 60 + now.getMinutes();
    const open = toMinutes(today.open);
    const close = toMinutes(today.close);
    const isOpen = current >= open && current < close;
    status.dataset.state = isOpen ? 'open' : 'closed';
    if (label) label.textContent = isOpen ? 'Open now' : 'Closed now';
  });
}

function initNewsletter() {
  document.querySelectorAll<HTMLFormElement>('[data-newsletter-form], [data-visit-form]').forEach((form) => {
    if (form.dataset.bound) return;
    form.dataset.bound = '1';
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      const success = form.querySelector<HTMLElement>('[data-newsletter-success], [data-visit-success]');
      if (success) success.hidden = false;
      form.reset();
    });
  });
}

function initFade() {
  document.querySelectorAll<HTMLImageElement>('img[data-fade]').forEach((img) => {
    const markLoaded = () => img.classList.add('is-loaded');
    if (img.complete) {
      markLoaded();
      return;
    }
    if (img.dataset.fadeBound) return;
    img.dataset.fadeBound = '1';
    img.addEventListener('load', markLoaded, { once: true });
    img.addEventListener('error', markLoaded, { once: true });
  });
}

function initRoomScroller() {
  const viewport = document.querySelector<HTMLElement>('[data-room-viewport]');
  if (!viewport || viewport.dataset.ready) return;
  viewport.dataset.ready = '1';
  const prev = document.querySelector<HTMLButtonElement>('[data-room-prev]');
  const next = document.querySelector<HTMLButtonElement>('[data-room-next]');
  const step = () => Math.max(viewport.clientWidth * 0.8, 320);

  const update = () => {
    const max = viewport.scrollWidth - viewport.clientWidth - 2;
    if (prev) prev.disabled = viewport.scrollLeft <= 2;
    if (next) next.disabled = viewport.scrollLeft >= max;
  };

  prev?.addEventListener('click', () =>
    viewport.scrollBy({ left: -step(), behavior: reducedMotion() ? 'auto' : 'smooth' }),
  );
  next?.addEventListener('click', () =>
    viewport.scrollBy({ left: step(), behavior: reducedMotion() ? 'auto' : 'smooth' }),
  );
  viewport.addEventListener('scroll', update, { passive: true });

  viewport.addEventListener(
    'wheel',
    (event) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const max = viewport.scrollWidth - viewport.clientWidth;
      if (max <= 0) return;
      if ((viewport.scrollLeft <= 0 && event.deltaY < 0) || (viewport.scrollLeft >= max && event.deltaY > 0)) return;
      event.preventDefault();
      viewport.scrollLeft += event.deltaY;
    },
    { passive: false },
  );

  let startX: number | null = null;
  let startLeft = 0;
  let dragged = false;
  viewport.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') return;
    startX = event.clientX;
    startLeft = viewport.scrollLeft;
    dragged = false;
  });
  viewport.addEventListener('pointermove', (event) => {
    if (startX === null) return;
    const delta = event.clientX - startX;
    if (Math.abs(delta) > 6) {
      dragged = true;
      viewport.classList.add('is-dragging');
      viewport.scrollLeft = startLeft - delta;
    }
  });
  const endDrag = () => {
    startX = null;
    window.setTimeout(() => {
      dragged = false;
      viewport.classList.remove('is-dragging');
    }, 0);
  };
  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);
  viewport.addEventListener(
    'click',
    (event) => {
      if (!dragged) return;
      event.preventDefault();
      event.stopPropagation();
    },
    true,
  );

  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(update).observe(viewport);
  update();
}

function initRails() {
  document.querySelectorAll<HTMLElement>('[data-rail-block]').forEach((block) => {
    if (block.dataset.railReady) return;
    const track = block.querySelector<HTMLElement>('[data-rail-track]');
    if (!track) return;
    block.dataset.railReady = '1';
    const prev = block.querySelector<HTMLButtonElement>('[data-rail-prev]');
    const next = block.querySelector<HTMLButtonElement>('[data-rail-next]');

    const update = () => {
      const max = track.scrollWidth - track.clientWidth - 2;
      if (prev) prev.disabled = track.scrollLeft <= 2;
      if (next) next.disabled = track.scrollLeft >= max;
    };

    const step = () => Math.max(track.clientWidth * 0.85, 220);
    prev?.addEventListener('click', () =>
      track.scrollBy({ left: -step(), behavior: reducedMotion() ? 'auto' : 'smooth' }),
    );
    next?.addEventListener('click', () =>
      track.scrollBy({ left: step(), behavior: reducedMotion() ? 'auto' : 'smooth' }),
    );
    track.addEventListener('scroll', update, { passive: true });
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(update).observe(track);
    update();
  });
}

function initCarousel() {
  document.querySelectorAll<HTMLElement>('[data-carousel]').forEach((root) => {
    if (root.dataset.carouselReady) return;
    const slides = [...root.querySelectorAll<HTMLElement>('[data-slide]')];
    if (slides.length === 0) return;
    root.dataset.carouselReady = '1';

    const dots = [...root.querySelectorAll<HTMLButtonElement>('[data-carousel-dot]')];
    const prev = root.querySelector<HTMLButtonElement>('[data-carousel-prev]');
    const next = root.querySelector<HTMLButtonElement>('[data-carousel-next]');
    const pause = root.querySelector<HTMLButtonElement>('[data-carousel-pause]');
    const pauseIcon = pause?.querySelector<SVGElement>('.pause-icon');
    const playIcon = pause?.querySelector<SVGElement>('.play-icon');
    let index = 0;
    let paused = false;
    let focusWithin = false;
    let timer = 0;

    const show = (target: number) => {
      index = (target + slides.length) % slides.length;
      slides.forEach((slide, i) => {
        slide.classList.toggle('is-active', i === index);
        slide.setAttribute('aria-hidden', String(i !== index));
        slide.toggleAttribute('inert', i !== index);
      });
      dots.forEach((dot, i) => {
        dot.classList.toggle('is-active', i === index);
        if (i === index) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
    };

    const stop = () => {
      if (timer) window.clearInterval(timer);
      timer = 0;
    };

    const start = (force = false) => {
      stop();
      if (paused || (!force && focusWithin) || reducedMotion()) return;
      timer = window.setInterval(() => show(index + 1), 7000);
      timers.push(timer);
    };

    const go = (target: number) => {
      show(target);
      start(true);
    };

    const setPaused = (value: boolean) => {
      paused = value;
      pause?.setAttribute('aria-pressed', String(value));
      pause?.setAttribute('aria-label', value ? 'Play slideshow' : 'Pause slideshow');
      if (pauseIcon) pauseIcon.toggleAttribute('hidden', value);
      if (playIcon) playIcon.toggleAttribute('hidden', !value);
      const text = pause?.querySelector('span');
      if (text) text.textContent = value ? 'Play' : 'Pause';
      if (value) stop();
      else start(true);
    };

    prev?.addEventListener('click', () => go(index - 1));
    next?.addEventListener('click', () => go(index + 1));
    pause?.addEventListener('click', () => setPaused(!paused));
    dots.forEach((dot, i) =>
      dot.addEventListener('click', () => go(Number(dot.dataset.carouselDot ?? i))),
    );

    root.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        go(index - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        go(index + 1);
      }
    });

    let pointerStart: number | null = null;
    root.addEventListener('pointerdown', (event) => {
      if ((event.target as Element).closest('button, a')) return;
      pointerStart = event.clientX;
    });
    root.addEventListener('pointerup', (event) => {
      if (pointerStart === null) return;
      const delta = event.clientX - pointerStart;
      pointerStart = null;
      if (Math.abs(delta) > 45) go(index + (delta < 0 ? 1 : -1));
    });
    root.addEventListener('pointercancel', () => (pointerStart = null));

    root.addEventListener('mouseenter', () => {
      if (!paused) stop();
    });
    root.addEventListener('mouseleave', () => {
      if (!paused) start();
    });
    root.addEventListener('focusin', () => {
      focusWithin = true;
      stop();
    });
    root.addEventListener('focusout', (event) => {
      if (root.contains(event.relatedTarget as Node | null)) return;
      focusWithin = false;
      if (!paused) start();
    });

    if (reducedMotion() && pause) {
      pause.disabled = true;
      pause.setAttribute('aria-label', 'Autoplay off due to reduced motion preference');
    }

    start();
  });
}

function initArtistDirectory() {
  const root = document.querySelector<HTMLElement>('[data-artist-toolbar]');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = '1';
  const input = root.querySelector<HTMLInputElement>('[data-artist-search]');
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-artist-letter-filter]')];
  const rows = [...document.querySelectorAll<HTMLElement>('[data-artist-row]')];
  const count = document.querySelector<HTMLElement>('[data-artist-count]');
  const empty = document.querySelector<HTMLElement>('[data-artist-empty]');
  const clear = document.querySelector<HTMLButtonElement>('[data-artist-clear]');
  let letter = '';

  const apply = () => {
    const query = (input?.value ?? '').trim().toLowerCase();
    let visible = 0;
    rows.forEach((row) => {
      const matches =
        (!letter || row.dataset.letter === letter) &&
        (!query || (row.dataset.name ?? '').toLowerCase().includes(query));
      row.hidden = !matches;
      if (matches) visible += 1;
    });
    if (count) count.textContent = `${visible} ${visible === 1 ? 'artist' : 'artists'}`;
    if (empty) empty.hidden = visible > 0;
  };

  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      letter = button.dataset.artistLetterFilter ?? '';
      buttons.forEach((other) => {
        const active = other === button;
        other.setAttribute('aria-pressed', String(active));
        other.classList.toggle('is-active', active);
      });
      apply();
    });
  });
  input?.addEventListener('input', apply);
  clear?.addEventListener('click', () => {
    if (input) input.value = '';
    buttons[0]?.click();
  });
}

function initProjectDirectory() {
  const root = document.querySelector<HTMLElement>('[data-project-toolbar]');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = '1';
  const input = root.querySelector<HTMLInputElement>('[data-project-search]');
  const statusButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-project-status]')];
  const yearButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-project-year]')];
  const clientSelect = root.querySelector<HTMLSelectElement>('[data-project-client]');
  const count = document.querySelector<HTMLElement>('[data-project-count]');
  const empty = document.querySelector<HTMLElement>('[data-project-empty]');
  const clear = document.querySelector<HTMLButtonElement>('[data-project-clear]');
  const cards = [...document.querySelectorAll<HTMLElement>('[data-project-card]')];
  const groups = [...document.querySelectorAll<HTMLElement>('[data-project-group]')];
  let status = '';
  let year = '';

  const apply = () => {
    const query = (input?.value ?? '').trim().toLowerCase();
    const client = clientSelect?.value ?? '';
    let visible = 0;
    cards.forEach((card) => {
      const haystack = `${card.dataset.projectTitle ?? ''} ${card.dataset.projectClient ?? ''}`.toLowerCase();
      const matches =
        (!status || card.dataset.projectStatus === status) &&
        (!year || card.dataset.projectYear === year) &&
        (!client || card.dataset.projectClient === client) &&
        (!query || haystack.includes(query));
      card.hidden = !matches;
      if (matches) visible += 1;
    });
    groups.forEach((group) => {
      group.hidden = ![...group.querySelectorAll<HTMLElement>('[data-project-card]')].some((card) => !card.hidden);
    });
    if (count) count.textContent = `${visible} ${visible === 1 ? 'project' : 'projects'}`;
    if (empty) empty.hidden = visible > 0;
  };

  const bind = (buttons: HTMLButtonElement[], set: (value: string) => void) => {
    buttons.forEach((button) => {
      button.addEventListener('click', () => {
        set(button.dataset.projectStatus ?? button.dataset.projectYear ?? '');
        buttons.forEach((other) => {
          const active = other === button;
          other.setAttribute('aria-pressed', String(active));
          other.classList.toggle('is-active', active);
        });
        apply();
      });
    });
  };
  bind(statusButtons, (value) => (status = value));
  bind(yearButtons, (value) => (year = value));
  input?.addEventListener('input', apply);
  clientSelect?.addEventListener('change', apply);
  clear?.addEventListener('click', () => {
    if (input) input.value = '';
    if (clientSelect) clientSelect.value = '';
    statusButtons[0]?.click();
    yearButtons[0]?.click();
  });
}

function initFilters() {
  const root = document.querySelector<HTMLElement>('[data-works-page]');
  if (!root || root.dataset.filtersReady) return;
  const grid = root.querySelector<HTMLElement>('[data-works-grid]');
  if (!grid) return;
  root.dataset.filtersReady = '1';

  const cards = [...grid.querySelectorAll<HTMLElement>('[data-work-card]')];
  cards.forEach((card, i) => (card.dataset.originalOrder = String(i)));

  const category = root.querySelector<HTMLSelectElement>('[data-filter="category"]');
  const artist = root.querySelector<HTMLSelectElement>('[data-filter="artist"]');
  const sort = root.querySelector<HTMLSelectElement>('[data-filter="sort"]');
  const chips = [...root.querySelectorAll<HTMLButtonElement>('[data-filter-chip]')];
  const swatches = [...root.querySelectorAll<HTMLButtonElement>('[data-filter-color]')];
  const yearMinInput = root.querySelector<HTMLInputElement>('[data-year-min]');
  const yearMaxInput = root.querySelector<HTMLInputElement>('[data-year-max]');
  const yearReadout = root.querySelector<HTMLElement>('[data-year-readout]');
  const count = root.querySelector<HTMLElement>('[data-results-count]');
  const empty = root.querySelector<HTMLElement>('[data-empty-state]');
  const clear = root.querySelector<HTMLButtonElement>('[data-clear-filters]');

  const bounds = {
    min: Number(root.dataset.yearMin || 1500),
    max: Number(root.dataset.yearMax || 2030),
  };

  const params = new URLSearchParams(window.location.search);
  const state = {
    category: params.get('category') ?? '',
    mood: params.get('mood') ?? '',
    subject: params.get('subject') ?? '',
    color: (params.get('color') ?? '').toLowerCase().replace('#', ''),
    artist: params.get('artist') ?? '',
    yearMin: Number(params.get('yearMin') ?? bounds.min),
    yearMax: Number(params.get('yearMax') ?? bounds.max),
    sort: params.get('sort') ?? 'curated',
  };
  if (!Number.isFinite(state.yearMin)) state.yearMin = bounds.min;
  if (!Number.isFinite(state.yearMax)) state.yearMax = bounds.max;

  if (category && state.category) category.value = state.category;
  if (artist && state.artist) artist.value = state.artist;
  if (sort && state.sort) sort.value = state.sort;
  chips.forEach((chip) => {
    const group = chip.dataset.group as 'mood' | 'subject' | undefined;
    const value = chip.dataset.value ?? '';
    if (group) chip.setAttribute('aria-pressed', String(state[group] === value));
  });
  swatches.forEach((swatch) =>
    swatch.setAttribute(
      'aria-pressed',
      String((swatch.dataset.filterColor ?? '') === state.color),
    ),
  );
  if (yearMinInput) yearMinInput.value = String(state.yearMin);
  if (yearMaxInput) yearMaxInput.value = String(state.yearMax);

  const setReadout = () => {
    if (yearReadout) yearReadout.textContent = `${state.yearMin}–${state.yearMax}`;
  };

  const syncUrl = () => {
    const next = new URLSearchParams();
    if (state.category) next.set('category', state.category);
    if (state.mood) next.set('mood', state.mood);
    if (state.subject) next.set('subject', state.subject);
    if (state.color) next.set('color', state.color);
    if (state.artist) next.set('artist', state.artist);
    if (state.yearMin > bounds.min) next.set('yearMin', String(state.yearMin));
    if (state.yearMax < bounds.max) next.set('yearMax', String(state.yearMax));
    if (state.sort !== 'curated') next.set('sort', state.sort);
    const query = next.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
  };

  const sortCards = () => {
    const sorted = [...cards].sort((a, b) => {
      switch (state.sort) {
        case 'new':
          return (
            Number(b.dataset.new === 'true') - Number(a.dataset.new === 'true') ||
            Number(b.dataset.year || 0) - Number(a.dataset.year || 0)
          );
        case 'title':
          return (a.dataset.title ?? '').localeCompare(b.dataset.title ?? '');
        case 'artist':
          return (a.dataset.artist ?? '').localeCompare(b.dataset.artist ?? '');
        case 'year':
          return Number(b.dataset.year || 0) - Number(a.dataset.year || 0);
        default:
          return Number(a.dataset.originalOrder) - Number(b.dataset.originalOrder);
      }
    });
    sorted.forEach((card) => grid.appendChild(card));
  };

  const apply = (sync = true) => {
    const minActive = state.yearMin > bounds.min;
    const maxActive = state.yearMax < bounds.max;
    let visible = 0;

    cards.forEach((card) => {
      const matches =
        (!state.category || card.dataset.category === state.category) &&
        (!state.mood || card.dataset.mood === state.mood) &&
        (!state.subject || card.dataset.subject === state.subject) &&
        (!state.artist || card.dataset.artist === state.artist) &&
        (!state.color || (card.dataset.colors ?? '').split(' ').includes(state.color)) &&
        (!minActive && !maxActive
          ? true
          : Boolean(card.dataset.year) &&
            Number(card.dataset.year) >= state.yearMin &&
            Number(card.dataset.year) <= state.yearMax);
      card.hidden = !matches;
      if (matches) visible += 1;
    });

    sortCards();
    if (count) count.textContent = `${visible} ${visible === 1 ? 'work' : 'works'}`;
    if (empty) empty.hidden = visible !== 0;
    setReadout();
    if (sync) syncUrl();
  };

  category?.addEventListener('change', () => {
    state.category = category.value;
    apply();
  });
  artist?.addEventListener('change', () => {
    state.artist = artist.value;
    apply();
  });
  sort?.addEventListener('change', () => {
    state.sort = sort.value;
    apply();
  });

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const group = chip.dataset.group as 'mood' | 'subject' | undefined;
      const value = chip.dataset.value ?? '';
      if (!group) return;
      state[group] = state[group] === value ? '' : value;
      chips
        .filter((item) => item.dataset.group === group)
        .forEach((item) =>
          item.setAttribute('aria-pressed', String(item.dataset.value === state[group])),
        );
      apply();
    });
  });

  swatches.forEach((swatch) => {
    swatch.addEventListener('click', () => {
      const value = (swatch.dataset.filterColor ?? '').toLowerCase();
      state.color = state.color === value ? '' : value;
      swatches.forEach((item) =>
        item.setAttribute('aria-pressed', String(item.dataset.filterColor === state.color)),
      );
      apply();
    });
  });

  yearMinInput?.addEventListener('input', () => {
    state.yearMin = Number(yearMinInput.value);
    if (state.yearMin > state.yearMax) {
      state.yearMax = state.yearMin;
      if (yearMaxInput) yearMaxInput.value = String(state.yearMax);
    }
    apply();
  });
  yearMaxInput?.addEventListener('input', () => {
    state.yearMax = Number(yearMaxInput.value);
    if (state.yearMax < state.yearMin) {
      state.yearMin = state.yearMax;
      if (yearMinInput) yearMinInput.value = String(state.yearMin);
    }
    apply();
  });

  clear?.addEventListener('click', () => {
    state.category = '';
    state.mood = '';
    state.subject = '';
    state.color = '';
    state.artist = '';
    state.yearMin = bounds.min;
    state.yearMax = bounds.max;
    state.sort = 'curated';
    if (category) category.value = '';
    if (artist) artist.value = '';
    if (sort) sort.value = 'curated';
    if (yearMinInput) yearMinInput.value = String(bounds.min);
    if (yearMaxInput) yearMaxInput.value = String(bounds.max);
    chips.forEach((chip) => chip.setAttribute('aria-pressed', 'false'));
    swatches.forEach((swatch) => swatch.setAttribute('aria-pressed', 'false'));
    apply();
  });

  apply(false);
  setReadout();
}

function initTabs() {
  document.querySelectorAll<HTMLElement>('[data-tabs]').forEach((root) => {
    if (root.dataset.tabsReady) return;
    const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    if (tabs.length === 0) return;
    root.dataset.tabsReady = '1';
    const panels = tabs
      .map((tab) => document.getElementById(tab.getAttribute('aria-controls') ?? ''))
      .filter((panel): panel is HTMLElement => Boolean(panel));

    const select = (index: number, focus = false) => {
      tabs.forEach((tab, i) => {
        const active = i === index;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        if (active && focus) tab.focus();
      });
      panels.forEach((panel, i) => {
        panel.hidden = i !== index;
      });
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => select(index));
      tab.addEventListener('keydown', (event) => {
        let next = index;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        else return;
        event.preventDefault();
        select(next, true);
      });
    });

    select(0);
  });
}

async function loadSearchIndex() {
  if (searchItems) return;
  if (!searchLoading) {
    searchLoading = fetch('/search-index.json')
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((data) => {
        searchItems = Array.isArray(data.items) ? (data.items as SearchItem[]) : [];
      })
      .catch(() => {
        searchItems = [];
      });
  }
  await searchLoading;
}

function getSearchDialog() {
  return document.querySelector<HTMLDialogElement>('#search-dialog');
}

const SEARCH_GROUP_LABELS: Record<string, string> = {
  Work: 'Works',
  Artist: 'Artists',
  Project: 'Projects',
  Exhibition: 'Exhibitions',
  Story: 'Stories',
  Page: 'Pages',
};

function readRecentSearches(): string[] {
  return readList(RECENT_SEARCHES).slice(0, 5);
}

function rememberSearch(query: string) {
  const value = query.trim();
  if (!value) return;
  writeList(RECENT_SEARCHES, [value, ...readRecentSearches()].slice(0, 5));
}

function renderRecentSearches() {
  const dialog = getSearchDialog();
  if (!dialog) return;
  const wrap = dialog.querySelector<HTMLElement>('[data-search-recents]');
  const list = dialog.querySelector<HTMLElement>('[data-search-recent-list]');
  if (!wrap || !list) return;
  const recents = readRecentSearches();
  wrap.hidden = recents.length === 0;
  list.replaceChildren();
  recents.forEach((term) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.recentSearch = term;
    button.textContent = term;
    list.appendChild(button);
  });
}

function renderSearchResults(items: SearchItem[]) {
  const dialog = getSearchDialog();
  if (!dialog) return;
  const list = dialog.querySelector<HTMLUListElement>('[data-search-results]');
  const empty = dialog.querySelector<HTMLElement>('[data-search-empty]');
  if (!list) return;
  list.replaceChildren();
  searchHighlight = -1;
  let group = '';

  items.forEach((item, index) => {
    if (item.type !== group) {
      group = item.type;
      const heading = document.createElement('li');
      heading.className = 'search-group';
      heading.setAttribute('role', 'presentation');
      heading.textContent = SEARCH_GROUP_LABELS[item.type] ?? `${item.type}s`;
      list.appendChild(heading);
    }
    const li = document.createElement('li');
    const link = document.createElement('a');
    link.href = item.url;
    link.dataset.searchIndex = String(index);
    if (item.image) {
      const img = document.createElement('img');
      img.src = item.image;
      img.alt = '';
      img.loading = 'lazy';
      link.appendChild(img);
    }
    const text = document.createElement('span');
    const title = document.createElement('span');
    title.className = 'sr-title';
    title.textContent = item.title;
    const sub = document.createElement('span');
    sub.className = 'sr-sub';
    sub.textContent = item.subtitle ? ` — ${item.subtitle}` : '';
    text.append(title, sub);
    const type = document.createElement('span');
    type.className = 'sr-type';
    type.textContent = SEARCH_GROUP_LABELS[item.type] ?? item.type;
    link.append(text, type);
    li.appendChild(link);
    list.appendChild(li);
  });

  if (empty) empty.hidden = items.length > 0;
}

function filterSearch(query: string) {
  const all = searchItems;
  if (!all) return;
  const q = query.trim().toLowerCase();
  const dialog = getSearchDialog();
  const recents = dialog?.querySelector<HTMLElement>('[data-search-recents]');
  if (recents) recents.hidden = q.length > 0 || readRecentSearches().length === 0;
  if (!q) {
    const featured = ['Work', 'Artist', 'Project', 'Story', 'Exhibition', 'Page'];
    const mixed = featured.flatMap((type) =>
      all.filter((item) => item.type === type).slice(0, type === 'Work' ? 2 : 1),
    );
    renderSearchResults(mixed.slice(0, 12));
    return;
  }
  const matches = all
    .filter((item) =>
      `${item.title} ${item.subtitle ?? ''} ${item.type}`.toLowerCase().includes(q),
    )
    .slice(0, 12);
  renderSearchResults(matches);
}

async function openSearch() {
  const dialog = getSearchDialog();
  if (!dialog) return;
  const list = dialog.querySelector<HTMLElement>('[data-search-results]');
  const skeleton = dialog.querySelector<HTMLElement>('[data-search-skeleton]');
  const input = dialog.querySelector<HTMLInputElement>('[data-search-input]');
  if (!dialog.open) dialog.showModal();
  renderRecentSearches();
  if (searchItems) {
    filterSearch(input?.value ?? '');
    requestAnimationFrame(() => input?.focus());
    return;
  }
  if (skeleton) skeleton.hidden = false;
  if (list) list.hidden = true;
  await loadSearchIndex();
  if (skeleton) skeleton.hidden = true;
  if (list) list.hidden = false;
  filterSearch(input?.value ?? '');
  requestAnimationFrame(() => input?.focus());
}

function initSearchDialog() {
  const dialog = getSearchDialog();
  if (!dialog || dialog.dataset.searchReady) return;
  dialog.dataset.searchReady = '1';
  const input = dialog.querySelector<HTMLInputElement>('[data-search-input]');

  input?.addEventListener('input', () => {
    window.clearTimeout(searchDebounce);
    searchDebounce = window.setTimeout(() => filterSearch(input.value), 120);
  });

  input?.addEventListener('keydown', (event) => {
    const list = dialog.querySelector<HTMLUListElement>('[data-search-results]');
    const links = list ? [...list.querySelectorAll<HTMLAnchorElement>('a[data-search-index]')] : [];
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (links.length === 0) return;
      event.preventDefault();
      searchHighlight =
        event.key === 'ArrowDown'
          ? Math.min(searchHighlight + 1, links.length - 1)
          : Math.max(searchHighlight - 1, 0);
      links.forEach((link, i) => link.classList.toggle('is-highlighted', i === searchHighlight));
      links[searchHighlight]?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter') {
      const target = links[searchHighlight] ?? links[0];
      if (target) {
        event.preventDefault();
        rememberSearch(input.value);
        target.click();
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
    }
  });

  dialog.querySelector<HTMLElement>('[data-search-recent-list]')?.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-recent-search]');
    if (!button || !input) return;
    input.value = button.dataset.recentSearch ?? '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  });
  dialog.querySelector<HTMLButtonElement>('[data-search-clear-recents]')?.addEventListener('click', () => {
    writeList(RECENT_SEARCHES, []);
    renderRecentSearches();
    if (input) filterSearch(input.value);
  });
  dialog.querySelector<HTMLElement>('[data-search-results]')?.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[data-search-index]');
    if (link && input) rememberSearch(input.value);
  });

  dialog.querySelectorAll<HTMLButtonElement>('[data-search-close]').forEach((button) => {
    button.addEventListener('click', () => dialog.close());
  });

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  dialog.addEventListener('close', () => {
    searchHighlight = -1;
    const list = dialog.querySelector<HTMLElement>('[data-search-results]');
    const skeleton = dialog.querySelector<HTMLElement>('[data-search-skeleton]');
    if (list) list.hidden = false;
    if (skeleton) skeleton.hidden = true;
  });
}

function bindGlobalKeydown() {
  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      const dialog = getSearchDialog();
      if (!dialog) return;
      if (dialog.open) dialog.close();
      else openSearch();
      return;
    }
    if (event.key === 'Escape') {
      const dialog = getSearchDialog();
      if (dialog?.open) {
        dialog.close();
        return;
      }
      if (document.querySelector<HTMLElement>('[data-site-header]')?.dataset.menuOpen === 'true') {
        closeMegaPanels(true);
      }
    }
  });
}

function initLightbox() {
  const dialog = document.querySelector<HTMLDialogElement>('#lightbox');
  if (!dialog || dialog.dataset.lightboxReady) return;
  dialog.dataset.lightboxReady = '1';

  const image = dialog.querySelector<HTMLImageElement>('[data-lightbox-img]');
  const stage = dialog.querySelector<HTMLElement>('[data-lightbox-stage]');
  const caption = dialog.querySelector<HTMLElement>('[data-lightbox-caption]');
  const closeButton = dialog.querySelector<HTMLButtonElement>('[data-lightbox-close]');
  if (!image || !stage) return;

  let scale = 1;
  let x = 0;
  let y = 0;
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let originX = 0;
  let originY = 0;

  const paint = () => {
    image.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  };
  const reset = () => {
    scale = 1;
    x = 0;
    y = 0;
    paint();
  };
  const setScale = (next: number) => {
    scale = Math.min(6, Math.max(1, next));
    if (scale === 1) {
      x = 0;
      y = 0;
    }
    paint();
  };

  const open = (trigger: HTMLElement) => {
    const full = trigger.dataset.full ?? '';
    image.src = full;
    image.alt = trigger.dataset.alt ?? '';
    if (caption) caption.textContent = trigger.dataset.caption ?? '';
    dialog.showModal();
    reset();
    closeButton?.focus();
  };

  document.querySelectorAll<HTMLElement>('[data-lightbox-open]').forEach((trigger) => {
    if (trigger.dataset.lightboxBound) return;
    trigger.dataset.lightboxBound = '1';
    trigger.addEventListener('click', () => open(trigger));
  });

  closeButton?.addEventListener('click', () => dialog.close());
  dialog.querySelector<HTMLButtonElement>('[data-zoom-in]')?.addEventListener('click', () =>
    setScale(scale * 1.4),
  );
  dialog.querySelector<HTMLButtonElement>('[data-zoom-out]')?.addEventListener('click', () =>
    setScale(scale / 1.4),
  );
  dialog.querySelector<HTMLButtonElement>('[data-zoom-reset]')?.addEventListener('click', reset);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', reset);

  stage.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      setScale(scale * (event.deltaY < 0 ? 1.12 : 0.9));
    },
    { passive: false },
  );

  stage.addEventListener('pointerdown', (event) => {
    if (scale <= 1) return;
    dragging = true;
    startX = event.clientX;
    startY = event.clientY;
    originX = x;
    originY = y;
    image.classList.add('is-dragging');
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    x = originX + (event.clientX - startX);
    y = originY + (event.clientY - startY);
    paint();
  });
  const endDrag = () => {
    dragging = false;
    image.classList.remove('is-dragging');
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  stage.addEventListener('dblclick', () => {
    if (scale > 1) reset();
    else setScale(2.4);
  });

  dialog.addEventListener('keydown', (event) => {
    if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      setScale(scale * 1.25);
    } else if (event.key === '-') {
      event.preventDefault();
      setScale(scale / 1.25);
    } else if (event.key === '0') {
      event.preventDefault();
      reset();
    }
  });
}

function initHeroWall() {
  const wall = document.querySelector<HTMLElement>('[data-hero-wall]');
  if (!wall) return;
  if (reducedMotion() || window.matchMedia('(pointer: coarse)').matches) return;
  const pieces = [...wall.querySelectorAll<HTMLElement>('.wall-piece')];
  if (pieces.length === 0) return;
  let ticking = false;
  let mx = 0;
  let my = 0;
  const paint = () => {
    const x = mx / window.innerWidth - 0.5;
    const y = my / window.innerHeight - 0.5;
    pieces.forEach((piece) => {
      const strength = Number(piece.dataset.drift ?? 0.6);
      const rotate = piece.dataset.rotate ?? 0;
      piece.style.transform = `translate(${x * strength * 14}px, ${y * strength * 14}px) rotate(${rotate}deg)`;
    });
    ticking = false;
  };
  wall.addEventListener(
    'pointermove',
    (event) => {
      mx = event.clientX;
      my = event.clientY;
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(paint);
      }
    },
    { passive: true },
  );
}

function initMarquee() {
  const wrap = document.querySelector<HTMLElement>('.marquee-wrap');
  const track = document.querySelector<HTMLElement>('[data-marquee]');
  if (!wrap || !track) return;
  const items = [...track.querySelectorAll<HTMLElement>('.marquee-item')];
  if (items.length === 0) return;
  const observer = new IntersectionObserver(
    (entries) => {
      let best = items[0];
      let bestRatio = 0;
      entries.forEach((entry) => {
        if (entry.isIntersecting && entry.intersectionRatio > bestRatio) {
          bestRatio = entry.intersectionRatio;
          best = entry.target as HTMLElement;
        }
      });
      items.forEach((item) => item.classList.toggle('is-current', item === best && bestRatio > 0.3));
    },
    { root: wrap, threshold: [0.1, 0.3, 0.5, 0.8] },
  );
  items.forEach((item) => observer.observe(item));
}

function initDisciplines() {
  const rows = [...document.querySelectorAll<HTMLElement>('[data-discipline]')];
  const wrap = document.querySelector<HTMLElement>('[data-discipline-preview]');
  const img = wrap?.querySelector<HTMLImageElement>('[data-discipline-preview-img]');
  const cap = wrap?.querySelector<HTMLElement>('[data-discipline-preview-caption]');
  if (!rows.length || !wrap || !img) return;
  if (reducedMotion() || window.matchMedia('(pointer: coarse)').matches) {
    wrap.style.display = 'none';
    return;
  }
  let current: HTMLElement | null = null;
  const show = (row: HTMLElement) => {
    current = row;
    const preview = row.dataset.preview ?? '';
    if (preview) img.src = preview;
    const title = row.querySelector<HTMLElement>('.discipline-title')?.textContent ?? '';
    if (cap) cap.textContent = title;
    wrap.classList.add('is-visible');
  };
  const hide = () => {
    current = null;
    wrap.classList.remove('is-visible');
  };
  rows.forEach((row) => {
    row.addEventListener('mouseenter', () => show(row));
    row.addEventListener('focusin', () => show(row));
    row.addEventListener('mouseleave', hide);
    row.addEventListener('focusout', (event) => {
      if (document.activeElement?.closest('[data-discipline]') === row) return;
      hide();
    });
  });
  document.addEventListener(
    'pointermove',
    (event) => {
      if (!current) return;
      wrap.style.left = event.clientX + 22 + 'px';
      wrap.style.top = event.clientY + 22 + 'px';
    },
    { passive: true },
  );
}

function initViewCursor() {
  const cursor = document.querySelector<HTMLElement>('.view-cursor');
  if (!cursor) return;
  if (reducedMotion() || window.matchMedia('(pointer: coarse)').matches) {
    cursor.style.display = 'none';
    return;
  }
  const targets = [...document.querySelectorAll<HTMLElement>('[data-view-cursor]')];
  if (targets.length === 0) {
    cursor.style.display = 'none';
    return;
  }
  let active: HTMLElement | null = null;
  document.addEventListener(
    'pointermove',
    (event) => {
      if (!active) return;
      cursor.classList.add('is-visible');
      cursor.style.left = event.clientX + 'px';
      cursor.style.top = event.clientY + 'px';
    },
    { passive: true },
  );
  targets.forEach((target) => {
    target.addEventListener('pointerenter', () => {
      active = target;
      cursor.classList.add('is-visible');
    });
    target.addEventListener('pointerleave', () => {
      if (active === target) {
        active = null;
        cursor.classList.remove('is-visible');
      }
    });
    target.addEventListener('mousedown', () => cursor.classList.add('is-zoomed'));
    target.addEventListener('mouseup', () => cursor.classList.remove('is-zoomed'));
  });
}

function applySavedPage() {
  const page = document.querySelector<HTMLElement>('[data-saved-page]');
  if (!page) return;

  const works = readList(SAVED_WORKS);
  const artists = readList(SAVED_ARTISTS);

  let workCount = 0;
  document.querySelectorAll<HTMLElement>('[data-saved-work-item]').forEach((item) => {
    const show = works.includes(item.dataset.slug ?? '');
    item.hidden = !show;
    if (show) workCount += 1;
  });

  let artistCount = 0;
  document.querySelectorAll<HTMLElement>('[data-saved-artist-item]').forEach((item) => {
    const show = artists.includes(item.dataset.slug ?? '');
    item.hidden = !show;
    if (show) artistCount += 1;
  });

  const worksEmpty = document.querySelector<HTMLElement>('[data-saved-works-empty]');
  const artistsEmpty = document.querySelector<HTMLElement>('[data-saved-artists-empty]');
  if (worksEmpty) worksEmpty.hidden = workCount > 0;
  if (artistsEmpty) artistsEmpty.hidden = artistCount > 0;

  const worksCount = document.querySelector<HTMLElement>('[data-saved-works-count]');
  const artistsCount = document.querySelector<HTMLElement>('[data-saved-artists-count]');
  if (worksCount) worksCount.textContent = String(workCount);
  if (artistsCount) artistsCount.textContent = String(artistCount);
}

async function copyShareLink(status: HTMLElement | null) {
  const url = window.location.href;
  try {
    await navigator.clipboard.writeText(url);
    if (status) status.textContent = 'Link copied';
  } catch {
    window.prompt('Copy this link', url);
    if (status) status.textContent = 'Link ready to copy';
  }
  window.setTimeout(() => {
    if (status) status.textContent = '';
  }, 2600);
}

function bindGlobalClicks() {
  document.addEventListener('click', (event) => {
    const target = event.target as Element;

    const searchTrigger = target.closest('[data-search-open]');
    if (searchTrigger) {
      event.preventDefault();
      openSearch();
      return;
    }

    const themeTrigger = target.closest('[data-theme-toggle]');
    if (themeTrigger) {
      event.preventDefault();
      toggleTheme();
      return;
    }

    const workSave = target.closest<HTMLButtonElement>('[data-save-work]');
    if (workSave) {
      event.preventDefault();
      toggleSaved('work', workSave.dataset.saveWork ?? '');
      return;
    }

    const artistSave = target.closest<HTMLButtonElement>('[data-save-artist]');
    if (artistSave) {
      event.preventDefault();
      toggleSaved('artist', artistSave.dataset.saveArtist ?? '');
      return;
    }

    const share = target.closest<HTMLButtonElement>('[data-share]');
    if (share) {
      event.preventDefault();
      copyShareLink(document.querySelector<HTMLElement>('[data-share-status]'));
      return;
    }

    const backToTop = target.closest('[data-back-to-top]');
    if (backToTop) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
  });
}

let lastScrollY = typeof window === 'undefined' ? 0 : window.scrollY;

function resetScrollUI() {
  lastScrollY = window.scrollY;
  document.querySelectorAll<HTMLElement>('.works-toolbar.is-hidden, .site-header.is-hidden').forEach((el) => {
    el.classList.remove('is-hidden');
  });
  document.body.classList.remove('menu-open');
}

function updateScrollUI() {
  const y = window.scrollY;
  const delta = y - lastScrollY;
  const header = document.querySelector<HTMLElement>('[data-site-header]');
  const toolbar = document.querySelector<HTMLElement>('.works-toolbar');
  const scrollBar = document.querySelector<HTMLElement>('[data-scroll-bar]');
  const reading = document.querySelector<HTMLElement>('[data-reading]');
  const readingWrap = document.querySelector<HTMLElement>('[data-reading-progress]');
  const readingBar = document.querySelector<HTMLElement>('[data-reading-bar]');
  const backTop = document.querySelector<HTMLButtonElement>('[data-back-to-top]');

  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  if (scrollBar) scrollBar.style.width = `${Math.min(100, Math.max(0, (y / maxScroll) * 100))}%`;
  if (backTop) backTop.hidden = y < 600;

  let readingVisible = false;
  if (reading && readingBar && readingWrap) {
    const rect = reading.getBoundingClientRect();
    const start = rect.top + y;
    const span = Math.max(1, rect.height - window.innerHeight * 0.5);
    const progress = (y + window.innerHeight * 0.35 - start) / span;
    readingBar.style.width = `${Math.min(100, Math.max(0, progress * 100))}%`;
    readingVisible = y + window.innerHeight * 0.35 >= start && y < start + rect.height;
    readingWrap.classList.toggle('is-visible', readingVisible);
  } else {
    readingWrap?.classList.remove('is-visible');
  }
  if (scrollBar) scrollBar.style.opacity = readingVisible ? '0' : '1';

  header?.classList.toggle('is-compact', y > 64);
  const menuOpen =
    header?.dataset.menuOpen === 'true' ||
    document.querySelector<HTMLElement>('[data-mobile-nav]')?.classList.contains('is-open') === true;
  if (menuOpen) header?.classList.remove('is-hidden');

  if (Math.abs(delta) > 4) {
    if (!menuOpen && header) header.classList.toggle('is-hidden', y > 240 && delta > 0);
    if (toolbar) toolbar.classList.toggle('is-hidden', y > 140 && delta > 0);
    lastScrollY = y;
  }
}

function bindScrollUI() {
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => {
      updateScrollUI();
      ticking = false;
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  updateScrollUI();
}

function initAll() {
  clearTimers();
  initTheme();
  initHeader();
  initAnnouncement();
  initHours();
  initNewsletter();
  initFade();
  syncSaveButtons();
  updateSavedCount();
  initRoomScroller();
  initRails();
  initCarousel();
  initArtistDirectory();
  initProjectDirectory();
  initFilters();
  initTabs();
  initSearchDialog();
  initLightbox();
  initHeroWall();
  initMarquee();
  initDisciplines();
  initViewCursor();
  applySavedPage();
}

if (!(window as unknown as { __slsBound?: boolean }).__slsBound) {
  (window as unknown as { __slsBound?: boolean }).__slsBound = true;
  bindGlobalClicks();
  bindGlobalKeydown();
  bindScrollUI();
  document.addEventListener('astro:before-swap', clearTimers);
}

let hasInitialised = false;
document.addEventListener('astro:page-load', () => {
  hasInitialised = true;
  resetScrollUI();
  initAll();
  updateScrollUI();
});

window.setTimeout(() => {
  if (!hasInitialised) initAll();
}, 1200);
