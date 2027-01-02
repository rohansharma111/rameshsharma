// Progressive enhancement for a real-image gallery; cards remain visible without JavaScript.
(() => {
  'use strict';
  const gallery = document.querySelector('.rrs-visual-gallery--archive');
  const toolbar = gallery?.querySelector('[data-visual-tools]');
  if (toolbar) {
    const search = toolbar.querySelector('[data-visual-search]');
    const reset = toolbar.querySelector('[data-visual-reset]');
    const status = toolbar.querySelector('[data-visual-status]');
    const choices = [...toolbar.querySelectorAll('[data-visual-filter]')];
    const back = gallery.querySelector('[data-visual-return]');
    let category = 'all';

    // Preserve Hindi vowel signs and allow punctuation or spaces between words.
    const normalize = text => text.normalize('NFKC').toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
    const cards = [...gallery.querySelectorAll('[data-visual-category]')].map(card => {
      const video = card.querySelector('video');
      const text = [
        card.querySelector('h3').textContent,
        card.querySelector('.rrs-visual-card__eyebrow').firstChild.textContent,
        card.querySelector('.rrs-visual-card__original p')?.textContent ||
          card.querySelector('.rrs-visual-card__excerpt')?.textContent,
        card.querySelector('img')?.alt || video?.getAttribute('aria-label')
      ];
      return { card, video, keywords: normalize(text.join(' ')) };
    });

    const update = () => {
      const terms = normalize(search.value).split(' ').filter(Boolean);
      let shown = 0;
      for (const { card, video, keywords } of cards) {
        const match = category === 'all' || category === card.dataset.visualCategory ||
          category === card.dataset.visualKind + 's';
        card.hidden = !match || !terms.every(term => keywords.includes(term));
        if (card.hidden && video && !video.paused) video.pause();
        if (!card.hidden) shown++;
      }
      for (const choice of choices) {
        const active = choice.dataset.visualFilter === category;
        choice.classList.toggle('is-active', active);
        choice.setAttribute('aria-pressed', String(active));
      }
      const unit = category === 'videos' ? 'video' : category === 'photos' ? 'photo' : 'career moment';
      status.textContent = shown
        ? `${shown} ${unit}${shown === 1 ? '' : 's'}`
        : 'No matches. Try another name, title or year.';
      reset.hidden = category === 'all' && !search.value;
      back.hidden = shown < 4;
    };
    const clear = () => {
      search.value = '';
      category = 'all';
      update();
    };
    for (const choice of choices) {
      choice.addEventListener('click', () => {
        category = choice.dataset.visualFilter;
        update();
      });
    }
    search.addEventListener('input', update);
    reset.addEventListener('click', () => {
      clear();
      search.focus({ preventScroll: true });
    });
    // A bookmark or production credit can point to a previously filtered card.
    const revealTarget = () => {
      const target = document.getElementById(location.hash.slice(1));
      if (target?.hidden && target.matches('[data-visual-category]')) {
        clear();
        target.scrollIntoView();
      }
    };
    toolbar.hidden = false;
    update();
    revealTarget();
    window.addEventListener('hashchange', revealTarget);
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
