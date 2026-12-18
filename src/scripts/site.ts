const $ = <T extends Element = HTMLElement>(selector: string, parent: ParentNode = document) =>
  parent.querySelector<T>(selector);
const $$ = <T extends Element = HTMLElement>(selector: string, parent: ParentNode = document) =>
  Array.from(parent.querySelectorAll<T>(selector));

const SAVED_KEY = 'arbor:saved';
const RECENTS_KEY = 'arbor:recent-searches';

function readJSON<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
}

function getSaved(): string[] {
  return readJSON<string[]>(SAVED_KEY, []);
}

function setSaved(ids: string[]) {
  writeJSON(SAVED_KEY, ids);
  window.dispatchEvent(new CustomEvent('arbor:saved'));
}

function getStoredTheme(): 'light' | 'dark' | null {
  try {
    const stored = localStorage.getItem('theme');
    return stored === 'light' || stored === 'dark' ? stored : null;
  } catch {
    return null;
  }
}

function applyTheme(theme: 'light' | 'dark') {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

function applyThemeFromStorage() {
  const stored = getStoredTheme();
  const system = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  applyTheme(stored ?? system);
}

function setupTheme(on: (...args: any[]) => void) {
  applyThemeFromStorage();
  const root = document.documentElement;
  const toggle = $<HTMLButtonElement>('[data-theme-toggle]');
  if (toggle) {
    toggle.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
    on(toggle, 'click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try {
        localStorage.setItem('theme', next);
      } catch {
        /* storage unavailable */
      }
      toggle.setAttribute('aria-pressed', String(next === 'dark'));
    });
  }
}

