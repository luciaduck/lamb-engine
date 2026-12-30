// The home (lamboston.jet): the splash, shown once a visit, and the shelf of
// books. The preview of a book is preview.js, reached with "lamb:preview".
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const byId = id => document.getElementById(id);

  // ─── Splash ───────────────────────────────
  // The inline script after the splash shows it before the first paint, on
  // the first visit of the session to / without a #hash; here it works.
  const splash = byId('splash');
  const enter = byId('splash-enter');
  const brand = byId('brand');
  const main = byId('main-content');
  const rest = [document.querySelector('.skip-link'), document.querySelector('.site-header'),
    main, document.querySelector('.minimal-footer')].filter(Boolean);
  const seenKey = 'lamboston-splash-seen';

  function remember() {
    try { sessionStorage.setItem(seenKey, '1'); } catch (error) { /* storage off: show it again next time */ }
  }

  // open true covers the page with the splash; false slides it away.
  function gate(open) {
    splash.hidden = false;
    splash.classList.toggle('is-gone', !open);
    splash.inert = !open;
    document.body.classList.toggle('is-locked', open);
    rest.forEach(element => { element.inert = open; });
    if (open) {
      enter.focus({ preventScroll: true });
    } else {
      remember();
    }
  }

  if (splash && enter) {
    if (!splash.hidden) gate(true);

    enter.addEventListener('click', () => {
      scrollTo({ top: 0, behavior: 'instant' });
      gate(false);
      main.focus({ preventScroll: true });
    });
    // A link of the splash menu: the splash goes, the link does the rest.
    splash.querySelectorAll('a').forEach(link => link.addEventListener('click', () => gate(false)));
    splash.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        gate(false);
        main.focus({ preventScroll: true });
      }
    });
    // On the home, the brand brings the splash back.
    brand.addEventListener('click', event => {
      event.preventDefault();
      gate(true);
    });
  }

  // ─── Shelf ────────────────────────────────
  const track = document.querySelector('.shelf-track');
  if (!track) return;
  const covers = [...track.querySelectorAll('.cover')];
  if (covers.length === 0) return;
  const items = covers.map(cover => cover.parentElement);
  let current = -1;

  // The cover nearest the middle of the track is the current one.
  function update() {
    const box = track.getBoundingClientRect();
    const middle = box.left + box.width / 2;
    let nearest = 0;
    let best = Infinity;
    items.forEach((item, i) => {
      const r = item.getBoundingClientRect();
      const distance = Math.abs(r.left + r.width / 2 - middle);
      if (distance < best) {
        best = distance;
        nearest = i;
      }
    });
    if (nearest === current) return;
    current = nearest;
    const book = covers[current].dataset;
    byId('shelf-count').textContent = `${current + 1} di ${covers.length}`;
    byId('shelf-title').textContent = book.title;
    byId('shelf-author').textContent = book.author;
    byId('shelf-description').textContent = book.description;
    const more = byId('shelf-more');
    more.hidden = !book.url;
    if (book.url) more.href = book.url;
    // Not "disabled", which would drop the keyboard focus at the last book.
    byId('shelf-prev').setAttribute('aria-disabled', current === 0);
    byId('shelf-next').setAttribute('aria-disabled', current === covers.length - 1);
  }

  const center = i => items[i].scrollIntoView({
    behavior: still.matches ? 'auto' : 'smooth', inline: 'center', block: 'nearest',
  });
  const preview = () => document.dispatchEvent(new CustomEvent('lamb:preview', { detail: covers[current].dataset.id }));

  covers.forEach((cover, i) => {
    // The cover in the middle opens; another one comes to the middle.
    cover.addEventListener('click', () => {
      update();
      if (i === current) preview();
      else center(i);
    });
    // Keyboard: the focused cover comes to the middle.
    cover.addEventListener('focus', () => center(i));
    // Left and right arrows: the focus goes to the cover beside.
    cover.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!step) return;
      event.preventDefault();
      covers[i + step]?.focus({ preventScroll: true });
    });
  });
  byId('shelf-prev').addEventListener('click', () => center(Math.max(current - 1, 0)));
  byId('shelf-next').addEventListener('click', () => center(Math.min(current + 1, covers.length - 1)));
  byId('shelf-open').addEventListener('click', preview);

  let frame;
  const later = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(update);
  };
  track.addEventListener('scroll', later, { passive: true });
  addEventListener('resize', later);

  document.querySelector('.shelf-nav').hidden = false;
  document.querySelector('.shelf-hint').hidden = false;
  byId('shelf-open').hidden = false;
  update();
})();
