# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One learner at a time, on a phone, in short daily sessions. They study a foreign language from
prebuilt decks, for example Darija before a trip. They open the app, review the cards that are due,
and close it.

## Product Purpose

Polyglot is a spaced-repetition flashcard app for languages only, a replacement for Anki. It ships
prebuilt decks, so the user never builds or edits cards. Success: the user reviews every day, and
the daily session is short and frictionless.

## Positioning

Anki without the deck-building and the settings. Prebuilt language decks with audio, three card
kinds (read, listen, say), and FSRS scheduling with no knobs.

## Operating Context

- Phone only, portrait, one hand. On a desktop the app shows the phone layout in the center.
- Works offline once a deck is added. State syncs to the user's own Google Drive.
- Audio plays on the foreign side. The user says "say" cards out loud, then reveals the answer.

## Capabilities and Constraints

- Sign-in with Google is required before any page.
- Pages: deck list (the user's decks and the decks not added yet, with stats), deck page (summary
  and Start), review session.
- Review: two answers only, "Forgot" and "Remembered". No undo. No settings.
- 20 new cards per day per deck. Reviews have no daily limit. When the session ends, "More new
  cards" and "Review ahead" add 10 cards each.
- Card terms: a row makes one or more cards of kinds `read`, `listen`, `say`. Each side has a text
  and an optional note.

## Brand Commitments

- Working name: Polyglot.
- Favicon: a Rosetta stone slab, dusty blue with butter glyphs (`public/favicon.svg`).
- The user asked for an app-like look: mostly monochrome, sparse color used as highlights.

## Evidence on Hand

- One real deck source: `darija-travel.apkg` (Darija, English native). No other decks exist yet.
- No users, testimonials or metrics.

## Product Principles

1. The daily session is the product. Every page leads to it in one tap.
2. No settings. The app decides, the user reviews.
3. Show progress honestly: counts, not gamification.