function setupNavigation(on: (...args: any[]) => void) {
  const header = $<HTMLElement>('[data-site-header]');
  const progress = $<HTMLElement>('.scroll-progress span');
  const backToTop = $$<HTMLElement>('[data-back-to-top]');
  let lastY = window.scrollY;

  on(window, 'scroll', () => {
    const y = window.scrollY;
    if (header) header.dataset.hidden = String(y > 160 && y > lastY + 4);
    if (progress) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = `${max > 0 ? (y / max) * 100 : 0}%`;
    }
    backToTop.forEach((button) => {
      button.hidden = y < 700;
    });
    lastY = y;
  }, { passive: true });

  backToTop.forEach((button) => {
    on(button, 'click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  });

  const mobileToggle = $<HTMLButtonElement>('[data-mobile-toggle]');
  const mobileNav = $<HTMLElement>('[data-mobile-nav]');
  const mobileClose = $<HTMLButtonElement>('[data-mobile-close]');
  const setMobile = (open: boolean) => {
    if (!mobileNav || !mobileToggle) return;
    mobileNav.dataset.open = String(open);
    mobileToggle.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  };
  if (mobileToggle) on(mobileToggle, 'click', () => setMobile(mobileNav?.dataset.open !== 'true'));
  if (mobileClose) on(mobileClose, 'click', () => setMobile(false));
  if (mobileNav) {
    on(mobileNav, 'click', (event: Event) => {
      if ((event.target as HTMLElement).closest('a')) setMobile(false);
    });
  }

  const megaToggle = $<HTMLElement>('[data-mega-toggle]');
  const megaPanel = $<HTMLElement>('[data-mega-panel]');
  const megaItem = $<HTMLElement>('.nav-item.has-mega');
  let megaTimer = 0;
  const setMega = (open: boolean) => {
    if (!megaToggle || !megaPanel) return;
    megaToggle.setAttribute('aria-expanded', String(open));
    megaPanel.hidden = !open;
  };
  const openMega = () => {
    window.clearTimeout(megaTimer);
    setMega(true);
  };
  const closeMega = () => {
    window.clearTimeout(megaTimer);
    megaTimer = window.setTimeout(() => setMega(false), 240);
  };
  if (megaToggle) {
    on(megaToggle, 'mouseenter', openMega);
    on(megaToggle, 'focus', openMega);
    on(megaItem ?? megaToggle, 'mouseleave', closeMega);
  }
  if (megaPanel) {
    on(megaPanel, 'mouseenter', openMega);
    on(megaPanel, 'mouseleave', closeMega);
  }
  on(document, 'click', (event: Event) => {
    const target = event.target as HTMLElement;
    if (target.closest('[data-mega-panel] a')) return;
    if (!megaToggle?.contains(event.target as Node) && !megaPanel?.contains(event.target as Node)) {
      window.clearTimeout(megaTimer);
      setMega(false);
    }
  });
  on(document, 'keydown', (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      setMega(false);
      setMobile(false);
    }
  });

  $$<HTMLElement>('[data-az-link]').forEach((link) => {
    on(link, 'click', () => {
      $$('[data-az-link]').forEach((item) => item.removeAttribute('aria-current'));
      link.setAttribute('aria-current', 'true');
    });
  });
}

function setupImages() {
  $$<HTMLImageElement>('[data-fade]').forEach((image) => {
    const loaded = () => {
      image.dataset.loaded = 'true';
    };
    if (image.complete) loaded();
    else image.addEventListener('load', loaded, { once: true });
  });
}

function updateSaveButtons() {
  const ids = getSaved();
  $$<HTMLElement>('[data-save-work]').forEach((button) => {
    const active = ids.includes(button.dataset.saveWork ?? '');
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', `${active ? 'Remove' : 'Save'} ${button.dataset.title ?? 'work'}`);
  });
  $$<HTMLElement>('[data-saved-count]').forEach((count) => {
    count.textContent = String(ids.length);
    count.dataset.empty = String(ids.length === 0);
  });
}

function setupSaved(on: (...args: any[]) => void) {
  on(document, 'arbor:saved', () => {
    updateSaveButtons();
    renderSavedPage();
  });

  $$<HTMLElement>('[data-save-work]').forEach((button) => {
    on(button, 'click', (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
      const id = button.dataset.saveWork;
      if (!id) return;
      const ids = getSaved();
      setSaved(ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);
    });
  });

  updateSaveButtons();
  renderSavedPage();
}

function renderSavedPage() {
  const page = $<HTMLElement>('[data-saved-page]');
  if (!page) return;
  const ids = getSaved();
  const cards = $$<HTMLElement>('[data-work-card]', page);
  cards.forEach((card) => {
    card.hidden = !ids.includes(card.dataset.slug ?? '');
  });
  const count = $<HTMLElement>('[data-saved-count-label]', page);
  if (count) count.textContent = `${ids.length} ${ids.length === 1 ? 'work' : 'works'} saved`;
  const empty = $<HTMLElement>('[data-saved-empty]', page);
  if (empty) empty.hidden = ids.length > 0;
}

function setupHero(on: (...args: any[]) => void) {
  const hero = $<HTMLElement>('[data-hero-root]');
  if (!hero) return;
  const stage = $<HTMLElement>('[data-hero-stage]', hero);
  const track = $<HTMLElement>('[data-hero-track]', hero);
  if (!stage || !track) return;

  const toggle = $<HTMLButtonElement>('[data-hero-toggle]', hero);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let manualPaused = false;

  const videos = () => $$<HTMLVideoElement>('[data-hero-video]', track);

  const measure = () => {
    const setWidth = track.scrollWidth / 2;
    const speed = parseFloat(getComputedStyle(hero).getPropertyValue('--hero-speed')) || 100;
    if (setWidth > 0) track.style.setProperty('--hero-duration', `${Math.max(setWidth / speed, 1)}s`);
  };

  const updateState = () => {
    const paused = manualPaused || reduced;
    hero.dataset.paused = String(paused);
    hero.dataset.reducedMotion = String(reduced);
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(paused));
      toggle.setAttribute('aria-label', paused ? 'Play marquee' : 'Pause marquee');
      toggle.disabled = reduced;
    }
  };

  const playVideos = () => {
    videos().forEach((video) => {
      video.preload = 'auto';
      if (video.readyState === 0) video.load();
      void video.play().catch(() => {
        on(video, 'canplay', () => void video.play(), { once: true });
      });
    });
  };

  if (toggle) {
    on(toggle, 'click', () => {
      if (reduced) return;
      manualPaused = !manualPaused;
      updateState();
    });
  }

  const loadDeferred = () => {
    $$<HTMLImageElement>('[data-src]', track).forEach((image) => {
      const source = $<HTMLSourceElement>('source', image.closest('picture') ?? image.parentElement ?? image);
      if (source?.dataset.srcset) source.srcset = source.dataset.srcset;
      if (image.dataset.src) image.src = image.dataset.src;
    });
    playVideos();
    measure();
  };

  if (document.readyState === 'complete') loadDeferred();
  else on(window, 'load', loadDeferred, { once: true });

  const resizeObserver = 'ResizeObserver' in window ? new ResizeObserver(measure) : null;
  resizeObserver?.observe(stage);
  on(window, 'resize', measure);
  on(window, 'astro:before-swap', () => resizeObserver?.disconnect());

  measure();
  updateState();
}

