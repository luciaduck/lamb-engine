# lamboston: nel fiero sguardo della tigre

The personal website of an Italian writer: his books, his characters and a tiger cub who keeps an eye on everything.
You can visit it at [lamboston.com](https://www.lamboston.com/).

> The stories are not here: they belong to their author and live in a private repository.
> A build from this repo works, but you'll only meet placeholders.

## How is it built?

With [Gondola](https://github.com/luciaduck/gondola), the static site generator I wrote in Go.
Templates are in Jet, styles in Sass, and the scripts are plain JavaScript.

## Layouts & accessibility

- Mobile first: a shelf to browse the books, a deck of cards to meet the characters.
- Everything that can be dragged can also be tapped, or used from the keyboard.
- If you prefer reduced motion, the tiger stays still.
- No JavaScript? The shelf still scrolls and the deck becomes a simple grid.
- Fonts are self-hosted.
- Text colors are checked against APCA (Bronze level).

## Licensing

Different parts of this repo have different terms:

| What | License |
|---|---|
| The code of the site | [PolyForm Noncommercial 1.0.0](../LICENSE) |
| `.github/` (workflows and scripts) | [BSD 3-Clause](LICENSE) |
| The fonts in `assets/fonts/` | SIL Open Font License 1.1: [Nunito](../assets/fonts/OFL-Nunito.txt), [Nunito Sans](../assets/fonts/OFL-NunitoSans.txt), [Finger Paint](../assets/fonts/OFL-FingerPaint.txt) |
| The [Lucide](https://lucide.dev) icons in `_drafts/` | [ISC](https://github.com/lucide-icons/lucide/blob/main/LICENSE) |

### The literary content is not included

This repo does not ship the stories, the book covers or the character pictures that you see on the website.
They are protected by Italian copyright law (Law no. 633 of 22 April 1941), all rights reserved.
They are **not free to use**, and none of the licenses above applies to them.

The tiger mascot (`assets/icons/tigrottone.png`) is in this repo only because the site needs it.
It is not free to use either: all rights are reserved to its copyright holder, and none of the licenses above applies to it.
