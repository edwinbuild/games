// The frame every puzzle in the Puzzles section shares: today's puzzle (the same for everyone, on
// the daily board) and a numbered pack of levels with stars. A puzzle supplies its levels, how to
// make the daily, the fewest moves for each (when it's known), and a Board that plays one of them.
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import type { GameMeta } from '../../games/registry'
import { readChallenge } from '../challenge'
import { dailyDayFor, dateKey, puzzleLabel } from '../daily'
import { feel } from '../feel'
import { HintButton, hintUsed } from '../Hint'
import { count } from '../plural'
import { ResultCard } from '../ResultCard'
import { saveRun, useRunState } from '../session'
import { getStats, loadToday, recordDaily, saveToday } from '../stats'
import { track } from '../track'
import { Burst, Button, Segmented } from '../../ui/components'
import { loadProgress, nextLevel, recordLevel, starsFor, totalStars, unlockedUpTo, type Progress } from './levels'
import './kit.css'

export type BoardProps<L> = {
  level: L
  /** A key for this play-through's saved state (useHistory / useRunState): a refresh carries on. */
  runKey: string
  /** Call once when the puzzle is solved, with the moves it took. */
  onSolved: (moves: number) => void
  /** Renders the hint key; `onHint` shows a hint and returns false when there's nothing to show. */
  hint: (onHint: () => boolean | void) => ReactNode
  /** Today's puzzle (true) or a level (false). */
  daily: boolean
}

export type PuzzleDef<L> = {
  game: GameMeta
  levels: L[]
  daily: (day: Date) => L
  /** The fewest moves that solve it, or null when moves aren't counted (then time is the score). */
  par: (l: L) => number | null
  /** One move and many, e.g. ['move', 'moves']. */
  unit?: [string, string]
  /** A level's name, if it has one (a classic layout). */
  name?: (l: L) => string | undefined
  Board: ComponentType<BoardProps<L>>
}

type View = 'daily' | 'levels' | `L${number}`

