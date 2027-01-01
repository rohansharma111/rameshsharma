/* Both pages use normal links. Navigation, filters and the reel enhance them. */
(() => {
  'use strict';

  const header = document.querySelector('.header');
  const toggle = header.querySelector('.nav-toggle');
  const menu = document.getElementById('primary-navigation');
  const expanded = () => toggle.getAttribute('aria-expanded') === 'true';
  function setMenu(open) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', (open ? 'Close' : 'Open') + ' navigation menu');
  }
  toggle.addEventListener('click', () => setMenu(!expanded()));
  document.addEventListener('click', event => {
    if (!toggle.contains(event.target)) setMenu(false);
  });
  header.addEventListener('focusout', event => {
    if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (expanded() && event.key === 'Escape') {
      setMenu(false);
      toggle.focus();
    }
  });

  const links = [...header.querySelectorAll('ul a[href^="#"], .contact-link[href^="#"]')]
    .filter(link => !link.hasAttribute('aria-current'));
  const chapters = links.map(link => document.querySelector(link.hash));
  let pending = false;
  function updateHeader() {
    pending = false;
    header.classList.toggle('solid', scrollY > 32);
    if (!links.length) return;
    let index = 0;
    chapters.forEach((chapter, i) => {
      if (chapter.getBoundingClientRect().top <= header.offsetHeight + 80) index = i;
    });
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) index = links.length - 1;
    links.forEach((link, i) => {
      if (i === index) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', () => {
    if (!pending) requestAnimationFrame(updateHeader);
    pending = true;
  }, { passive: true });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 1000) setMenu(false);
    updateHeader();
  });
  updateHeader();
  document.getElementById('copyright-year').textContent = new Date().getFullYear();

  const hero = document.getElementById('hero-title')?.closest('.hero');
  if (!hero) return;

  // The cover stays still until a visitor chooses the next frame.
  const controls = hero.querySelector('.hero-controls');
  const photos = [...hero.querySelectorAll('.hero-shot')];
  let current = 0;
  function showShot(index) {
    current = (index + photos.length) % photos.length;
    photos.forEach((photo, i) => {
      photo.classList.toggle('current', i === current);
      photo.setAttribute('aria-hidden', String(i !== current));
    });
    controls.querySelector('.number').textContent = String(current + 1).padStart(2, '0');
    controls.style.setProperty('--fraction', (current + 1) / photos.length);
    document.getElementById('shot-description').textContent =
      'Photo ' + (current + 1) + ' of ' + photos.length + '. ' + photos[current].alt;
  }
  controls.querySelector('.previous').addEventListener('click', () => showShot(current - 1));
  controls.querySelector('.next').addEventListener('click', () => showShot(current + 1));
  controls.hidden = false;
  let touch;
  hero.addEventListener('touchstart', event => {
    touch = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  hero.addEventListener('touchend', event => {
    if (!touch) return;
    const dx = event.changedTouches[0].clientX - touch.clientX;
    const dy = event.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx) > Math.max(50, 1.75 * Math.abs(dy))) showShot(current + (dx < 0 ? 1 : -1));
    touch = null;
  }, { passive: true });

  function onError(image, fallback) {
    if (image.complete && !image.naturalWidth) fallback();
    else image.addEventListener('error', fallback, { once: true });
  }
  onError(photos[0], () => {
    photos[0].src = 'assets/rrs-career/studio-conversation.webp';
    photos[0].classList.add('local-portrait');
  });
  document.querySelectorAll('.poster img').forEach(image => {
    onError(image, () => image.hidden = true);
  });

  const filters = document.querySelectorAll('[data-film-filter]');
  const categories = document.querySelectorAll('[data-film-category]');
  document.querySelector('.filmography .filters').hidden = false;
  filters.forEach(filter => filter.addEventListener('click', () => {
    const choice = filter.dataset.filmFilter;
    filters.forEach(button => button.setAttribute('aria-pressed', String(button === filter)));
    let count = 0;
    categories.forEach(category => {
      category.hidden = choice !== 'all' && choice !== category.dataset.filmCategory;
      if (!category.hidden) count += category.querySelectorAll('h4').length;
    });
    document.getElementById('filmography-status').textContent = count + ' credits shown';
  }));

  const reel = document.querySelector('.reel');
  if (!reel.showModal) return;
  const video = reel.querySelector('video');
  const clips = [...reel.querySelectorAll('[data-src]')];
  function playClip(clip) {
    clips.forEach(button => button.setAttribute('aria-pressed', String(button === clip)));
    document.getElementById('reel-title').textContent = clip.textContent;
    video.src = clip.dataset.src;
    // The native controls remain available if a browser requires another gesture.
    video.play().catch(() => {});
  }
  document.querySelectorAll('[data-reel]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const clip = clips.find(item => item.dataset.src === link.getAttribute('href'));
      if (!clip) return;
      event.preventDefault();
      document.querySelectorAll('.rrs-visual-gallery video').forEach(item => item.pause());
      reel.showModal();
      playClip(clip);
    });
  });
  clips.forEach(clip => clip.addEventListener('click', () => playClip(clip)));
  video.addEventListener('ended', () => {
    const next = clips[clips.findIndex(clip => clip.getAttribute('aria-pressed') === 'true') + 1];
    if (next) playClip(next);
  });
  reel.querySelector('.close').addEventListener('click', () => reel.close());
  reel.addEventListener('click', event => {
    if (event.target === reel) reel.close();
  });
  reel.addEventListener('close', () => {
    video.pause();
    video.removeAttribute('src');
    video.load();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) video.pause();
  });
  window.addEventListener('pagehide', () => video.pause());
})();
