// Progressive enhancement for a real-image gallery; cards remain visible without JavaScript.
(() => {
  'use strict';
  const gallery = document.querySelector('.rrs-visual-gallery--archive');
  if (gallery) {
    const filters = gallery.querySelector('[data-visual-filters]');
    const cards = [...gallery.querySelectorAll('[data-visual-category]')];
    const status = gallery.querySelector('[data-visual-status]');
    if (filters) filters.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-visual-filter]');
      if (!button || !filters.contains(button)) return;
      const category = button.dataset.visualFilter;
      let shown = 0;
      for (const card of cards) {
        const visible = category === 'all' || (category === 'videos' ? card.dataset.visualKind === 'video' : category === card.dataset.visualCategory);
        card.hidden = !visible;
        // Filtering out a card must immediately stop its audio, too.
        if (!visible) card.querySelectorAll('video').forEach(video => {
          if (!video.paused) video.pause();
        });
        if (visible) shown++;
      }
      for (const choice of filters.querySelectorAll('button[data-visual-filter]')) {
        const active = choice === button;
        choice.classList.toggle('is-active', active);
        choice.setAttribute('aria-pressed', String(active));
      }
      if (status) status.textContent = `${shown} career ${shown === 1 ? 'moment' : 'moments'}`;
    });
  }

  // A gallery video should never keep playing after the visitor scrolls past it.
  // Pause rather than rewind, so returning to the clip preserves their position.
  const videos = [...document.querySelectorAll('.rrs-visual-gallery video')];
  if (videos.length) {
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
      // Only fetch a preview frame near the viewport. Clips with a poster
      // need no video data until the visitor presses play.
      const previews = new IntersectionObserver(entries => {
        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting) continue;
          target.preload = 'metadata';
          previews.unobserve(target);
        }
      }, { rootMargin: '400px 0px' });
      videos.filter(video => !video.poster).forEach(video => previews.observe(video));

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
  const links = [...document.querySelectorAll('a.rrs-visual-card__media')];
  if (!links.length) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'rrs-photo-dialog';
  dialog.setAttribute('aria-label', 'Photo viewer');
  const bar = document.createElement('div');
  bar.className = 'rrs-photo-dialog__bar';
  const control = (name, label) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'rrs-photo-dialog__' + name;
    button.setAttribute('aria-label', label);
    return button;
  };
  const previous = control('previous', 'Previous photo');
  const next = control('next', 'Next photo');
  const close = control('close', 'Close image');
  close.textContent = '×';
  close.autofocus = true;
  const count = document.createElement('span');
  bar.append(previous, count, next, close);
  const image = document.createElement('img');
  image.className = 'rrs-photo-dialog__image';
  image.draggable = false;
  const caption = document.createElement('p');
  caption.className = 'rrs-photo-dialog__caption';
  caption.setAttribute('aria-live', 'polite');
  const source = document.createElement('a');
  source.className = 'rrs-photo-dialog__source';
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.textContent = 'View full-size image ↗';
  dialog.append(bar, image, caption, source);
  document.body.append(dialog);

  let selection = [];
  let index = 0;
  const showPhoto = (position) => {
    index = (position + selection.length) % selection.length;
    const link = selection[index];
    const original = link.querySelector('img');
    image.src = link.href;
    image.alt = original.alt;
    caption.textContent = link.closest('figure').querySelector('h3')?.textContent || original.alt;
    source.href = link.href;
    count.textContent = `${index + 1} / ${selection.length}`;
  };
  previous.addEventListener('click', () => showPhoto(index - 1));
  next.addEventListener('click', () => showPhoto(index + 1));
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    showPhoto(index + (event.key === 'ArrowLeft' ? -1 : 1));
  });

  // Allow vertical panning and pinch zoom while swiping between photos.
  let start;
  image.addEventListener('pointerdown', event => {
    start = event.isPrimary && event.button === 0 ? event : null;
    if (start) image.setPointerCapture(event.pointerId);
  });
  image.addEventListener('pointercancel', () => { start = null; });
  image.addEventListener('pointerup', event => {
    if (!start || event.pointerId !== start.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      showPhoto(index + (dx < 0 ? 1 : -1));
    }
  });

  for (const link of links) {
    link.addEventListener('click', (event) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !dialog.showModal) return;
      selection = links.filter(photo => !photo.closest('[hidden]'));
      event.preventDefault();
      videos.forEach(video => {
        if (!video.paused) video.pause();
      });
      previous.hidden = next.hidden = selection.length < 2;
      showPhoto(selection.indexOf(link));
      dialog.showModal();
    });
  }
})();
