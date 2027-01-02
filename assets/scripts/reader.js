// The reader of a chapter (book.jet), when paginate.js has cut it into pages:
// turns the pages, shows the page number and runs the three panels
// (information, search, text size).
//
// The pages are side by side in the article, which scrolls sideways: a swipe is
// the browser's own scrolling. All the pages stay readable for screen readers.
//
// It must load before paginate.js, so that the saved text size is there when
// the pages are measured.
(() => {
  const article = document.querySelector('article.post');
  const byId = id => document.getElementById(id);
  const prev = byId('reader-prev');
  if (!article || !prev) return;

  const next = byId('reader-next');
  const count = byId('reader-count');
  const status = byId('reader-status');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let pages = [];
  let index = 0;
  // How many characters come before the text to show again when the chapter is
  // cut again; null when the reader has turned the page since then. Kept, so
  // that trying several text sizes does not drift back page by page.
  let place = null;

  // ── Turning the pages ─────────────────────────────────────────────────────

  function show() {
    count.textContent = `${index + 1} / ${pages.length}`;
    const text = `Pagina ${index + 1} di ${pages.length}`;
    if (status.textContent !== text) status.textContent = text;
    // Not "disabled", which would drop the keyboard focus at the last page.
    prev.setAttribute('aria-disabled', index === 0);
    next.setAttribute('aria-disabled', index === pages.length - 1);
  }

  function goTo(number, behavior = still.matches ? 'instant' : 'smooth') {
    if (!pages[number]) return;
    if (number !== index) place = null;
    index = number;
    pages[index].scrollTop = 0;
    article.scrollTo({ left: index * article.clientWidth, behavior });
    show();
  }

  prev.addEventListener('click', () => goTo(index - 1));
  next.addEventListener('click', () => goTo(index + 1));

  document.addEventListener('keydown', event => {
    if (pages.length === 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (document.querySelector('dialog[open], :popover-open')) return;
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    goTo(index + step);
  });

  // After a swipe, or when the focus moved to a note of another page.
  let timer;
  article.addEventListener('scroll', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (pages.length === 0) return;
      const number = Math.min(pages.length - 1, Math.round(article.scrollLeft / article.clientWidth));
      if (number !== index) place = null;
      index = number;
      show();
    }, 120);
  });

  // A rotation or a resized window makes new pages. On touch screens only a new
  // width counts: the height also changes when a phone shows its keyboard or
  // its address bar.
  const touch = matchMedia('(pointer: coarse)');
  let width = innerWidth;
  let height = innerHeight;
  let started = false; // has paginate.js cut the chapter at least once?
  let resizing;
  addEventListener('resize', () => {
    if (!started || (innerWidth === width && (touch.matches || innerHeight === height))) return;
    width = innerWidth;
    height = innerHeight;
    keepPlace(); // now, before the scrolling follows the new width
    clearTimeout(resizing);
    resizing = setTimeout(cutAgain, 200);
  });

  // ── New pages ─────────────────────────────────────────────────────────────

  const footer = document.querySelector('.footer-attribution');
  const footerHome = footer && footer.parentElement;

  const lengthOf = page => page.textContent.length;

  function keepPlace() {
    if (pages.length === 0 || place !== null) return;
    place = pages.slice(0, index).reduce((sum, page) => sum + lengthOf(page), 0);
  }

  function cutAgain() {
    keepPlace();
    article.dispatchEvent(new CustomEvent('lamb:paginate'));
    // The results of a search point to the old pages.
    if (byId('reader-search').open) search();
  }

  article.addEventListener('lamb:pages', event => {
    pages = event.detail || [];
    started = true;
    // No pages: the text is too big for this screen, and the chapter scrolls.
    if (footer) (pages.length > 0 ? byId('reader-footer') : footerHome).append(footer);
    if (pages.length === 0) return;
    let number = 0;
    let before = lengthOf(pages[0]);
    while (number < pages.length - 1 && before <= place) before += lengthOf(pages[++number]);
    index = number; // not a turn of the reader: place stays
    goTo(number, 'instant');
  });

  // ── Panels ────────────────────────────────────────────────────────────────

  document.querySelectorAll('[data-panel]').forEach(button => {
    button.addEventListener('click', () => byId(button.dataset.panel).showModal());
  });
  document.querySelectorAll('.reader-panel').forEach(panel => {
    panel.addEventListener('click', event => {
      if (event.target.closest('[data-close]')) panel.close();
      if (event.target !== panel) return;
      // The dialog itself is also the dark area around it.
      const box = panel.getBoundingClientRect();
      const inside = event.clientX >= box.left && event.clientX <= box.right &&
        event.clientY >= box.top && event.clientY <= box.bottom;
      if (!inside) panel.close();
    });
  });

  // ── Text size ─────────────────────────────────────────────────────────────

  const SIZES = [85, 100, 115, 130, 150, 175, 200];
  const KEY = 'lamb-text-size';
  const smaller = byId('reader-smaller');
  const bigger = byId('reader-bigger');
  let size = 100;
  // The storage can be forbidden; the size then lasts for this page only.
  try { size = Number(localStorage.getItem(KEY)) || 100; } catch {}
  if (!SIZES.includes(size)) size = 100;

  function showSize() {
    document.documentElement.style.setProperty('--reader-scale', size / 100);
    byId('reader-size').textContent = `${size}%`;
    smaller.setAttribute('aria-disabled', size === SIZES[0]);
    bigger.setAttribute('aria-disabled', size === SIZES.at(-1));
  }

  function changeSize(step) {
    const wanted = SIZES[SIZES.indexOf(size) + step];
    if (!wanted) return;
    size = wanted;
    try { localStorage.setItem(KEY, size); } catch {}
    keepPlace();
    showSize();
    cutAgain();
  }

  smaller.addEventListener('click', () => changeSize(-1));
  bigger.addEventListener('click', () => changeSize(1));
  showSize();

  // ── Search ────────────────────────────────────────────────────────────────

  const MIN_LETTERS = 2;
  const MAX_RESULTS = 100;
  const AROUND = 40; // letters shown before and after the words found
  const query = byId('reader-query');
  const found = byId('reader-found');
  const results = byId('reader-results');

  // Lower case, no accents, plain apostrophes. One character stays one
  // character, so that a position is the same in both texts.
  const plain = text => Array.from({ length: text.length }, (_, i) => {
    const letter = text[i];
    if (/\s/.test(letter)) return ' ';
    if (letter === '’' || letter === '‘') return "'";
    return letter.normalize('NFD')[0].toLowerCase()[0];
  }).join('');

  // The text of all the pages as one string, so that words cut by the end of
  // a page are found too.
  function readPages() {
    const parts = [];
    let text = '';
    pages.forEach((page, number) => {
      for (const block of page.children) {
        if (!block.matches('.is-continued')) text += ' ';
        const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          if (node.parentElement.closest('[popover], button, .note, .chapter-end')) continue;
          parts.push({ node, number, start: text.length, end: text.length + node.length });
          text += node.data;
        }
      }
    });
    return { text, parts };
  }

  function open({ parts }, start, end) {
    const first = parts.find(part => start < part.end);
    const last = parts.find(part => end <= part.end);
    byId('reader-search').close();
    goTo(first.number, 'instant');
    if (!CSS.highlights) return;
    const range = document.createRange();
    range.setStart(first.node, start - first.start);
    range.setEnd(last.node, end - last.start);
    CSS.highlights.set('reader-search', new Highlight(range));
  }

  function search() {
    CSS.highlights?.delete('reader-search');
    results.replaceChildren();
    const wanted = plain(query.value.trim());
    if (wanted.length < MIN_LETTERS) {
      found.textContent = '';
      return;
    }
    const source = readPages();
    const text = plain(source.text);
    let total = 0;
    for (let at = text.indexOf(wanted); at >= 0; at = text.indexOf(wanted, at + wanted.length)) {
      total++;
      if (total > MAX_RESULTS) continue;
      const end = at + wanted.length;
      const button = document.createElement('button');
      button.type = 'button';
      const label = document.createElement('b');
      label.textContent = `Pagina ${source.parts.find(part => at < part.end).number + 1}`;
      const mark = document.createElement('mark');
      mark.textContent = source.text.slice(at, end);
      button.append(label, '…' + source.text.slice(Math.max(0, at - AROUND), at), mark,
        source.text.slice(end, end + AROUND) + '…');
      button.addEventListener('click', () => open(source, at, end));
      const item = document.createElement('li');
      item.append(button);
      results.append(item);
    }
    if (total === 0) found.textContent = 'Nessun risultato';
    else if (total === 1) found.textContent = '1 risultato';
    else if (total <= MAX_RESULTS) found.textContent = `${total} risultati`;
    else found.textContent = `${total} risultati, ecco i primi ${MAX_RESULTS}`;
  }

  let typing;
  query.addEventListener('input', () => {
    clearTimeout(typing);
    typing = setTimeout(search, 250);
  });
  byId('reader-form').addEventListener('submit', event => {
    event.preventDefault();
    clearTimeout(typing);
    search();
  });
  // The pages may have been cut again since the last search.
  document.querySelector('[data-panel="reader-search"]').addEventListener('click', search);
})();
