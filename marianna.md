---
layout: cover
title: Marianna Poèsia
book: marianna
preview-message: "Messaggio segnaposto."
palette: marianna
# Placeholders.
says:
  - title: Recensione
    text: Qui un estratto di recensione, con la sua fonte.
    source: Link da inserire
  - title: Intervista
    text: Qui un’intervista all’autore.
    source: Link da inserire
  - title: Contenuto extra
    text: Qui luoghi, foto o materiali del libro.
    source: Link da inserire
---
{{ if !includeIfExists("presentazioni/" + book + ".md") }}Qui andrà la presentazione del libro.{{ end }}