function setupProjects(on: (...args: any[]) => void) {
  const root = $<HTMLElement>('[data-projects-page]');
  if (!root) return;
  const grid = $<HTMLElement>('[data-project-grid]', root);
  if (!grid) return;
  const cards = $$<HTMLElement>('[data-project-card]', grid);
  const filters = $$<HTMLButtonElement>('[data-project-filter]', root);
  const empty = $<HTMLElement>('[data-projects-empty]', root);

  const apply = (client: string) => {
    let shown = 0;
    cards.forEach((card) => {
      const match = client === 'all' || card.dataset.client === client;
      card.hidden = !match;
      if (match) shown += 1;
    });
    filters.forEach((button) => {
      const isActive = button.dataset.projectFilter === client;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });
    if (empty) empty.hidden = shown > 0;
  };

  filters.forEach((button) => {
    on(button, 'click', () => apply(button.dataset.projectFilter ?? 'all'));
  });
}

function setupFilters(on: (...args: any[]) => void) {
  const root = $<HTMLElement>('[data-works-page]');
  if (!root) return;
  const grid = $<HTMLElement>('[data-works-grid]');
  if (!grid) return;
  const cards = $$<HTMLElement>('[data-work-card]', grid);
  const selects = $$<HTMLSelectElement>('[data-filter]', root);
  const count = $<HTMLElement>('[data-results-count]', root);
  const active = $<HTMLElement>('[data-active-filters]', root);
  const empty = $<HTMLElement>('[data-empty-state]');
  const loadMore = $<HTMLButtonElement>('[data-load-more]');
  const filterPanel = $<HTMLElement>('[data-filter-panel]');
  const filterToggle = $<HTMLButtonElement>('[data-filter-toggle]');
  const filterToggleLabel = $<HTMLElement>('[data-filter-toggle-label]');
  const pageSize = Number(root.dataset.pageSize ?? 12);
  let visible = pageSize;

  if (filterToggle && filterPanel) {
    if (window.matchMedia('(max-width: 760px)').matches) {
      filterPanel.hidden = true;
      filterToggle.setAttribute('aria-expanded', 'false');
      if (filterToggleLabel) filterToggleLabel.textContent = 'Show';
    }

    on(filterToggle, 'click', () => {
      const open = filterPanel.hidden;
      filterPanel.hidden = !open;
      filterToggle.setAttribute('aria-expanded', String(open));
      if (filterToggleLabel) filterToggleLabel.textContent = open ? 'Hide' : 'Show';
    });
  }

  const params = new URLSearchParams(window.location.search);
  selects.forEach((select) => {
    const key = select.dataset.filter ?? '';
    const value = params.get(key);
    if (value && Array.from(select.options).some((option) => option.value === value)) select.value = value;
  });

  const valueOf = (key: string) =>
    selects.find((select) => select.dataset.filter === key)?.value ?? '';

  const matches = (card: HTMLElement) => {
    const artist = valueOf('artist');
    const category = valueOf('category');
    const yearFrom = valueOf('yearFrom');
    const yearTo = valueOf('yearTo');
    const year = card.dataset.year ? Number(card.dataset.year) : undefined;
    if (artist && card.dataset.artist !== artist) return false;
    if (category && !(card.dataset.category ?? '').toLocaleLowerCase().split('|').map((s) => s.trim()).includes(category.toLocaleLowerCase())) return false;
    if (yearFrom && year !== undefined && year < Number(yearFrom)) return false;
    if (yearTo && year !== undefined && year > Number(yearTo)) return false;
    return true;
  };

  const sortCards = (items: HTMLElement[]) => {
    const sort = valueOf('sort');
    return [...items].sort((a, b) => {
      if (sort === 'title') return (a.dataset.title ?? '').localeCompare(b.dataset.title ?? '');
      if (sort === 'artist') return (a.dataset.artistName ?? '').localeCompare(b.dataset.artistName ?? '');
      if (sort === 'year') return Number(b.dataset.year ?? 0) - Number(a.dataset.year ?? 0);
      return Number(a.dataset.order ?? 0) - Number(b.dataset.order ?? 0);
    });
  };

  const renderChips = () => {
    if (!active) return;
    active.replaceChildren();
    for (const select of selects) {
      const key = select.dataset.filter;
      if (!key || key === 'sort' || !select.value) continue;
      const option = select.selectedOptions[0];
      const chip = document.createElement('span');
      chip.className = 'active-filter';
      chip.append(document.createTextNode(option?.textContent ?? select.value));
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label', `Remove ${option?.textContent ?? key} filter`);
      remove.addEventListener('click', () => {
        select.value = '';
        visible = pageSize;
        apply();
      });
      chip.append(remove);
      active.append(chip);
    }
  };

  const apply = () => {
    const shown = sortCards(cards.filter(matches));
    cards.forEach((card) => {
      card.hidden = true;
    });
    shown.forEach((card, cardIndex) => {
      card.hidden = cardIndex >= visible;
      grid.append(card);
    });
    if (count) count.textContent = `${shown.length} ${shown.length === 1 ? 'work' : 'works'}`;
    if (empty) empty.hidden = shown.length > 0;
    if (loadMore) loadMore.hidden = shown.length <= visible;
    renderChips();
  };

  selects.forEach((select) => {
    on(select, 'change', () => {
      visible = pageSize;
      apply();
    });
  });

  $$<HTMLButtonElement>('[data-density]', root).forEach((button) => {
    on(button, 'click', () => {
      grid.dataset.density = button.dataset.density ?? '4';
      $$('[data-density]', root).forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
    });
  });

  $$<HTMLButtonElement>('[data-clear-filters]').forEach((button) => {
    on(button, 'click', () => {
      selects.forEach((select) => {
        select.value = select.dataset.filter === 'sort' ? 'curated' : '';
      });
      visible = pageSize;
      apply();
    });
  });

  if (loadMore) {
    on(loadMore, 'click', () => {
      visible += pageSize;
      apply();
    });
  }

  apply();
}

