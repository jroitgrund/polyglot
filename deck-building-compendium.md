# Deck-building compendium

How we build a Polyglot deck, for any language. Read it before work on a deck. Each deck has its
own design file, `decks/sources/<language>/DESIGN.md`, for what is specific to the language. Add
each lesson learned to [Lessons learned](#lessons-learned) in the commit that follows it.

## 1. Scope

- The user chooses the native language of each deck. The native side and all notes are in that
  language.
- Size: 20 new cards each day, so a deck that must last from day A to day B has 20 × (B − A + 1)
  cards.
- Teach the language that people speak. If the written form differs from the spoken form, teach
  the spoken form only.

## 2. Research first

Before the first card, research the language with web searches for the opinions of learners and
teachers, and add our own knowledge. Discuss the results with the user. Record every decision and
its sources in the design file of the deck.

## 3. Sentences

- Claude writes the sentences of the deck. The method of section 4 sets the order, the lessons
  and the sentences.
- Real sentences, written by native speakers, check that the foreign text is correct. They never
  set the order or the lessons. If a real sentence says exactly what a lesson needs, the deck
  uses it word for word.
- The build lists each foreign word form that does not occur in the reference corpus. For each
  listed form, Claude finds the rule in a reference grammar, or changes the sentence.
- The native side is Claude's translation. No machine translation touches the foreign text.

## 4. Order

### What the research says

- Vocabulary: the most frequent words give the most coverage. The first 1,000 word families cover
  about 78% of the words of a text, and 3,000 families cover about 89% [1]. Speech needs fewer
  words than writing: 98% coverage needs 6,000 to 7,000 families for speech, and 8,000 to 9,000
  for writing [2].
- Themes: a set of similar words (all the colors, all the numbers) can interfere with each other.
  A theme (the words of one scene, such as a café) is predicted to prevent this interference
  [3]. Later studies give mixed results on the interference [4]. When the second word comes only
  after the first is mostly known, the interference can be smaller [4].
- Chunks: beginners use fixed phrases as wholes. Apart from these phrases, they first show
  knowledge of content words, and the grammar words come later [5].
- Grammar: learners acquire structures in stages, and instruction cannot make them skip a stage
  [6]. In one study, learners who got instruction in the predicted order were more accurate than
  learners who got the reverse order [7]. Processability Theory predicts the stages. Our summary
  of the theory, with no source fetched: first single words and fixed phrases, then endings on
  one word, then links inside a phrase, then links across the sentence.

### The method

1. Frequency ranks the words. A frequency list of the native language gives the rank of each
   lemma (for French: Lexique, from film subtitles [8]). A foreign word gets the rank of the
   native lemma that it translates.
2. A lesson is one theme or scene, with at most one new grammar point. A day of 20 cards is one
   lesson.
3. Sets of similar words are split. The numbers, the days and the family words spread over
   several lessons, and each scene takes only the members it needs [3][4].
4. Grammar follows the four stages of Processability Theory. The design file of the deck maps
   each grammar point of the language to a stage. A structure of a late stage can come early only
   as a fixed phrase, and the deck explains it at its own stage.
5. The order: at each step, the build takes the lesson that has the most frequent new words,
   among the lessons whose grammar is ready.
6. Inside a lesson: the new words first, then the sentences. A sentence uses only known words
   plus at most one new word, and the build checks this.

The grammar words of one language often have no word in the other. So frequency ranks only the
content words, and step 4 ranks the grammar.

## 5. Script

- If the user does not read the script of the language, the cards show plain ASCII only, never
  the script.
- The content stores the foreign text in its own script, if it has one. A pure function derives
  the ASCII from the script, so the two never disagree. The text-to-speech and the corpus check
  read the script.
- In a deck with no audio, a respelling for native-language speakers carries what ASCII loses (see
  section 7), and its sentences are `read say`.
- In a deck with audio, the audio carries what ASCII loses. The deck has no manual and no pronunciation cards: the text
  and the audio together teach the sounds.

## 6. Cards

- No card asks about the deck or about pronunciation ("how do you pronounce …", "how does this
  deck …").
- A word gets its own row, `read say`, if it has a meaning that a native word or a fixed phrase
  gives alone: nouns, verbs, adjectives, adverbs, numbers, pronouns, fixed phrases.
- A grammar word gets no row of its own, because it has a meaning only in a sentence: endings,
  particles, case forms, postpositions. It comes in through its first sentence, with a one-line
  explanation in the note of that sentence.
- A sentence gets a row, `listen say`. It comes only after the word rows of all its content
  words. So a sentence has at most one unknown item, and that item is a grammar word.
- Inside a lesson: the word rows first, then the sentences.

## 7. Audio

- Use the best text-to-speech voice for the language. Test each service that has the language:
  - Azure Speech has voices made for one language, so check that the language has one.
  - ElevenLabs (`eleven_v4`, 90+ languages) speaks a language with any of its voices, so the voice
    library can show no voice for the language. Set `language_code`. ElevenLabs says that
    `eleven_v4` does not carry the accent of the voice into another language
    ([Eleven v4](https://elevenlabs.io/docs/overview/capabilities/text-to-speech/eleven-v4)), but
    its older models do. Check the accent with a native speaker.
  - Gemini TTS (`gemini-3.8-flash-tts`, key from Google AI Studio) also speaks a
    language with any of its voices. `GET /v1beta/voices?language_code=<code>` lists the voices
    made for a language. The free tier allows 10 requests each day.
- Before the full build, test about 15 single words and some sentences with each service. Compare
  the sounds with a phoneme recognizer and a reference (espeak-ng, Wiktionary), then listen. A
  voice can say a word correctly in a sentence and wrong when it is alone.
- Use a female and a male voice, 50/50. The voice of a row comes from a hash of the row ID, so a
  new build gives the same voice to the same row.
- The API key goes in a file in `polyglot/` that git ignores (`.env*`).

## 8. Files

- `decks/sources/<language>/`: the design file, the content, the reference corpus and the build.
  Git ignores all of `decks/`.
- The build writes `decks/<deck UUID>/` in the Polyglot format (`docs/architecture.md`, "Format").

## 9. The build

The build is a script in `decks/sources/<language>/`, run with `uv run`. It has a pure core and a
thin shell.

The content:

- One file holds the whole deck, in order: lessons, word rows and sentence rows, as typed items
  (one type for each kind of row).
- Each row has a stable key. The row UUID is the UUID v5 of the key, with the deck UUID as the
  namespace. So a new build keeps the review progress of each row.
- A key is a label, not the text. Keep it when the text changes, or the progress is lost. Never use
  the key of a removed row for another row, because the new row gets the old progress.
- The hash in the name of a recording comes from the audio file, not from the text. Otherwise, a
  new recording of the same text never reaches the phones.
- A word row lists the inflected forms that it introduces, so a sentence can use them.

The checks run before the build writes anything. `--check` runs the checks only. A failure of
check 1 stops the build. Checks 2 and 3 list what they find, and Claude resolves each item.

1. Each token of a sentence is known, except at most one grammar word, which the note of the
   sentence introduces (section 6). A token is known when an earlier word row or grammar note
   introduced it. The tokenizer removes punctuation and lowercases, and it ignores names and
   digits.
2. Each word form occurs in the reference corpus. The check lists the other forms (section 3).
3. Each word row is used in at least one sentence. The check lists the other words.

The audio:

- There is one recording for each distinct foreign text.
- The cache key of a recording is a hash of the voice and the text. A changed text or voice gets
  a new recording, so a new file name and a new URL.
- The build keeps the recordings in a local cache, and it synthesizes only the missing ones.
- The build converts each recording to the format of Polyglot (AAC, about 32 kbit/s mono).

## Lessons learned

- Tatoeba has very few sentences for a small language (75 for Sinhala). Look for public-domain
  courses of the US government (FSI, Peace Corps) on ERIC: `https://api.ies.ed.gov/eric/` finds
  them by title, and `https://files.eric.ed.gov/fulltext/<ERIC id>.pdf` serves the PDF.
- Old course PDFs are often scans with no text. Render the pages with
  `uv run --with pymupdf` and read the images.
- To transcribe a scanned course, give parallel agents one page range each. Each agent must write
  its scripts and output under names that include its range, because two agents that share one
  helper script write into each other's files.
- A transcribed course book gives few of the sentences that the method needs (11 of 178 for
  Sinhala). The corpus checks words, not whole sentences. For a language where Claude is weaker
  than in English, plan a review of the sentences by a native speaker.
- An online dictionary (for Sinhala: maduraonline.com, Wiktionary, the Wikivoyage phrasebook)
  confirms the words that the corpus lacks. The check found Claude's errors in about 1 word of 5
  among the rare words. Record the source of each word in the content.
- Write the spoken form of each noun, not the written one: for Sinhala, `කාමරේ` and not `කාමරය`.
  A course of the spoken language shows both.
- Azure Speech refuses 8 parallel requests with 429. Use 2, and wait for `Retry-After`.
- A language can have no good text-to-speech voice. For Sinhala, Azure Speech and ElevenLabs say
  basic words wrong (`තේ`, "té", sounds like "tou" at Azure). Test the voices before you write the
  content.
- If no voice passes the test, the deck has no audio. A respelling for speakers of the native
  language then gives the sounds, made by a pure function from the script.

## Sources

1. The Open University, vocabulary frequency bands —
   https://www.open.edu/openlearn/mod/oucontent/view.php?id=68254&section=3
2. Nation, How large a vocabulary is needed for reading and listening? (2006) —
   https://www.wgtn.ac.nz/__data/assets/pdf_file/0018/1626120/2006-How-large-a-vocab.pdf
3. Tinkham, The effect of semantic and thematic clustering (1997) —
   https://boch.sciencegate.app/works/W2038339147
4. Effects of massing and spacing on the learning of semantically related and unrelated words,
   SSLA — https://www.cambridge.org/core/product/F58BA8D70385603B9C42E408BFCB8A10
5. Hammond, thesis on formulaic language and L2 syntax (2024) —
   https://etheses.whiterose.ac.uk/id/eprint/36346/1/Thesis_HAMMOND_2024.pdf
6. Teachability Hypothesis, Wikipedia — https://en.wikipedia.org/wiki/Teachability_Hypothesis
7. Pienemann and Lenzing, Processability Theory (2025) —
   https://www.cambridge.org/core/product/identifier/9781009375931/type/ELEMENT
8. New et al., The use of film subtitles to estimate word frequencies —
   https://hal.archives-ouvertes.fr/hal-02327556
