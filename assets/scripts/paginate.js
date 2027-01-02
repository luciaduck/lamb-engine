// Cuts a chapter into pages, on every screen.
//
//   <article class="post is-paginated">
//     <div class="chapter-page">...</div>
//     <div class="chapter-page">...</div>
//   </article>
//
// The stylesheet decides how big a page is: .is-paginated .chapter-page needs a
// height. Without one (or with room for less than MIN_LINES lines) the chapter
// stays as it is and scrolls.
//
// The chapter's own nodes are moved, not copied, so italics, links and notes
// keep working. The second half of a split element gets the class
// "is-continued" (to leave out a first-line indent, a list marker...).
//
// The event "lamb:paginate", sent to the article, cuts the chapter again from
// its original text: reader.js does it after a rotation and when the text size
// changes. A page that is still too short scrolls, so nothing is hidden.
//
// When the pages are ready, the article sends the event "lamb:pages", with the
// list of pages as detail, or null if there is no room for pages.
(() => {
  // The longest wait for each of: fonts, pictures, notes.
  const MAX_WAIT = 3000;
  // The least room a page must have, and the fewest lines of a split
  // paragraph on either side of the cut.
  const MIN_LINES = 4;
  const MIN_PART = 2;
  // How many lines a page may leave empty to end with a sentence, or with a
  // comma, semicolon or colon.
  const SENTENCE_LINES = 3;
  const CLAUSE_LINES = 1;

  const SENTENCE_END = /[.!?…]["'”’»)\]]*$/;
  const CLAUSE_END = /[,;:]["'”’»)\]]*$/;
  // A full stop that does not end a sentence: "G." or "Sig.".
  const ABBREVIATION = /^["'“‘«(]*(\p{L}|sigg?|sigra|dott|prof|avv|ing|on|mons|pag|art|cfr)\.$/iu;
  // Small words that should not be the last one of a page.
  const SMALL_WORD = new RegExp('^["\'“‘«(]*(' + [
    'il|lo|la|i|gli|le|un|uno|una|e|ed|o|a|ad|che|chi|se|si|non|né|ma',
    'di|del|dello|della|dei|degli|delle|da|dal|dallo|dalla|dai|dagli|dalle',
    'al|allo|alla|ai|agli|alle|in|nel|nello|nella|nei|negli|nelle',
    'su|sul|sullo|sulla|sui|sugli|sulle|con|col|per|tra|fra',
  ].join('|') + ')$', 'i');

  const HEADING = 'h1, h2, h3, h4, h5, h6';
  // Never split, wherever they are.
  const WHOLE = HEADING + ', table, pre, figure, button, svg';
  // Not text of the page.
  const NOT_TEXT = '[popover], .note, script, style, template';
  const BLOCK = 'p, li, dt, dd, div, section, blockquote';

  const article = document.querySelector('article.post');
  if (!article) return;

  // ── Waiting for what changes the measurements ─────────────────────────────

  const atMost = promise => Promise.race([
    promise,
    new Promise(resolve => setTimeout(resolve, MAX_WAIT)),
  ]);

  function fontsReady() {
    article.getBoundingClientRect(); // a layout, so the fonts start loading
    return document.fonts.ready;
  }

  function imagesReady() {
    return Promise.all([...article.querySelectorAll('img')].map(image => {
      image.loading = 'eager';
      return image.decode().catch(() => {}); // a broken picture is no reason to stop
    }));
  }

  // note.js replaces the notes with buttons, after loading its labels.
  function notesReady() {
    const waiting = () => article.querySelector('p span.note');
    if (!waiting()) return Promise.resolve();
    return new Promise(resolve => {
      const observer = new MutationObserver(() => {
        if (waiting()) return;
        observer.disconnect();
        resolve();
      });
      observer.observe(article, { childList: true, subtree: true });
    });
  }

  // ── Measuring ─────────────────────────────────────────────────────────────

  const px = value => parseFloat(value) || 0;
  const bottomOf = element => element.getBoundingClientRect().bottom;

  function lineHeightOf(element) {
    const style = getComputedStyle(element);
    return px(style.lineHeight) || px(style.fontSize) * 1.2;
  }

  // Where the room for text ends, inside the padding of the page.
  function limitOf(page) {
    const style = getComputedStyle(page);
    // Half a pixel, because browsers round.
    return bottomOf(page) - px(style.paddingBottom) - px(style.borderBottomWidth) + 0.5;
  }

  // The space under the last paragraph would make a full page a little taller.
  function dropLastMargin(page) {
    let element = page.lastElementChild;
    // Links that the stylesheet hides here take no room.
    while (element && getComputedStyle(element).display === 'none') element = element.previousElementSibling;
    while (element && element.matches(BLOCK + ', ul, ol, dl, hr, pre, table, figure')) {
      element.style.marginBottom = '0';
      const style = getComputedStyle(element);
      if (px(style.paddingBottom) || px(style.borderBottomWidth)) break;
      element = element.lastElementChild;
    }
  }

  // ── Splitting a block ─────────────────────────────────────────────────────

  // The text of a block as one string, and the way back from a position in the
  // string to a text node.
  function readText(block) {
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    const parts = [];
    let text = '';
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.length === 0 || node.parentElement.closest(`${WHOLE}, ${NOT_TEXT}`)) continue;
      parts.push({ node, start: text.length, end: text.length + node.length });
      text += node.data;
    }
    // Between two nodes, "first" gives the start of the second one, "last" the
    // end of the first one.
    const find = test => {
      let low = 0;
      let high = parts.length - 1;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (test(parts[middle])) high = middle; else low = middle + 1;
      }
      return parts[low];
    };
    return {
      text,
      first: position => find(part => position < part.end),
      last: position => find(part => position <= part.end),
    };
  }

  // The words of a block. A non-breaking space does not separate two words.
  function readWords({ text }) {
    const words = [];
    for (const match of text.matchAll(/[^ \t\r\n]+/g)) {
      words.push({ text: match[0], start: match.index, end: match.index + match[0].length });
    }
    return words;
  }

  // Cuts a block that is on the page, so that its first part ends above the
  // limit. Returns the second part, or null if there is no good place to cut.
  function split(block, limit) {
    if (block.matches(WHOLE)) return null;
    const source = readText(block);
    const words = readWords(source);
    if (words.length < 2) return null;

    // The bottom of the line of a word, with the padding of the boxes around it.
    const range = document.createRange();
    const measured = new Map();
    function bottom(index) {
      if (measured.has(index)) return measured.get(index);
      const { start, end } = words[index];
      const from = source.first(start);
      const to = source.last(end);
      range.setStart(from.node, start - from.start);
      range.setEnd(to.node, end - to.start);
      const rect = [...range.getClientRects()].pop();
      let value = -Infinity; // a word that is not shown
      if (rect) {
        const parent = to.node.parentElement;
        value = rect.bottom + Math.max(0, (lineHeightOf(parent) - rect.height) / 2);
        for (let box = parent; ; box = box.parentElement) {
          const style = getComputedStyle(box);
          if (style.display !== 'inline') value += px(style.paddingBottom) + px(style.borderBottomWidth);
          if (box === block) break;
        }
      }
      measured.set(index, value);
      return value;
    }

    const lineHeight = lineHeightOf(source.first(words[0].start).node.parentElement);
    // How many lines there are from one word to another.
    const lines = (from, to) => Math.round((bottom(to) - bottom(from)) / lineHeight);

    // The last word that fits, leaving enough lines for the second part.
    const end = words.length - 1;
    // What the words do not show: a margin inside a box, a rounded line.
    const extra = bottomOf(block) - bottom(end);
    const lowest = limit - (Number.isFinite(extra) ? Math.max(0, extra) : 0);
    const fits = index => bottom(index) <= lowest && lines(index, end) >= MIN_PART;
    let low = -1;
    let high = end;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (fits(middle)) low = middle; else high = middle;
    }
    const last = low;
    const allowed = index => index >= 0 && lines(0, index) >= MIN_PART - 1;
    if (!allowed(last)) return null;

    // The nearest good place to stop, going back from there.
    const blockAt = position => source.first(position).node.parentElement.closest(BLOCK);
    const endsSentence = index =>
      (SENTENCE_END.test(words[index].text) && !ABBREVIATION.test(words[index].text)) ||
      blockAt(words[index].start) !== blockAt(words[index + 1].start);
    const endsClause = index => CLAUSE_END.test(words[index].text);
    const endsWell = index => !SMALL_WORD.test(words[index].text);
    function lookBack(test, maxLines) {
      for (let i = last; allowed(i) && lines(i, last) <= maxLines; i--) {
        if (test(i)) return i;
      }
      return -1;
    }
    let cut = lookBack(endsSentence, SENTENCE_LINES);
    if (cut < 0) cut = lookBack(endsClause, CLAUSE_LINES);
    if (cut < 0) cut = lookBack(endsWell, CLAUSE_LINES);
    if (cut < 0) cut = last;

    return cutBefore(block, source, words[cut + 1].start);
  }

  function cutBefore(block, source, position) {
    const { node, start } = source.last(position);
    const path = []; // the elements that are cut in two, from the outside in
    for (let element = node.parentElement; ; element = element.parentElement) {
      path.unshift(element);
      if (element === block) break;
    }

    const range = document.createRange();
    range.setStart(node, position - start);
    range.setEndAfter(block);
    const rest = range.extractContents().firstElementChild;

    let copy = rest;
    for (const original of path) {
      copy.removeAttribute('id'); // the first part keeps it
      copy.classList.add('is-continued');
      if (original.matches('ol')) {
        // An item that is cut in two keeps its number.
        const items = original.querySelectorAll(':scope > li').length;
        copy.start = original.start + items - (path.includes(original.lastElementChild) ? 1 : 0);
      }
      const inner = copy.firstElementChild;
      if (copy !== rest && copy.childElementCount === 0 && copy.textContent === '') copy.remove();
      copy = inner;
    }
    return rest;
  }

  // ── Filling the pages ─────────────────────────────────────────────────────

  // A paragraph that holds only the button of a note.
  function isNote(block) {
    if (!block || !block.matches('p') || !block.querySelector('.note-notification-btn')) return false;
    return readText(block).text.trim() === '';
  }

  function paginate() {
    const pages = [];
    const queue = []; // the blocks still to place
    let page;

    function newPage() {
      page = document.createElement('div');
      page.className = 'chapter-page';
      // No scrollbar while measuring: it would make the text narrower.
      page.style.overflowY = 'hidden';
      article.append(page);
      pages.push(page);
    }

    // A heading does not stay at the end of a page, away from its text.
    function closePage() {
      const blocks = [...page.children];
      let keep = blocks.length;
      while (keep > 0 && blocks[keep - 1].matches(HEADING)) keep--;
      if (keep > 0) {
        const headings = blocks.slice(keep);
        headings.forEach(heading => heading.remove());
        queue.unshift(...headings);
      }
      newPage();
    }

    // Is there a page to fill? Measured before the chapter is touched.
    article.classList.add('is-paginated');
    newPage();
    const top = page.getBoundingClientRect().top + px(getComputedStyle(page).paddingTop);
    const room = limitOf(page) - top;
    if (room < MIN_LINES * lineHeightOf(article.querySelector('p') || article)) {
      page.remove();
      article.classList.remove('is-paginated');
      return null;
    }

    for (const node of [...article.childNodes]) {
      if (node === page) continue;
      node.remove();
      if (node.nodeType === Node.ELEMENT_NODE) {
        queue.push(node);
      } else if (node.nodeType === Node.TEXT_NODE && node.data.trim() !== '') {
        const paragraph = document.createElement('p');
        paragraph.append(node);
        queue.push(paragraph);
      }
    }

    try {
      while (queue.length > 0) {
        // A note stays on the page of the text before it.
        const block = queue.shift();
        const notes = [];
        while (isNote(queue[0])) notes.push(queue.shift());

        const isFirst = page.childElementCount === 0;
        page.append(block, ...notes);
        const limit = limitOf(page);
        if (bottomOf(notes.at(-1) || block) <= limit) continue;

        notes.forEach(note => note.remove());
        const rest = split(block, limit);
        if (rest) {
          queue.unshift(rest, ...notes);
          closePage();
        } else if (!isFirst) {
          block.remove();
          queue.unshift(block, ...notes);
          closePage();
        } else {
          // Alone on a page and still too tall (a picture, a table): the page
          // scrolls.
          block.after(...notes);
          if (queue.length > 0) newPage();
        }
      }
    } finally {
      // Empty, unless something went wrong: then the text is still all there.
      article.append(...queue);
    }

    for (const each of pages) {
      dropLastMargin(each);
      each.style.overflowY = '';
    }
    return pages;
  }

  Promise.all([fontsReady(), imagesReady(), notesReady()].map(atMost)).then(() => {
    // The notes are buttons by now. They need no listener, so copies work.
    const original = article.cloneNode(true);
    const cut = () => article.dispatchEvent(
      new CustomEvent('lamb:pages', { bubbles: true, detail: paginate() }));
    article.addEventListener('lamb:paginate', () => {
      article.classList.remove('is-paginated');
      article.replaceChildren(...original.cloneNode(true).childNodes);
      cut();
    });
    cut();
  });
})();
