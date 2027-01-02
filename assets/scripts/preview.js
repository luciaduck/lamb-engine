// The preview of a book (preview.jet): a modal dialog where the cover opens
// and the pages turn, with the two buttons or the left and right arrow keys.
// It opens for a button .book-cover with data-id, or for
// the event "lamb:preview" with the book's id as detail (sent by home.js).
// The pages come from <template id="preview-<id>">. The first one shows the
// first words of the page named in its data-chapter, as many as it has room for,
// or the whole text with data-whole (the page then scrolls if it is long).
(() => {
  const dialog = document.getElementById('preview');
  if (!dialog || typeof dialog.showModal !== 'function') return;

  const page = document.getElementById('preview-page');
  const flip = dialog.querySelector('.preview-flip');
  const count = document.getElementById('preview-count');
  const prev = document.getElementById('preview-prev');
  const next = document.getElementById('preview-next');
  const close = document.getElementById('preview-close');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let sheets = [];
  let index = 0;
  let timer;

  // ── The first words of the chapter ────────────────────────────────────────

  const MAX_WORDS = 80;
  const MIN_WORDS = 15; // shown even if the page then has to scroll
  const chapters = new Map(); // address → the first paragraphs, or null

  async function readChapter(url, whole) {
    try {
      const response = await fetch(url);
      if (!response.ok) return null;
      const source = new DOMParser().parseFromString(await response.text(), 'text/html');
      const text = document.createElement('div');
      let words = 0;
      // A page without a layout of its own has no article.
      const body = source.querySelector('article.post') || source.querySelector('.wrapper');
      for (const paragraph of body.querySelectorAll(whole ? ':scope > :not(h1)' : ':scope > p:not([class])')) {
        paragraph.querySelectorAll('.note').forEach(note => note.remove());
        const count = paragraph.textContent.split(/\s+/).filter(Boolean).length;
        if (count === 0) continue;
        text.append(document.importNode(paragraph, true));
        words += count;
        if (!whole && words >= MAX_WORDS) break;
      }
      return words > 0 ? text : null;
    } catch {
      return null;
    }
  }

  // The ends of the words, as places in the text.
  function wordEnds(text) {
    const ends = [];
    const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      for (const match of walker.currentNode.data.matchAll(/\S+/g)) {
        ends.push({ node: walker.currentNode, offset: match.index + match[0].length, word: match[0] });
      }
    }
    return ends;
  }

  // Puts the first words of the text in the box, and "…" if the sentence goes on.
  function fill(box, text, count) {
    const copy = text.cloneNode(true);
    const ends = wordEnds(copy);
    if (count < ends.length) {
      const { node, offset, word } = ends[count - 1];
      const range = document.createRange();
      range.setStart(node, offset);
      range.setEndAfter(copy.lastChild);
      range.deleteContents();
      if (!/[.!?…]["”’»)]*$/.test(word)) node.data = node.data.replace(/[,;:]$/, '') + '…';
    }
    box.replaceChildren(...copy.childNodes);
  }

  // As many words as the page holds without scrolling.
  function fitExcerpt() {
    const url = sheets[index].dataset.chapter;
    const text = url && chapters.get(url);
    if (!text) return;
    const box = page.querySelector('.preview-excerpt');
    if ('whole' in sheets[index].dataset) {
      box.replaceChildren(...text.cloneNode(true).childNodes);
      return;
    }
    let low = MIN_WORDS;
    let high = Math.min(MAX_WORDS, wordEnds(text).length);
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      fill(box, text, middle);
      if (page.scrollHeight <= page.clientHeight) low = middle; else high = middle - 1;
    }
    fill(box, text, low);
  }

  async function loadExcerpt() {
    const first = sheets[0];
    const url = first.dataset.chapter;
    if (!url) return;
    if (!chapters.has(url)) {
      const text = await readChapter(url, 'whole' in first.dataset);
      if (text) chapters.set(url, text); // a failure is tried again next time
    }
    if (sheets[0] !== first || !dialog.open) return; // another book, or closed
    if (!chapters.has(url)) {
      // No text to show: only the last page is left.
      sheets = sheets.slice(1);
      index = Math.max(0, index - 1);
      prev.hidden = next.hidden = sheets.length < 2;
      show();
    } else if (index === 0) {
      fitExcerpt();
    }
  }

  // ── The pages ─────────────────────────────────────────────────────────────

  function show() {
    page.replaceChildren(sheets[index].cloneNode(true));
    page.scrollTop = 0;
    fitExcerpt();
    count.textContent = `Pagina ${index + 1} di ${sheets.length}`;
    // Not "disabled", which would drop the keyboard focus at the last page.
    prev.setAttribute('aria-disabled', index === 0);
    next.setAttribute('aria-disabled', index === sheets.length - 1);
  }

  // step 1 turns to the next page, -1 to the one before; nothing at the ends.
  function turn(step) {
    if (!sheets[index + step]) return;
    // The focus may be on a link of the page that goes away.
    if (page.contains(document.activeElement)) (step > 0 ? next : prev).focus();
    index += step;
    page.classList.toggle('is-back', step < 0);
    show();
  }

  function open(id) {
    const template = document.getElementById('preview-' + id);
    if (!template) return;
    sheets = [...template.content.querySelectorAll('.preview-sheet')];
    if (sheets.length === 0) return;
    index = 0;
    page.classList.remove('is-back');
    prev.hidden = next.hidden = sheets.length < 2;
    flip.style.backgroundImage = `url("${template.dataset.cover}")`;
    clearTimeout(timer);
    dialog.classList.remove('is-open');
    dialog.showModal();
    show(); // after opening, because the text is measured
    loadExcerpt();
    if (still.matches) {
      dialog.classList.add('is-open');
    } else {
      // Let the closed cover paint first, then open it.
      timer = setTimeout(() => dialog.classList.add('is-open'), 250);
    }
  }

  prev.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));
  page.addEventListener('click', event => {
    if (event.target.closest('.preview-continue')) turn(1);
  });
  // On the document: after a click on the text, no element of the dialog has
  // the focus.
  document.addEventListener('keydown', event => {
    if (!dialog.open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    turn(step);
  });

  // The cover closes before the dialog does; Escape closes it at once.
  close.addEventListener('click', () => {
    clearTimeout(timer);
    if (still.matches) {
      dialog.close();
      return;
    }
    dialog.classList.remove('is-open');
    timer = setTimeout(() => dialog.close(), 700);
  });
  dialog.addEventListener('close', () => {
    clearTimeout(timer);
    dialog.classList.remove('is-open');
  });

  document.addEventListener('lamb:preview', event => open(event.detail));

  document.querySelectorAll('.book-cover[data-id]').forEach(button => {
    button.disabled = false;
    button.addEventListener('click', () => open(button.dataset.id));
  });
  document.querySelectorAll('.book-tap').forEach(hint => { hint.hidden = false; });
})();