export function PuzzleGame<L>(def: PuzzleDef<L>) {
  const { game } = def
  const { day, oneOff } = dailyDayFor(readChallenge(game.slug)?.s)
  const [view, setView] = useRunState<View>(`${game.slug}:view`, 'daily')
  const [progress, setProgress] = useState<Progress>(() => loadProgress(game.slug))
  const shown: View = oneOff ? 'daily' : view
  const playing = shown.startsWith('L') ? Number(shown.slice(1)) : null
  function go(v: View) {
    setView(v)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  return (
    <>
      {!oneOff && (
        <div className="pz-tabs">
          <Segmented
            label="Puzzle"
            value={shown === 'daily' ? 'daily' : 'levels'}
            onChange={(v) => go(v === 'daily' ? 'daily' : 'levels')}
            options={[{ value: 'daily', label: 'Today' }, { value: 'levels', label: `Levels · ★ ${totalStars(progress)}` }]}
          />
        </div>
      )}
      {shown === 'daily' && <Daily def={def} day={day} oneOff={oneOff} onLevels={() => go('levels')} />}
      {shown === 'levels' && <LevelList def={def} progress={progress} onPlay={(n) => go(`L${n}`)} />}
      {playing != null && (
        <LevelPlay
          key={playing}
          def={def}
          n={playing}
          progress={progress}
          onStars={(s) => setProgress(recordLevel(game.slug, playing, s))}
          onGo={go}
        />
      )}
    </>
  )
}

const unitOf = <L,>(def: PuzzleDef<L>, n: number) => {
  const [one, many] = def.unit ?? ['move', 'moves']
  return count(n, one, many)
}
const secs = (s: number) => (s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`)
const starText = (s: number) => '★'.repeat(s) + '☆'.repeat(3 - s)

/** Today's puzzle: play, then the result ticket. Tries are kept for the day; the best counts. */
function Daily<L>({ def, day, oneOff, onLevels }: { def: PuzzleDef<L>; day: Date; oneOff: boolean; onLevels: () => void }) {
  const { game } = def
  const seed = dateKey(day)
  const level = useMemoOnce(() => def.daily(day), seed)
  const par = def.par(level)
  const [tries, setTries] = useState<number[]>(() => (oneOff ? [] : loadToday(game.slug, [] as number[])))
  const attempt = `${game.slug}:${seed}:${oneOff ? 'once' : tries.length}`
  const [start] = useRunState<number>(`${attempt}:t0`, () => Date.now())
  const [solved, setSolved] = useState<number | null>(null)
  const [done, setDone] = useState(tries.length > 0)
  const [fresh, setFresh] = useState(false)
  const [nonce, setNonce] = useState(0)

  function onSolved(moves: number) {
    const score = par == null ? Math.max(1, Math.round((Date.now() - start) / 1000)) : moves
    const all = [...tries, score]
    if (!oneOff) {
      saveToday(game.slug, all)
      const best = Math.min(...all)
      recordDaily(game.slug, best, new Date(), par == null ? secs(best) : unitOf(def, best), true)
    }
    setSolved(score)
    setFresh(true)
    feel.done()
  }
  function seeResult() {
    setTries((t) => [...t, solved!])
    setSolved(null)
    setDone(true)
  }
  function again() {
    setDone(false)
    setNonce((x) => x + 1)
  }

  if (done && tries.length && solved == null) {
    const best = Math.min(...tries)
    const text = par == null ? secs(best) : unitOf(def, best)
    const stats = getStats(game.slug)
    const name = def.name?.(level)
    const stars = par == null ? 0 : starsFor(best, par, false)
    return (
      <ResultCard
        game={game}
        headline={`Solved in ${text}`}
        detail={<>{name ? `${name} · ` : ''}{par != null ? `fewest possible ${par}${best === par ? ' · perfect' : ''} · ` : ''}best of {count(tries.length, 'try', 'tries')}{!oneOff && stats.streak > 1 ? ` · ${stats.streak} day streak` : ''}</>}
        shareText={`${game.emoji} ${game.title} ${puzzleLabel(day)}\nSolved in ${text}${par != null ? ` (fewest possible ${par})` : ''}${stars ? `\n${'⭐'.repeat(stars)}` : ''}`}
        finishData={{ score: best, tries: tries.length, ...(par != null ? { par } : {}) }}
        trackFinish={fresh}
        challenge={{ seed, score: best, text, lowerIsBetter: true }}
        hinted={!oneOff && hintUsed(game.slug)}
        onReplay={again}
        replayLabel="Try again"
        extra={!oneOff && <Button variant="secondary" block onClick={onLevels}>Play the levels</Button>}
      />
    )
  }
  return (
    <>
      <p className="small muted pz-line">
        {def.name?.(level) ? <><strong>{def.name(level)}</strong> · </> : null}
        {par != null ? `Fewest possible: ${par}` : 'Your time counts'}{tries.length ? ` · try ${tries.length + 1}` : ''}
      </p>
      <def.Board
        key={`${attempt}:${nonce}`}
        level={level}
        runKey={`${attempt}:${nonce}`}
        onSolved={onSolved}
        daily
        hint={(onHint) => <HintButton game={game.slug} oneOff={oneOff} onHint={onHint} disabled={solved != null} />}
      />
      {solved != null && (
        <div className="pz-after">
          <Burst y="40%" color={game.color} />
          <Button size="lg" block color={game.color} onClick={seeResult} data-primary="click" hint="Space">
            See my result ({par == null ? secs(solved) : unitOf(def, solved)})
          </Button>
        </div>
      )}
    </>
  )
}

/** Runs `make` once per `dep` (the daily puzzle can take a moment to build). */
function useMemoOnce<T>(make: () => T, dep: string): T {
  const ref = useRef<{ dep: string; v: T } | null>(null)
  if (!ref.current || ref.current.dep !== dep) ref.current = { dep, v: make() }
  return ref.current.v
}

function LevelList<L>({ def, progress, onPlay }: { def: PuzzleDef<L>; progress: Progress; onPlay: (n: number) => void }) {
  const n = def.levels.length
  const open = unlockedUpTo(progress, n)
  const next = nextLevel(progress, n)
  const done = Object.keys(progress).length
  return (
    <div className="stack pz-levels">
      <div className="pz-progress" aria-label={`${done} of ${n} levels solved`}>
        <span style={{ width: `${(done / n) * 100}%` }} />
      </div>
      <Button size="lg" block color={def.game.color} onClick={() => onPlay(next)} data-primary="click" hint="Space">
        {done === 0 ? 'Start: level 1' : done >= n ? `Replay level ${next}` : `Continue: level ${next}`}
      </Button>
      <ol className="pz-grid" aria-label="Levels">
        {def.levels.map((l, i) => {
          const k = i + 1
          const s = progress[k] ?? 0
          const locked = k > open
          const name = def.name?.(l)
          return (
            <li key={k}>
              <button
                type="button"
                className={`pz-level${s ? ' is-done' : ''}${k === next ? ' is-next' : ''}`}
                disabled={locked}
                onClick={() => onPlay(k)}
                title={name}
                aria-label={`Level ${k}${name ? `, ${name}` : ''}${locked ? ', locked' : s ? `, ${s} of 3 stars` : ''}`}
              >
                <span className="pz-level-n">{locked ? '🔒' : k}</span>
                <span className="pz-level-s" aria-hidden="true">{s ? starText(s) : '\u00a0'}</span>
              </button>
            </li>
          )
        })}
      </ol>
      <p className="small muted center" style={{ margin: 0 }}>Finish a level to open more: you can always play three ahead. Three stars means the fewest moves without a hint.</p>
    </div>
  )
}

function LevelPlay<L>({ def, n, progress, onStars, onGo }: { def: PuzzleDef<L>; n: number; progress: Progress; onStars: (s: number) => void; onGo: (v: View) => void }) {
  const level = def.levels[n - 1]
  const par = def.par(level)
  const [nonce, setNonce] = useRunState<number>(`${def.game.slug}:L${n}:nonce`, 0)
  const runKey = `${def.game.slug}:L${n}:${nonce}`
  const [hinted, setHinted] = useRunState<boolean>(`${runKey}:hinted`, false)
  const [result, setResult] = useState<{ moves: number; stars: number } | null>(null)
  const count_ = def.levels.length
  const name = def.name?.(level)
  useEffect(() => { track('start', def.game.slug, { level: n }) }, [def.game.slug, n])

  function onSolved(moves: number) {
    const stars = starsFor(moves, par, hinted)
    setResult({ moves, stars })
    onStars(stars)
    // Coming back to this level later starts it afresh (this run stays on screen until then).
    saveRun(`${def.game.slug}:L${n}:nonce`, nonce + 1)
    feel.done()
    track('finish', def.game.slug, { level: n, stars })
  }
  function replay() {
    setResult(null)
    setNonce(nonce + 1)
  }
  return (
    <>
      <div className="between pz-line">
        <Button variant="ghost" onClick={() => onGo('levels')}>← Levels</Button>
        <span className="small muted">Level {n} of {count_}{name ? ` · ${name}` : ''}{par != null ? ` · fewest ${par}` : ''}{progress[n] ? ` · best ${starText(progress[n])}` : ''}</span>
      </div>
      <def.Board
        key={runKey}
        level={level}
        runKey={runKey}
        onSolved={onSolved}
        daily={false}
        hint={(onHint) => (
          <Button variant="secondary" disabled={result != null} onClick={() => { const r = onHint(); if (r !== false) setHinted(true) }}>
            💡 Hint
          </Button>
        )}
      />
      {result && (
        <div className="pz-after pz-win" role="status">
          <Burst y="40%" color={def.game.color} />
          <p className="pz-stars" aria-label={`${result.stars} of 3 stars`}>{starText(result.stars)}</p>
          <p className="small center" style={{ margin: 0 }}>
            {par != null ? `${unitOf(def, result.moves)} · fewest possible ${par}` : 'Solved'}{hinted ? ' · with a hint' : ''}
          </p>
          {n < count_
            ? <Button size="lg" block color={def.game.color} onClick={() => onGo(`L${n + 1}`)} data-primary="click" hint="Space">Next level</Button>
            : <Button size="lg" block color={def.game.color} onClick={() => onGo('levels')} data-primary="click" hint="Space">All levels done! See them</Button>}
          <div className="row" style={{ justifyContent: 'center' }}>
            <Button variant="ghost" onClick={replay}>Play again</Button>
            <Button variant="ghost" onClick={() => onGo('levels')}>All levels</Button>
          </div>
        </div>
      )}
    </>
  )
}