function setupDescription() {
  const description = $<HTMLElement>('[data-description]');
  const button = $<HTMLButtonElement>('[data-read-more]');
  if (!description || !button) return;
  description.dataset.clamped = 'true';
  button.addEventListener('click', () => {
    const expanded = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', String(!expanded));
    button.textContent = expanded ? 'Read more' : 'Read less';
    if (expanded) description.dataset.clamped = 'true';
    else delete description.dataset.clamped;
  });
}

function setupStatement(on: (...args: any[]) => void) {
  const card = $<HTMLElement>('[data-statement-card]');
  const preview = $<HTMLElement>('[data-statement-preview]', card ?? undefined);
  const full = $<HTMLElement>('[data-statement-full]', card ?? undefined);
  const button = $<HTMLButtonElement>('[data-statement-toggle]', card ?? undefined);
  if (!preview || !full || !button) return;
  on(button, 'click', () => {
    const expanded = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', String(!expanded));
    button.textContent = expanded ? button.dataset.collapsedLabel ?? 'Read full statement' : 'Show less';
    preview.hidden = !expanded;
    full.hidden = expanded;
  });
}

function setupCardSlides(on: (...args: any[]) => void) {
  $$<HTMLElement>('[data-card-slides]').forEach((card) => {
    const slides = $$<HTMLImageElement>('[data-card-slide]', card);
    const dots = $$<HTMLElement>('[data-slide-dot]', card);
    const prev = $<HTMLButtonElement>('[data-slide-prev]', card);
    const next = $<HTMLButtonElement>('[data-slide-next]', card);
    if (slides.length < 2 || !prev || !next) return;
    let index = 0;
    const show = (target: number) => {
      index = (target + slides.length) % slides.length;
      slides.forEach((slide, i) => slide.classList.toggle('is-active', i === index));
      dots.forEach((dot, i) => dot.classList.toggle('is-active', i === index));
    };
    on(prev, 'click', (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
      show(index - 1);
    });
    on(next, 'click', (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
      show(index + 1);
    });
  });
}

function setupCardVideos() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  $$<HTMLVideoElement>('[data-card-video]').forEach((video) => {
    video.muted = true;
    if (reduced) {
      video.removeAttribute('autoplay');
      video.pause();
      return;
    }
    void video.play().catch(() => {});
  });
}

