// Category links work from the portfolio, and the archive remains readable without JavaScript.
(() => {
  'use strict';

  const gallery = document.querySelector('.rrs-visual-gallery--archive');
  if (gallery) {
    const cards = [...gallery.querySelectorAll('[data-visual-category]')];
    const filters = [...gallery.querySelectorAll('[data-visual-filter]')];
    const status = gallery.querySelector('[data-visual-status]');
    const search = gallery.querySelector('input[type="search"]');
    const reset = gallery.querySelector('.reset');
    let category = 'all';

    function applyFilters() {
      const term = search.value.trim().toLowerCase();
      let count = 0;
      for (const card of cards) {
        const inCategory = category === 'all' || (category === 'videos'
          ? card.dataset.visualKind === 'video'
          : card.dataset.visualCategory === category);
        const match = inCategory && card.textContent.toLowerCase().includes(term);
        card.hidden = !match;
        if (match) count++;
        else card.querySelector('video')?.pause();
      }
      filters.forEach(filter => filter.setAttribute('aria-pressed', String(filter.dataset.visualFilter === category)));
      status.textContent = count ? count + (count === 1 ? ' result' : ' results') : 'No matches found';
      reset.hidden = !term && category === 'all';
    }

    function readCategory() {
      const hash = location.hash.slice(1);
      const filter = filters.find(button => button.dataset.visualFilter === hash);
      if (filter || hash === 'visual-archive' || !hash) {
        category = filter?.dataset.visualFilter || 'all';
        applyFilters();
        if (filter) gallery.scrollIntoView({ behavior: 'instant' });
      }
    }
    function selectCategory(value) {
      category = value;
      const hash = category === 'all' ? 'visual-archive' : category;
      history.replaceState(null, '', '#' + hash);
      applyFilters();
    }
    gallery.querySelector('.archive-tools').hidden = false;
    filters.forEach(button => button.addEventListener('click', () => selectCategory(button.dataset.visualFilter)));
    search.addEventListener('input', applyFilters);
    reset.addEventListener('click', () => {
      search.value = '';
      selectCategory('all');
      search.focus({ preventScroll: true });
    });
    window.addEventListener('hashchange', readCategory);
    readCategory();
  }

  // A gallery video should never keep playing after the visitor scrolls past it.
  // Pause rather than rewind, so returning to the clip preserves their position.
  const videos = [...document.querySelectorAll('.rrs-visual-gallery video')];
  if (videos.length) {
    // Only load video metadata as the clip approaches the viewport.
    if ('IntersectionObserver' in window) {
      const nearby = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.preload = 'metadata';
          nearby.unobserve(entry.target);
        }
      }, { rootMargin: '450px' });
      videos.forEach(video => nearby.observe(video));
    }
    const minimumVisibleRatio = 0.3;
    const pauseAll = () => videos.forEach(video => {
      if (!video.paused) video.pause();
    });

    const visibleEnough = video => {
      if (video.closest('[hidden]') || document.hidden) return false;
      const bounds = video.getBoundingClientRect();
      const visibleWidth = Math.max(0, Math.min(bounds.right, window.innerWidth) - Math.max(bounds.left, 0));
      const visibleHeight = Math.max(0, Math.min(bounds.bottom, window.innerHeight) - Math.max(bounds.top, 0));
      const area = bounds.width * bounds.height;
      return area > 0 && (visibleWidth * visibleHeight) / area >= minimumVisibleRatio;
    };

    // Starting a new clip also silences the previously playing one.
    for (const video of videos) {
      video.addEventListener('play', () => {
        videos.forEach(other => {
          if (other !== video && !other.paused) other.pause();
        });
        if (!visibleEnough(video)) video.pause();
      });
    }

    const pauseOutOfView = () => {
      videos.forEach(video => {
        if (!video.paused && !visibleEnough(video)) video.pause();
      });
    };

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if ((!entry.isIntersecting || entry.intersectionRatio < minimumVisibleRatio) && !entry.target.paused) {
            entry.target.pause();
          }
        });
      }, { threshold: [0, minimumVisibleRatio, 1] });
      videos.forEach(video => observer.observe(video));
    } else {
      // Older browsers still get pause-on-scroll behavior.
      window.addEventListener('scroll', pauseOutOfView, { passive: true });
    }
    window.addEventListener('resize', pauseOutOfView, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pauseAll();
    });
    window.addEventListener('pagehide', pauseAll);
  }

  if (!('HTMLDialogElement' in window)) return;
  const links = [...document.querySelectorAll('a.rrs-visual-card__media, a[data-photo]')];
  if (!links.length) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'photo-viewer';
  dialog.setAttribute('aria-label', 'Photo viewer');
  dialog.innerHTML = `
    <button class="circle close" type="button" aria-label="Close image" autofocus>
      <svg class="icon" aria-hidden="true"><use href="#close"/></svg>
    </button>
    <img alt="">
    <div class="photo-info">
      <button type="button" class="circle previous" aria-label="Previous photo">
        <svg class="icon left" aria-hidden="true"><use href="#arrow"/></svg>
      </button>
      <p aria-live="polite" aria-atomic="true"><span class="position"></span><span class="caption"></span></p>
      <button type="button" class="circle next" aria-label="Next photo">
        <svg class="icon" aria-hidden="true"><use href="#arrow"/></svg>
      </button>
      <a target="_blank" rel="noopener noreferrer" aria-label="View full-size image in a new tab">
        <svg class="icon" aria-hidden="true"><use href="#expand"/></svg>
      </a>
    </div>`;
  document.body.append(dialog);
  const image = dialog.querySelector('img');
  const previous = dialog.querySelector('.previous');
  const next = dialog.querySelector('.next');
  let selection = [];
  let index = 0;

  function showPhoto(newIndex) {
    index = (newIndex + selection.length) % selection.length;
    const link = selection[index];
    const title = link.dataset.title || link.closest('figure')?.querySelector('h3')?.textContent;
    image.alt = link.querySelector('img').alt;
    image.src = link.href;
    dialog.querySelector('.position').textContent = selection.length > 1 ? (index + 1) + ' / ' + selection.length : '';
    dialog.querySelector('.caption').textContent = title || image.alt;
    dialog.querySelector('a').href = link.href;
  }

  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  previous.addEventListener('click', () => showPhoto(index - 1));
  next.addEventListener('click', () => showPhoto(index + 1));
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') showPhoto(index - 1);
    if (event.key === 'ArrowRight') showPhoto(index + 1);
  });
  let touch;
  image.addEventListener('touchstart', event => {
    touch = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  image.addEventListener('touchend', event => {
    if (!touch) return;
    const dx = event.changedTouches[0].clientX - touch.clientX;
    const dy = event.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx) > Math.max(50, 1.75 * Math.abs(dy))) showPhoto(index + (dx < 0 ? 1 : -1));
    touch = null;
  }, { passive: true });

  links.forEach(link => link.addEventListener('click', event => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !dialog.showModal) return;
    event.preventDefault();
    videos.forEach(video => video.pause());
    // Keep the viewer within the current section and search results.
    const group = link.closest('section');
    selection = links.filter(item => group.contains(item) && !item.closest('[hidden], details:not([open])'));
    previous.hidden = next.hidden = selection.length < 2;
    showPhoto(selection.indexOf(link));
    dialog.showModal();
  }));
})();
