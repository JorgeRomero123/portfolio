'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { MAX_CLUE, MAX_NAME, MIN_PLAYERS, type Action, type RoomView } from '@/lib/blend-in/engine';
import { topicById } from '@/lib/blend-in/topics';
import Chameleon from './Chameleon';
import { savedName, useBrowserValue, useRoom } from './client';
import { HowTo } from './Home';
import { errorText, STRINGS, type Strings } from './strings';
import { Button, colorOf, ConfirmLink, DISPLAY, ErrorNote, Field, Heading, Panel } from './ui';

type Round = NonNullable<RoomView['round']>;
type Ctx = {
  view: RoomView;
  t: Strings;
  me: string;
  isHost: boolean;
  nameOf: (id: string | null) => string;
  busy: boolean;
  run: (a: Action) => Promise<boolean>;
};

export default function Room({ code }: { code: string }) {
  const { view, status, send, join } = useRoom(code);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [wasIn, setWasIn] = useState(false);
  const browserLang = useBrowserValue<'en' | 'es'>(() => (navigator.language.startsWith('es') ? 'es' : 'en'), 'en');
  const lang = view?.lang ?? browserLang;
  const t = STRINGS[lang];

  if (view?.you && !wasIn) setWasIn(true);

  async function attempt(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await work();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (status === 'gone') {
    return (
      <div lang={lang} className="space-y-5 pt-10 text-center">
        <Chameleon className="mx-auto w-56" />
        <h1 style={DISPLAY} className="text-4xl font-bold leading-tight">{t.noRoom}</h1>
        <p className="text-xl">{t.noRoomHint}</p>
        <Link href="/blend-in" style={DISPLAY} className="inline-block rounded-lg border-[3px] border-[#1B1B1B] bg-[#E5A23C] px-5 py-3 text-lg font-bold shadow-[4px_4px_0_#1B1B1B]">{t.home}</Link>
      </div>
    );
  }
  if (!view) {
    return <p lang={lang} role="status" className="pt-24 text-center text-xl">{status === 'offline' ? t.reconnecting : t.loading}</p>;
  }

  const nameOf = (id: string | null) => view.players.find((p) => p.id === id)?.name ?? '—';
  const errorNote = <ErrorNote>{error && errorText(t, error)}</ErrorNote>;

  if (!view.you) {
    return (
      <div lang={lang} className="space-y-6">
        <JoinForm t={t} title={t.joinTitle(nameOf(view.host))} note={wasIn ? t.removed : view.phase !== 'lobby' && view.phase !== 'reveal' ? t.joinMidway : ''} busy={busy} onJoin={(n) => attempt(() => join(n))} />
        {errorNote}
        <HowTo t={t} />
      </div>
    );
  }

  const ctx: Ctx = { view, t, me: view.you.id, isHost: view.host === view.you.id, nameOf, busy, run: (a) => attempt(() => send(a)) };
  return (
    <div lang={lang} className="space-y-6">
      <div className="flex items-baseline justify-between gap-3">
        <span style={DISPLAY} className="text-2xl font-bold">Blend In</span>
        <span className="text-base">
          {view.round && <>{t.round} {view.round.number} · </>}
          <span className="font-[family-name:var(--font-jetbrains-mono)] font-bold">{view.code}</span>
        </span>
      </div>
      {status === 'offline' && <p role="status" className="rounded border-2 border-[#1B1B1B] bg-[#E5A23C] px-3 py-1 text-center text-lg">{t.reconnecting}</p>}
      {view.round ? <Playing key={view.round.number} {...ctx} round={view.round} errorNote={errorNote} /> : <Lobby {...ctx} errorNote={errorNote} />}
      <div className="pt-4 text-center">
        <ConfirmLink sure={t.sure} onConfirm={() => ctx.run({ type: 'remove', player: ctx.me })}>{t.leave}</ConfirmLink>
      </div>
    </div>
  );
}

function JoinForm({ t, title, note, busy, onJoin }: { t: Strings; title: string; note: string; busy: boolean; onJoin: (name: string) => void }) {
  const saved = useBrowserValue(savedName, '');
  const [typed, setTyped] = useState<string | null>(null);
  const name = typed ?? saved;
  return (
    <>
      <header className="text-center">
        <Chameleon className="mx-auto w-full max-w-[240px]" />
        <h1 style={DISPLAY} className="text-balance text-4xl font-bold leading-tight">{title}</h1>
        <p className="mt-2 text-balance text-xl leading-snug">{t.tagline}</p>
      </header>
      <Panel className="bg-[#F0C49B]">
        <form className="space-y-4" onSubmit={(e: FormEvent) => { e.preventDefault(); onJoin(name.trim()); }}>
          <Field label={t.yourName} value={name} maxLength={MAX_NAME} onChange={(e) => setTyped(e.target.value)} />
          <Button type="submit" tone="main" className="w-full" disabled={busy || !name.trim()}>{busy ? t.joining : t.join}</Button>
          {note && <p className="text-lg leading-snug">{note}</p>}
        </form>
      </Panel>
    </>
  );
}

function Invite({ t }: { t: Strings }) {
  const [copied, setCopied] = useState(false);
  const canShare = useBrowserValue<'yes' | 'no'>(() => (typeof navigator.share === 'function' ? 'yes' : 'no'), 'no') === 'yes';
  const link = useBrowserValue(() => window.location.origin + window.location.pathname, '');
  return (
    <Panel className="bg-[#F0C49B]">
      <Heading>{t.invite}</Heading>
      <p className="mt-2 select-all break-all rounded border-2 border-dashed border-[#1B1B1B] bg-[#FFFAF2] px-3 py-2 font-[family-name:var(--font-jetbrains-mono)] text-sm">{link}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        {canShare && (
          <Button tone="main" onClick={() => navigator.share({ text: t.shareText, url: link }).catch(() => {})}>{t.share}</Button>
        )}
        <Button
          tone={canShare ? 'plain' : 'main'}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              /* blocked: the link above can be selected by hand */
            }
          }}
        >
          <span aria-live="polite">{copied ? t.copied : t.copy}</span>
        </Button>
      </div>
    </Panel>
  );
}

