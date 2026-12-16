# Polyglot

@docs/architecture.md

@TODO.md

## Rules

- `docs/architecture.md` records every architecture, style and tool decision. When a decision
  changes, update it in the same commit.
- `TODO.md` lists planned work. Add new planned work to it. Remove an item in the commit that
  completes it.
- `up-to-you/` holds what waits for the user: the actions that only the user can do, the decisions
  to make and the texts to read. Git ignores it: never commit it.
  - Each topic has one file, for example `up-to-you/sinhala-deck.md`. Its title starts with "Do",
    "Decide", "Discuss" or "Read". When work needs the user, add a file, or update the file of the
    topic.
  - An action has its full steps, and a link to every page that the user must open.
  - During a discussion, update the file in place after each answer of the user: write the decision
    or the answer, and remove the question and the text that it makes obsolete. Read the file again
    before each edit, because the user edits it too.
  - When nothing in a file waits for the user, move each decision that must last to its permanent
    document (`docs/architecture.md`, `TODO.md`, the `DESIGN.md` of a deck), then delete the file.
- `deck-building-compendium.md` holds the generic process to build a deck. Read it before work on
  a deck. Add each lesson learned to it.
