import "./screens.css";
import { ActionBar, Button, CloseButton, TopBar } from "./controls.tsx";
import { Forecast } from "./Forecast.tsx";
import { Content, Screen, Section, Title } from "./screens.tsx";
import { Band, BandNumber, Slab } from "./Slab.tsx";
import type { ForecastDay } from "./types.ts";

export interface SessionResult {
  readonly answered: number;
  /** The cards that got a "Forgot" before a "Remembered". */
  readonly forgotten: number;
}

export function SessionDoneScreen({
  deckName,
  result,
  forecast,
  newLeft,
  aheadLeft,
  onClose,
  onMoreNew,
  onReviewAhead,
}: Readonly<{
  deckName: string;
  result: SessionResult;
  forecast: readonly ForecastDay[];
  /** The new cards that the deck has not shown yet. */
  newLeft: number;
  /** The cards that are not due yet and not answered today. */
  aheadLeft: number;
  onClose: () => void;
  onMoreNew: () => void;
  onReviewAhead: () => void;
}>) {
  return (
    <Screen>
      <TopBar>
        <CloseButton label="Back to the decks" onClick={onClose} />
      </TopBar>
      <Content>
        <Title title="Done for today" subtitle={deckName} />
        <ResultSlab result={result} />
        <Section title="Due in the next days">
          <Forecast days={forecast} />
        </Section>
        <KeepGoing
          newLeft={newLeft}
          aheadLeft={aheadLeft}
          onMoreNew={onMoreNew}
          onReviewAhead={onReviewAhead}
        />
      </Content>
      <ActionBar>
        <Button variant="primary" onClick={onClose}>
          Back to the decks
        </Button>
      </ActionBar>
    </Screen>
  );
}

function ResultSlab({ result }: Readonly<{ result: SessionResult }>) {
  return (
    <Slab>
      <Band label="Today" lit>
        <BandNumber
          value={result.answered}
          note={`cards reviewed · ${String(result.forgotten)} needed a second try`}
        />
      </Band>
    </Slab>
  );
}

function KeepGoing({
  newLeft,
  aheadLeft,
  onMoreNew,
  onReviewAhead,
}: Readonly<{
  newLeft: number;
  aheadLeft: number;
  onMoreNew: () => void;
  onReviewAhead: () => void;
}>) {
  return (
    <Section title="Keep going">
      <div className="scr-options">
        <Button variant="secondary" disabled={newLeft === 0} onClick={onMoreNew}>
          {newLeft === 0 ? "No new cards left" : `${String(Math.min(10, newLeft))} more new cards`}
        </Button>
        <Button variant="secondary" disabled={aheadLeft === 0} onClick={onReviewAhead}>
          {aheadLeft === 0
            ? "No cards to review ahead"
            : `Review ${String(Math.min(10, aheadLeft))} cards ahead`}
        </Button>
      </div>
    </Section>
  );
}