function setupArtworkGallery(on: (...args: any[]) => void) {
  const image = $<HTMLImageElement>('[data-artwork-image]');
  const zoom = $<HTMLButtonElement>('[data-lightbox-open]');
  const count = $<HTMLElement>('[data-series-count]');
  const thumbs = $$<HTMLAnchorElement>('[data-series-thumb]');
  if (!image || !zoom || thumbs.length === 0) return;
  thumbs.forEach((thumb, index) => on(thumb, 'click', (event) => {
    const src = thumb.dataset.seriesImage;
    if (!src) return;
    event.preventDefault();
    const alt = thumb.dataset.seriesAlt ?? '';
    image.src = src;
    image.alt = alt;
    zoom.dataset.lightboxImage = src;
    zoom.dataset.lightboxAlt = alt;
    thumbs.forEach((item, i) => {
      item.classList.toggle('series-thumb--current', i === index);
      if (i === index) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
    if (count) count.textContent = `${index + 1} of ${thumbs.length}`;
  }));
}

function setupCopy() {
  $$<HTMLButtonElement>('[data-copy-link]').forEach((button) => {
    button.addEventListener('click', async () => {
      const status = $<HTMLElement>('[data-copy-status]');
      try {
        await navigator.clipboard.writeText(button.dataset.copyLabel ?? window.location.href);
        if (status) {
          status.textContent = 'Link copied.';
          status.hidden = false;
        }
      } catch {
        if (status) {
          status.textContent = 'Copy unavailable in this browser.';
          status.hidden = false;
        }
      }
    });
  });
}

function setupSearch(on: (...args: any[]) => void) {
  const dialog = $<HTMLDialogElement>('#search-dialog');
  if (!dialog) return;
  const input = $<HTMLInputElement>('[data-search-input]', dialog);
  const results = $<HTMLElement>('[data-search-results]', dialog);
  const empty = $<HTMLElement>('[data-search-empty]', dialog);
  const recentsPanel = $<HTMLElement>('[data-search-recents]', dialog);
  const recentsList = $<HTMLElement>('[data-search-recent-list]', dialog);
  const closeButton = $<HTMLButtonElement>('[data-search-close]', dialog);
  const clearRecents = $<HTMLButtonElement>('[data-search-clear-recents]', dialog);
  let items: Array<{ title: string; subtitle?: string; url: string; type: string; image?: string }> | null = null;
  let selected = -1;

  const open = () => {
    if (!dialog.open) dialog.showModal();
    input?.focus();
  };

  const getItems = async () => {
    if (items) return items;
    try {
      const response = await fetch('/search-index.json');
      const data = await response.json();
      items = Array.isArray(data.items) ? data.items : [];
    } catch {
      items = [];
    }
    return items!;
  };

  const saveRecent = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    const recent = readJSON<string[]>(RECENTS_KEY, []).filter((item) => item.toLowerCase() !== clean.toLowerCase());
    writeJSON(RECENTS_KEY, [clean, ...recent].slice(0, 5));
  };

  const renderRecents = () => {
    if (!recentsPanel || !recentsList) return;
    const recent = readJSON<string[]>(RECENTS_KEY, []);
    recentsPanel.hidden = recent.length === 0;
    recentsList.replaceChildren();
    recent.forEach((term) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = term;
      button.addEventListener('click', () => {
        if (input) {
          input.value = term;
          input.dispatchEvent(new Event('input'));
          input.focus();
        }
      });
      recentsList.append(button);
    });
  };

  const renderResults = (query: string) => {
    if (!results || !empty) return;
    results.replaceChildren();
    selected = -1;
    const term = query.trim().toLowerCase();
    if (!term) {
      empty.hidden = true;
      renderRecents();
      return;
    }
    if (recentsPanel) recentsPanel.hidden = true;
    getItems().then((all) => {
      const found = all
        .filter((item) => `${item.title} ${item.subtitle ?? ''} ${item.type}`.toLowerCase().includes(term))
        .slice(0, 40);
      empty.hidden = found.length > 0;
      const groups = ['Works', 'Projects', 'Artists', 'Pages'];
      groups.forEach((group) => {
        const groupItems = found.filter((item) => item.type === group).slice(0, 8);
        if (!groupItems.length) return;
        const heading = document.createElement('li');
        heading.className = 'search-group-title';
        heading.textContent = group;
        results.append(heading);
        groupItems.forEach((item) => {
          const row = document.createElement('li');
          const link = document.createElement('a');
          link.className = 'search-result';
          link.href = item.url;
          link.dataset.searchResult = '';
          if (item.image) {
            const image = document.createElement('img');
            image.src = item.image;
            image.alt = '';
            link.append(image);
          }
          const copy = document.createElement('span');
          copy.className = 'search-result-copy';
          const title = document.createElement('strong');
          title.textContent = item.title;
          const subtitle = document.createElement('small');
          subtitle.textContent = [item.subtitle, item.type].filter(Boolean).join(' · ');
          copy.append(title, subtitle);
          link.append(copy);
          link.addEventListener('click', () => saveRecent(term));
          row.append(link);
          results.append(row);
        });
      });
    });
  };

  $$<HTMLElement>('[data-search-open]').forEach((button) => {
    on(button, 'click', open);
  });
  if (closeButton) on(closeButton, 'click', () => dialog.close());
  on(dialog, 'click', (event: Event) => {
    if (event.target === dialog) dialog.close();
  });
  on(input ?? dialog, 'input', () => renderResults(input?.value ?? ''));
  if (clearRecents) {
    on(clearRecents, 'click', () => {
      writeJSON(RECENTS_KEY, []);
      renderRecents();
    });
  }
  on(input ?? dialog, 'keydown', (event: KeyboardEvent) => {
    const rows = $$<HTMLAnchorElement>('[data-search-result]', dialog);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!rows.length) return;
      selected = event.key === 'ArrowDown'
        ? (selected + 1) % rows.length
        : (selected - 1 + rows.length) % rows.length;
      rows.forEach((row, rowIndex) => row.setAttribute('aria-selected', String(rowIndex === selected)));
      rows[selected]?.scrollIntoView({ block: 'nearest' });
    }
    if (event.key === 'Enter' && selected >= 0 && rows[selected]) {
      event.preventDefault();
      const label = rows[selected].querySelector('strong')?.textContent ?? input?.value ?? '';
      saveRecent(label);
      window.location.assign(rows[selected].href);
    }
  });
  on(document, 'keydown', (event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      open();
    }
  });
  renderRecents();
}

