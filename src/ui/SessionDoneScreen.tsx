import type { SessionResult } from "../core/overview.ts";
import "./screens.css";
import { ActionBar, Button, CloseButton, TopBar } from "./controls.tsx";
import { Forecast } from "./Forecast.tsx";
import { Content, Screen, Section, Title } from "./screens.tsx";
import { Band, BandNumber, Slab } from "./Slab.tsx";
import type { ForecastDay } from "./types.ts";

export function SessionDoneScreen({
  deckName,
  result,
  forecast,
  moreNew,
  moreAhead,
  onClose,
  onMoreNew,
  onReviewAhead,
}: Readonly<{
  deckName: string;
  result: SessionResult;
  forecast: readonly ForecastDay[];
  /** The cards that "More new cards" adds. */
  moreNew: number;
  /** The cards that "Review ahead" adds. */
  moreAhead: number;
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
          moreNew={moreNew}
          moreAhead={moreAhead}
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
          value={result.reviewed}
          note={`cards reviewed · ${String(result.forgotten)} needed a second try`}
        />
      </Band>
    </Slab>
  );
}

function KeepGoing({
  moreNew,
  moreAhead,
  onMoreNew,
  onReviewAhead,
}: Readonly<{
  moreNew: number;
  moreAhead: number;
  onMoreNew: () => void;
  onReviewAhead: () => void;
}>) {
  return (
    <Section title="Keep going">
      <div className="scr-options">
        <Button variant="secondary" disabled={moreNew === 0} onClick={onMoreNew}>
          {moreNew === 0 ? "No new cards left" : `${String(moreNew)} more new cards`}
        </Button>
        <Button variant="secondary" disabled={moreAhead === 0} onClick={onReviewAhead}>
          {moreAhead === 0 ? "No cards to review ahead" : `Review ${String(moreAhead)} cards ahead`}
        </Button>
      </div>
    </Section>
  );
}