function PlayerList({ view, t, me, isHost, run, title, score }: Ctx & { title: string; score?: boolean }) {
  const list = view.players.map((p, i) => ({ ...p, color: colorOf(i) }));
  if (score) list.sort((a, b) => b.score - a.score);
  return (
    <section>
      <Heading>{title}</Heading>
      <ul className="mt-3 space-y-2">
        {list.map((p) => (
          <li key={p.id} className="flex min-h-12 items-center gap-2 rounded-lg border-[3px] border-[#1B1B1B] px-3 text-xl" style={{ background: p.color }}>
            <span className="min-w-0 flex-1 truncate font-semibold">
              {p.name}
              {(p.id === me || p.id === view.host) && (
                <span className="ml-2 text-base font-normal">
                  ({[p.id === me && t.you, p.id === view.host && t.host].filter(Boolean).join(', ')})
                </span>
              )}
            </span>
            {isHost && p.id !== me && (
              <ConfirmLink label={t.remove(p.name)} sure={t.sure} onConfirm={() => run({ type: 'remove', player: p.id })}>✕</ConfirmLink>
            )}
            {score && <span style={DISPLAY} className="text-2xl font-bold tabular-nums">{p.score}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function StartButton({ view, t, isHost, nameOf, busy, run }: Ctx) {
  const missing = MIN_PLAYERS - view.players.length;
  const again = view.phase === 'reveal';
  if (!isHost) return <p className="text-center text-xl italic">{(again ? t.waitHostNext : t.waitHost)(nameOf(view.host))}</p>;
  return (
    <Button tone="loud" className="w-full py-3 text-2xl" disabled={busy || missing > 0} onClick={() => run({ type: 'start' })}>
      {missing > 0 ? t.needMore(missing) : again ? t.nextRound : t.start}
    </Button>
  );
}

function Lobby({ errorNote, ...ctx }: Ctx & { errorNote: React.ReactNode }) {
  const { view, t } = ctx;
  return (
    <>
      {view.notice && <p role="status" className="text-xl font-semibold">{t[view.notice]}</p>}
      <Invite t={t} />
      <PlayerList {...ctx} title={`${t.players} (${view.players.length})`} score={view.players.some((p) => p.score > 0)} />
      <StartButton {...ctx} />
      {errorNote}
      <HowTo t={t} />
    </>
  );
}

function Playing({ round, errorNote, ...ctx }: Ctx & { round: Round; errorNote: React.ReactNode }) {
  const { view, t, busy, run, nameOf } = ctx;
  const [peeking, setPeeking] = useState(false);
  const [guess, setGuess] = useState<number | null>(null);
  const topic = topicById(round.topic)!;
  const words = topic.words[view.lang];
  const role = view.you!.role;
  const guessing = view.phase === 'guess' && role === 'chameleon';
  const over = view.phase === 'reveal';
  // The word is only marked while its card is face up, so a glance at the screen gives nothing away.
  const marked = over || peeking ? round.secret : null;

  return (
    <>
      {over && <Result {...ctx} round={round} words={words} />}
      {over && <StartButton {...ctx} />}
      {over && errorNote}

      {!over && (role === 'waiting' ? (
        <p className="text-center text-xl italic">{t.waiting}</p>
      ) : (
        <button
          type="button"
          aria-expanded={peeking}
          onClick={() => setPeeking((p) => !p)}
          className={`flex min-h-32 w-full flex-col items-center justify-center rounded-xl border-[3px] border-[#1B1B1B] p-4 text-center shadow-[5px_5px_0_#1B1B1B] ${peeking ? 'bg-[#FFFAF2]' : 'bg-[#6C7DE0]'}`}
          style={peeking ? undefined : { backgroundImage: 'radial-gradient(#1B1B1B55 1.5px, transparent 1.7px)', backgroundSize: '9px 9px' }}
        >
          {peeking ? (
            <>
              <span className="text-lg">{role === 'chameleon' ? t.youAre : t.secretIs}</span>
              <span style={DISPLAY} className="text-4xl font-bold leading-tight">{role === 'chameleon' ? t.chameleon : words[round.secret!]}</span>
              <span className="mt-1 text-base">{role === 'chameleon' ? t.chameleonHint : t.hide}</span>
            </>
          ) : (
            <span className="rounded-lg border-2 border-[#1B1B1B] bg-[#FFFAF2] px-4 py-2">
              <span style={DISPLAY} className="block text-2xl font-bold">{t.peek}</span>
              <span className="text-base">{t.peekHint}</span>
            </span>
          )}
        </button>
      ))}

      {view.phase === 'clues' && <ClueTurn {...ctx} round={round} />}
      {view.phase === 'vote' && <Vote {...ctx} round={round} />}
      {view.phase === 'guess' && (
        <p role="status" style={DISPLAY} className="text-balance text-center text-2xl font-bold leading-tight">
          {guessing ? t.caughtYou : t.caughtOther(nameOf(round.chameleon))}
        </p>
      )}

      {view.phase !== 'vote' && <Clues {...ctx} round={round} />}

      <section>
        <Heading>{topic.name[view.lang]}</Heading>
        <ul className="mt-3 grid grid-cols-4 gap-1.5">
          {words.map((w, i) => {
            const style = `flex min-h-16 w-full items-center justify-center rounded-md border-2 border-[#1B1B1B] p-1 text-center text-[13px] font-semibold leading-tight hyphens-auto [overflow-wrap:anywhere] sm:text-base ${
              i === marked ? 'bg-[#8FC593]' : i === guess || (over && i === round.guess) ? 'bg-[#D98580]' : 'bg-[#FFFAF2]'
            }`;
            return (
              <li key={w} className="flex">
                {guessing ? <button type="button" aria-pressed={i === guess} className={style} onClick={() => setGuess(i)}>{w}</button> : <span className={style}>{w}</span>}
              </li>
            );
          })}
        </ul>
        {guessing && guess !== null && (
          <Button tone="main" className="mt-4 w-full" disabled={busy} onClick={() => run({ type: 'guess', word: guess })}>{t.confirmGuess(words[guess])}</Button>
        )}
      </section>

      {!over && errorNote}
      {over ? (
        <>
          <PlayerList {...ctx} title={t.score} score />
          <Invite t={t} />
        </>
      ) : (
        ctx.isHost && <PlayerList {...ctx} title={t.players} />
      )}
    </>
  );
}

function ClueTurn({ round, t, me, isHost, nameOf, busy, run }: Ctx & { round: Round }) {
  const [text, setText] = useState('');
  if (round.turn === me) {
    return (
      <Panel className="bg-[#E5A23C]">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run({ type: 'clue', text }); }}>
          <Field label={t.yourTurn} placeholder={t.cluePlaceholder} value={text} maxLength={MAX_CLUE} onChange={(e) => setText(e.target.value)} />
          <Button type="submit" className="w-full" disabled={busy || !text.trim()}>{t.send}</Button>
        </form>
      </Panel>
    );
  }
  const name = nameOf(round.turn);
  return (
    <div className="text-center">
      <p role="status" className="text-xl italic">{t.turnOf(name)}</p>
      {isHost && <ConfirmLink sure={t.sure} onConfirm={() => run({ type: 'skip', player: round.turn! })}>{t.skip(name)}</ConfirmLink>}
    </div>
  );
}

function clueText(round: Round, id: string, t: Strings) {
  if (!(id in round.clues)) return '…';
  return round.clues[id] ?? t.skipped;
}

function Clues({ round, view, t, nameOf }: Ctx & { round: Round }) {
  return (
    <section>
      <Heading>{t.clues}</Heading>
      <ul className="mt-3 space-y-1.5">
        {round.order.filter((id) => view.players.some((p) => p.id === id)).map((id) => (
          <li key={id} className="flex items-center gap-3 text-xl">
            <span className="w-28 shrink-0 truncate rounded border-2 border-[#1B1B1B] px-2 py-0.5 text-lg" style={{ background: colorOf(view.players.findIndex((p) => p.id === id)) }}>{nameOf(id)}</span>
            <span className={`min-w-0 [overflow-wrap:anywhere] ${round.clues[id] ? 'font-semibold' : 'italic'}`}>{clueText(round, id, t)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Vote({ round, view, t, me, isHost, nameOf, busy, run }: Ctx & { round: Round }) {
  const canVote = view.you!.role !== 'waiting';
  return (
    <section>
      <Heading>{t.voteTitle}</Heading>
      <p className="mt-1 text-lg leading-snug">{canVote ? t.voteHint : t.voteWatch}</p>
      <ul className="mt-3 space-y-2">
        {round.order.map((id) => {
          const mine = round.yourVote === id;
          return (
            <li key={id}>
              <button
                type="button"
                aria-pressed={mine}
                disabled={!canVote || id === me || busy}
                onClick={() => run({ type: 'vote', player: id })}
                className={`flex min-h-14 w-full items-center gap-3 rounded-lg border-[3px] border-[#1B1B1B] px-3 text-left text-xl ${mine ? 'shadow-[inset_0_0_0_3px_#1B1B1B]' : 'enabled:shadow-[3px_3px_0_#1B1B1B]'}`}
                style={{ background: colorOf(view.players.findIndex((p) => p.id === id)) }}
              >
                <span className="min-w-0 flex-1 truncate">
                  {nameOf(id)}{id === me && ` (${t.you})`}
                  {mine && <span className="ml-2 text-base italic">{t.yourVote}</span>}
                </span>
                <strong className="max-w-[55%] text-right leading-tight [overflow-wrap:anywhere]">{clueText(round, id, t)}</strong>
              </button>
            </li>
          );
        })}
      </ul>
      <p role="status" className="mt-3 text-lg">{t.votedCount(round.voted.length, round.order.length)}</p>
      {isHost && round.voted.length > 0 && <ConfirmLink sure={t.sure} onConfirm={() => run({ type: 'close_vote' })}>{t.closeVote}</ConfirmLink>}
    </section>
  );
}

function Result({ round, t, nameOf, words }: Ctx & { round: Round; words: string[] }) {
  const outcome = round.outcome!;
  return (
    <Panel className={outcome === 'caught' ? 'bg-[#8FC593]' : 'bg-[#D98580]'}>
      <div className="text-center">
        <Chameleon className="mx-auto w-44" />
        <h1 style={DISPLAY} className="text-balance text-4xl font-bold leading-none">{t[outcome]}</h1>
        <p className="mt-2 text-2xl">{t.itWas(nameOf(round.chameleon))}</p>
        {outcome === 'escaped' && <p className="text-lg">{round.accused ? t.wrongly(nameOf(round.accused)) : t.tie}</p>}
        <p className="mt-3 text-xl">{t.theWord} <strong>{words[round.secret!]}</strong></p>
        {outcome === 'caught' && round.guess !== null && <p className="text-lg">{t.theirGuess}: {words[round.guess]}</p>}
      </div>
      <ul className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 border-t-2 border-[#1B1B1B] pt-3 text-lg">
        {Object.entries(round.votes ?? {}).map(([from, to]) => <li key={from}>{nameOf(from)} → {nameOf(to)}</li>)}
      </ul>
    </Panel>
  );
}