function setupLightbox(on: (...args: any[]) => void) {
  const lightbox = $<HTMLDialogElement>('[data-lightbox]');
  if (!lightbox) return;
  const image = $<HTMLImageElement>('[data-lightbox-img]', lightbox);
  const caption = $<HTMLElement>('.lightbox-caption', lightbox);
  const close = $<HTMLButtonElement>('[data-lightbox-close]', lightbox);
  const zoomIn = $<HTMLButtonElement>('[data-zoom-in]', lightbox);
  const zoomOut = $<HTMLButtonElement>('[data-zoom-out]', lightbox);
  const reset = $<HTMLButtonElement>('[data-zoom-reset]', lightbox);
  let scale = 1;

  const applyScale = () => {
    if (image) image.style.transform = `scale(${scale})`;
  };

  $$<HTMLElement>('[data-lightbox-open]').forEach((button) => {
    on(button, 'click', () => {
      const src = button.dataset.lightboxImage ?? image?.getAttribute('src') ?? '';
      if (image && src) image.src = src;
      if (image && button.dataset.lightboxAlt) image.alt = button.dataset.lightboxAlt;
      const label = button.dataset.lightboxCaption ?? lightbox.dataset.lightboxCaptionText ?? '';
      if (caption && label) caption.textContent = label;
      scale = 1;
      applyScale();
      if (!lightbox.open) lightbox.showModal();
    });
  });
  if (close) on(close, 'click', () => lightbox.close());
  on(lightbox, 'click', (event: Event) => {
    if (event.target === lightbox) lightbox.close();
  });
  if (zoomIn) on(zoomIn, 'click', () => { scale = Math.min(3, scale + 0.25); applyScale(); });
  if (zoomOut) on(zoomOut, 'click', () => { scale = Math.max(1, scale - 0.25); applyScale(); });
  if (reset) on(reset, 'click', () => { scale = 1; applyScale(); });
  if (image) {
    on(image, 'wheel', (event: WheelEvent) => {
      event.preventDefault();
      scale = Math.min(3, Math.max(1, scale + (event.deltaY < 0 ? 0.12 : -0.12)));
      applyScale();
    }, { passive: false });
  }
}

