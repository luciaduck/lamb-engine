// The preview of a book (preview.jet): a modal dialog where the cover opens
// and the pages turn, with the two buttons or the left and right arrow keys.
// It opens for a button .book-cover with data-id, or for
// the event "lamb:preview" with the book's id as detail (sent by home.js).
// The pages come from <template id="preview-<id>">.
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

  function show() {
    page.replaceChildren(sheets[index].cloneNode(true));
    page.scrollTop = 0;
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
    show();
    prev.hidden = next.hidden = sheets.length < 2;
    flip.style.backgroundImage = `url("${template.dataset.cover}")`;
    clearTimeout(timer);
    dialog.classList.remove('is-open');
    dialog.showModal();
    if (still.matches) {
      dialog.classList.add('is-open');
    } else {
      // Let the closed cover paint first, then open it.
      timer = setTimeout(() => dialog.classList.add('is-open'), 250);
    }
  }

  prev.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));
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
