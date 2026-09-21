document.addEventListener('DOMContentLoaded', async () => {
  // Load UI strings from local note.json
  const response = await fetch('/assets/scripts/note.json');
  const labels = await response.json();

  // The counter starts at 1 for each page
  let globalCounter = 1;

  function extractNoteContext(spanElement) {
    // 1. Priority to author's manual data-ref attribute (if present)
    if (spanElement.dataset.ref) return spanElement.dataset.ref;

    // 2. Retrieve all text of the paragraph prior to the note
    let previousText = '';
    let node = spanElement.previousSibling;
    
    while (node) {
      previousText = (node.textContent || '') + previousText;
      node = node.previousSibling;
    }

    // Clean up multiple spaces
    previousText = previousText.trim().replace(/\s+/g, ' ');

    // 3. Isolate the last completed sentence (split on strong punctuation)
    const sentences = previousText.split(/(?<=[.!?])\s+/);
    let lastSentence = sentences[sentences.length - 1];

    // 4. Truncate string if too long without breaking words in half
    if (lastSentence.length > 80) {
      let truncated = lastSentence.slice(-80);
      const firstSpace = truncated.indexOf(' ');
      if (firstSpace !== -1) {
        truncated = truncated.slice(firstSpace + 1);
      }
      lastSentence = '...' + truncated;
    }

    return lastSentence || labels.fallbackContext;
  }

  // Scan all paragraphs on the page
  document.querySelectorAll('p').forEach((paragraph, pIndex) => {
    const notes = paragraph.querySelectorAll('span.note');
    
    // If there are no notes in the paragraph, move to the next
    if (notes.length === 0) return;

    const noteList = [];

    // Collect data, increment counter, and remove spans from DOM
    notes.forEach((span) => {
      noteList.push({
        number: globalCounter++,
        context: extractNoteContext(span),
        text: span.innerHTML // innerHTML preserves formatting like italics or bold used by the author
      });
      span.remove();
    });

    const totalNotes = noteList.length;
    const popoverId = `paragraph-popover-${pIndex}`;

    // Create native Popover overlay
    const popover = document.createElement('div');
    popover.id = popoverId;
    popover.setAttribute('popover', 'auto'); // 'auto' ensures closing on click outside/Esc
    popover.className = 'note-dialog';

    // Generate notes list
    const htmlList = noteList.map(note => `
      <li class="note-item">
        <div class="note-header"><strong>${labels.noteLabel} ${note.number}</strong></div>
        <div class="note-context"><small>${labels.refersTo} <em>"${note.context}"</em></small></div>
        <div class="note-text">${note.text}</div>
      </li>
    `).join('');

    popover.innerHTML = `
      <div class="popover-header"><strong>${labels.popoverTitle}</strong></div>
      <ul class="note-list" style="list-style: none; padding-left: 0;">
        ${htmlList}
      </ul>
    `;

    // Create note button for end of paragraph
    const button = document.createElement('button');
    button.setAttribute('popovertarget', popoverId);
    button.setAttribute('aria-label', labels.ariaLabel.replace('{count}', totalNotes));
    button.className = 'note-notification-btn';
    
    // Inner button structure for CSS
    button.innerHTML = `
      <span aria-hidden="true" class="notification-icon">💬</span>
      <span aria-hidden="true" class="notification-badge">${totalNotes}</span>
    `;

    // Append button and overlay to the end of the paragraph
    paragraph.appendChild(button);
    paragraph.appendChild(popover);
  });
});