function setupForms(on: (...args: any[]) => void) {
  $$<HTMLFormElement>('[data-contact-form]').forEach((form) => {
    on(form, 'submit', (event: Event) => {
      event.preventDefault();
      const success = $<HTMLElement>('[data-contact-success]', form);
      const error = $<HTMLElement>('[data-contact-error]', form);
      if (!form.checkValidity()) {
        if (success) success.hidden = true;
        if (error) error.hidden = false;
        return;
      }
      if (error) error.hidden = true;
      if (success) success.hidden = false;
      form.reset();
    });
  });

  $$<HTMLFormElement>('[data-newsletter-form]').forEach((form) => {
    on(form, 'submit', (event: Event) => {
      event.preventDefault();
      const success = $<HTMLElement>('[data-newsletter-success]', form);
      if (!form.checkValidity()) return;
      if (success) success.hidden = false;
      form.reset();
    });
  });
}

function setupIntro(on: (...args: any[]) => void) {
  const root = $<HTMLElement>('[data-intro-root]');
  if (!root) return;
  const pages = $$<HTMLElement>('[data-intro-page]', root);
  if (pages.length === 0) return;
  const live = $<HTMLElement>('[data-intro-live]', root);
  const interval = Number(root.dataset.interval ?? 5000);
  const duration = 420;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let index = 0;
  let timer = 0;
  let finishTimer = 0;
  let animating = false;

  root.dataset.reducedMotion = String(reduced);

  const setActive = (next: number) => {
    index = (next + pages.length) % pages.length;
    pages.forEach((page, position) => {
      const active = position === index;
      page.classList.toggle('is-active', active);
      page.classList.remove('is-leaving', 'is-entering');
      page.setAttribute('aria-hidden', String(!active));
      (page as any).inert = !active;
    });
    if (live) live.textContent = `Image ${index + 1} of ${pages.length}`;
  };

  const schedule = () => {
    window.clearTimeout(timer);
    if (reduced || pages.length < 2) return;
    timer = window.setTimeout(advance, interval);
  };

  const advance = () => {
    if (animating || pages.length < 2) return;
    animating = true;
    const current = pages[index];
    const nextIndex = (index + 1) % pages.length;
    const next = pages[nextIndex];

    current.classList.remove('is-active');
    current.classList.add('is-leaving');
    current.setAttribute('aria-hidden', 'true');
    (current as any).inert = true;

    next.classList.add('is-entering');
    next.setAttribute('aria-hidden', 'false');
    (next as any).inert = false;

    if (live) live.textContent = `Image ${nextIndex + 1} of ${pages.length}`;

    window.clearTimeout(finishTimer);
    finishTimer = window.setTimeout(() => {
      setActive(nextIndex);
      animating = false;
      schedule();
    }, duration + 40);
  };

  on(window, 'astro:before-swap', () => {
    window.clearTimeout(timer);
    window.clearTimeout(finishTimer);
  });

  setActive(0);
  schedule();
}

let activeCleanups: Array<() => void> = [];

function runCleanups() {
  activeCleanups.forEach((cleanup) => cleanup());
  activeCleanups = [];
}

function init() {
  const win = window as any;
  if (win.__arborReady) return;
  win.__arborReady = true;
  runCleanups();

  const on = (
    target: EventTarget,
    type: string,
    handler: (event: any) => void,
    options?: AddEventListenerOptions | boolean,
  ) => {
    const listener = handler as EventListener;
    target.addEventListener(type, listener, options);
    activeCleanups.push(() => target.removeEventListener(type, listener, options));
  };

  setupTheme(on);
  setupNavigation(on);
  setupImages();
  setupSaved(on);
  setupHero(on);
  setupIntro(on);
  setupProjects(on);
  setupFilters(on);
  setupDescription();
  setupStatement(on);
  setupCardSlides(on);
  setupCardVideos();
  setupArtworkGallery(on);
  setupCopy();
  setupSearch(on);
  setupLightbox(on);
  setupForms(on);
}

document.addEventListener('astro:after-swap', applyThemeFromStorage);
init();
document.addEventListener('astro:page-load', init);
document.addEventListener('astro:before-swap', () => {
  (window as any).__arborReady = false;
  runCleanups();
});
