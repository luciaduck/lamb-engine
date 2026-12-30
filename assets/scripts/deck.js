// The deck of characters (deck.jet): the list of cards becomes a pile.
// Drag a card to move it; tap it, or press its button, to turn it.
// Dragging is only for fun: everything works with the keyboard too.
(() => {
  const deck = document.getElementById('deck');
  if (!deck) return;
  const cards = [...deck.querySelectorAll('.card')];
  if (cards.length === 0) return;
  const reset = document.getElementById('deck-reset');
  const hint = document.querySelector('.deck-hint');
  const middle = (cards.length - 1) / 2;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  let top = 1;

  function turnButton(label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'card-turn';
    button.setAttribute('aria-label', label);
    return button;
  }

  const deals = cards.map((card, i) => {
    const name = card.querySelector('.card-name').textContent;
    const front = card.querySelector('.card-front');
    const back = card.querySelector('.card-back');
    const turnFront = turnButton(`Gira la carta: ${name}`);
    const turnBack = turnButton(`Rigira la carta: ${name}`);
    front.prepend(turnFront);
    back.prepend(turnBack);

    const offset = i - middle;
    const rotation = offset * 7;
    let x = 0;
    let y = 0;
    const place = () => { card.style.transform = `translate(${x}px, ${y}px) rotate(${rotation}deg)`; };

    // The hidden side is inert, so Tab and screen readers find only the side in view.
    function turn(turned) {
      const hadFocus = card.contains(document.activeElement);
      card.classList.toggle('is-turned', turned);
      front.inert = turned;
      back.inert = !turned;
      if (hadFocus) (turned ? turnBack : turnFront).focus({ preventScroll: true });
    }

    // A tap clicks the turn button; a drag captures the pointer, so the
    // click that ends it does not reach the button. dragged covers the rest.
    let pointer = null;
    let startX = 0;
    let startY = 0;
    let moved = false;
    let dragged = false;
    card.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.target.closest('a')) return;
      pointer = event.pointerId;
      moved = false;
      startX = event.clientX - x;
      startY = event.clientY - y;
      card.style.zIndex = ++top;
    });
    card.addEventListener('pointermove', event => {
      if (event.pointerId !== pointer) return;
      const nextX = event.clientX - startX;
      const nextY = event.clientY - startY;
      if (!moved && Math.hypot(nextX - x, nextY - y) < 8) return;
      if (!moved) {
        moved = true;
        card.setPointerCapture(pointer);
        card.classList.add('is-dragging');
      }
      const limit = deck.clientWidth / 2 - 50;
      x = clamp(nextX, -limit, limit);
      y = clamp(nextY, -30, 130);
      place();
    });
    const end = event => {
      if (event.pointerId !== pointer) return;
      pointer = null;
      dragged = moved;
      card.classList.remove('is-dragging');
      setTimeout(() => { dragged = false; });
    };
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', end);
    turnFront.addEventListener('click', () => { if (!dragged) turn(true); });
    turnBack.addEventListener('click', () => { if (!dragged) turn(false); });

    // Back in the pile, face up.
    return () => {
      x = offset * 34;
      y = Math.abs(offset) * 9;
      card.style.zIndex = '';
      place();
      turn(false);
    };
  });

  deck.classList.add('is-deck');
  deals.forEach(deal => deal());
  reset.hidden = false;
  hint.hidden = false;
  reset.addEventListener('click', () => deals.forEach(deal => deal()));
})();
