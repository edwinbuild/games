import { useEffect, useRef, useState } from 'react'
import { getGame } from './registry'
import { bitsOf, boatSide, cross, dailyLevel, fits, hasRower, hintFrom, isDone, LEVELS, nameOf, namesOf, solve, startOf, type Broken, type Level, type State } from './river-crossing/river'
import { dateKey } from '../shell/daily'
import { load } from '../shell/storage'
import { feel } from '../shell/feel'
import { PuzzleGame, type BoardProps } from '../shell/puzzle/PuzzleGame'
import { MovesLine, PuzzleControls, useHistory } from '../shell/puzzle/board'
import './river-crossing.css'

const game = getGame('river-crossing')
const TEAM = ['#d9503f', '#3f7fd9', '#3aa35b', '#d9a23f', '#9a5fd0', '#f4f1e8']
const SAIL = 720
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Where each bank's characters stand: slot i of n, as percentages of the scene. */
function slot(i: number, n: number, far: boolean) {
  const per = n <= 5 ? n : Math.ceil(n / 2)
  const rows = Math.ceil(n / per)
  const col = i % per, row = Math.floor(i / per)
  const x = 3 + ((col + 0.5) / per) * 84
  const y = far ? 3 + ((row + 0.5) / rows) * 24 : 73 + ((row + 0.5) / rows) * 24
  return { x, y }
}

type Trouble = { group: number; broken: Broken; phase: 'go' | 'show' | 'back' }

function Board({ level, runKey, onSolved, hint }: BoardProps<Level>) {
  const l = level
  const n = l.chars.length
  // Places on the banks go by kind (all the knights in a row, their squires under them).
  const order = l.chars.map((c, i) => [c.kind ?? '', i] as const).sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : l.chars.findIndex((c) => (c.kind ?? '') === a[0]) - l.chars.findIndex((c) => (c.kind ?? '') === b[0]))).map(([, i]) => i)
  const h = useHistory<State>(runKey, startOf)
  const s = h.state
  const won = isDone(l, s)
  const [load_, setLoad] = useState<number[]>([])
  const [sail, setSail] = useState<number>(0) // who just crossed, still in the boat
  const [trouble, setTrouble] = useState<Trouble | null>(null)
  const [say, setSay] = useState('')
  const [tip, setTip] = useState(0)
  const reported = useRef(won)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const later = (f: () => void, ms: number) => { timers.current.push(window.setTimeout(f, reduced() ? Math.min(ms, 250) : ms)) }
  // Test mode only: the solver's crossings from the start, for the end-to-end test to follow.
  const [solution] = useState(() => (load<boolean>('test-solutions', false) && h.moves === 0 ? JSON.stringify((solve(l)?.path ?? []).map((g) => l.chars.flatMap((_, i) => (g & (1 << i) ? [i] : [])))) : undefined))
  const busy = sail !== 0 || trouble != null
  const group = load_.reduce((a, i) => a | (1 << i), 0)
  const night = l.torch != null
  const someCantRow = l.chars.some((c) => c.row === false)

  function tap(i: number) {
    if (won || busy) return
    setTip(0)
    if (load_.includes(i)) { setLoad(load_.filter((x) => x !== i)); setSay(''); feel.tap(); return }
    if (!(boatSide(l, s) & (1 << i))) { setSay(`The ${night ? 'torch' : 'boat'} is on the other side.`); feel.bad(); return }
    const next = group | (1 << i)
    if (!fits(l, next)) {
      setSay(bitsOf(next) > l.seats ? `Only ${l.seats} fit${night ? ' on the bridge at once' : ' in the boat'}.` : `Too heavy: the boat holds ${l.load === 2 ? 'one grown-up or soldier, or two children' : `a load of ${l.load}`}.`)
      feel.bad()
      return
    }
    setLoad([...load_, i])
    setSay('')
    feel.tap()
  }

  function go() {
    if (won || busy) return
    if (!group) { setSay(`Tap who should ${night ? 'walk' : 'go'} first.`); feel.bad(); return }
    if (!hasRower(l, group)) { setSay(`Someone who can ${night ? 'carry the torch' : 'row'} must be aboard.`); feel.bad(); return }
    setTip(0)
    const r = cross(l, s, group)
    if (!r.ok) {
      feel.click()
      setSay('')
      setTrouble({ group, broken: r.broken, phase: 'go' })
      later(() => { setTrouble((t) => t && { ...t, phase: 'show' }); setSay(r.broken.say); feel.bad() }, SAIL)
      later(() => setTrouble((t) => t && { ...t, phase: 'back' }), SAIL + 1500)
      later(() => setTrouble(null), SAIL * 2 + 1500)
      return
    }
    feel.click()
    setSay('')
    h.push(r.s)
    setLoad([])
    setSail(group)
    later(() => setSail(0), SAIL)
    if (isDone(l, r.s) && !reported.current) {
      reported.current = true
      later(() => feel.success(), SAIL)
      later(() => onSolved(h.moves + 1), SAIL + 500)
    }
  }

  // Where things are drawn. The boat sits by the bank it's at (or, in trouble, heads over and back).
  const sideFar = trouble ? (trouble.phase === 'back' ? s.b === 1 : s.b === 0) : s.b === 1
  const midway = trouble && trouble.broken.where === 'boat' && trouble.phase !== 'back'
  const boatY = midway ? 50 : sideFar ? 38 : 62
  const inBoat = trouble ? trouble.group : sail || group
  const seats = l.seats
  const seatOrder = trouble || sail ? l.chars.map((_, i) => i).filter((i) => inBoat & (1 << i)) : load_
  const farCount = l.chars.filter((_, i) => s.m & (1 << i)).length
  const pos = (i: number) => {
    const k = seatOrder.indexOf(i)
    if (k >= 0) return { x: 45 + (k - (seats - 1) / 2) * 15, y: boatY - 3, boat: true }
    // Each bank keeps everyone's own place, so nobody shuffles when someone leaves.
    return { ...slot(order.indexOf(i), n, !!(s.m & (1 << i))), boat: false }
  }
  const who = trouble?.phase === 'show' ? trouble.broken.who : 0
  const bubbleAt = who ? (() => {
    const ps = l.chars.map((_, i) => i).filter((i) => who & (1 << i)).map(pos)
    return { x: ps.reduce((a, p) => a + p.x, 0) / ps.length, y: Math.min(...ps.map((p) => p.y)) - 9 }
  })() : null
  const where = (i: number) => (load_.includes(i) ? 'in the boat' : s.m & (1 << i) ? 'on the far bank' : 'on the near bank')
  const crew = group ? namesOf(l, group) : ''
  const minutesLeft = l.torch != null ? l.torch - s.t : 0

  return (
    <>
      <p className="small center rc-story">{l.story}{someCantRow && !night ? ' Only those with an oar badge can row.' : ''}</p>
      <div className="rc-wrap">
        <div
          className={`rc-scene${night ? ' is-night' : ''}${won ? ' is-won' : ''}`}
          role="group"
          aria-label={`${night ? 'A bridge over a river at night' : 'A river with a boat'}. ${farCount} of ${n} across. The ${night ? 'torch' : 'boat'} is on the ${s.b ? 'far' : 'near'} side.`}
          data-state={`${s.m},${s.b},${s.t}`}
          data-busy={busy ? '' : undefined}
          data-solution={solution}
        >
          <div className="rc-bank rc-bank--far" aria-hidden="true"><span className="rc-label">Far bank</span></div>
          <div className="rc-water" aria-hidden="true" />
          <div className="rc-bank rc-bank--near" aria-hidden="true"><span className="rc-label">Near bank</span></div>
          {night && <div className="rc-bridge" aria-hidden="true" />}
          <button
            type="button"
            className={`rc-boat${night ? ' rc-boat--torch' : ''}${trouble?.phase === 'show' && (midway || night) ? ' is-out' : ''}`}
            style={{ top: `${boatY}%`, width: `${seats * 15 + 8}cqw`, ['--rc-sail' as string]: `${SAIL}ms` }}
            onClick={go}
            disabled={won}
            aria-label={group ? `${night ? 'Walk across' : 'Row across'} with ${crew}` : `${night ? 'Torch' : 'Boat'}: tap people to put them ${night ? 'on the bridge' : 'in the boat'} first`}
          >
            <span className="rc-hull" aria-hidden="true">{night && <span className="rc-flame">🔥</span>}</span>
          </button>
          {l.chars.map((c, i) => {
            const p = pos(i)
            const rows = c.row !== false
            return (
              <button
                key={c.id}
                type="button"
                className={`rc-ch${p.boat ? ' is-aboard' : ''}${who & (1 << i) ? ' is-bad' : ''}${tip & (1 << i) ? ' is-tip' : ''}`}
                style={{ left: `${p.x}%`, top: `${p.y}%`, ['--rc-team' as string]: c.team != null ? TEAM[c.team] : 'transparent', ['--rc-sail' as string]: `${SAIL}ms` }}
                onClick={() => tap(i)}
                disabled={won}
                aria-label={`${c.name[0].toUpperCase()}${c.name.slice(1)}${someCantRow ? (rows ? ', can row' : ', can’t row') : ''}, ${where(i)}`}
                aria-pressed={load_.includes(i)}
              >
                <span className="rc-face" aria-hidden="true">{c.icon}</span>
                {c.t != null && <span className="rc-badge" aria-hidden="true">{c.t}</span>}
                {c.w != null && c.w > 1 && <span className="rc-badge rc-badge--w" aria-hidden="true">⚖</span>}
                {someCantRow && rows && <span className="rc-oar" aria-hidden="true">🚣</span>}
              </button>
            )
          })}
          {bubbleAt && (
            <span className="rc-bubble" style={{ left: `${bubbleAt.x}%`, top: `${bubbleAt.y}%` }} aria-hidden="true">
              {trouble!.broken.rule ? l.chars.filter((_, i) => who & (1 << i)).map((c) => c.icon).filter((x, k, a) => a.indexOf(x) === k).slice(0, 2).join('❗') : '💨'}
            </span>
          )}
        </div>
      </div>
      <p className="small center rc-say" role="status">{won ? 'Everyone is across!' : say || (tip ? `Hint: send ${namesOf(l, tip)} across.` : '\u00a0')}</p>
      <div className="rc-go">
        <button type="button" className="rc-cross" onClick={go} disabled={won || busy || !group}>
          {night ? 'Walk across' : 'Row across'}{group ? ` (${bitsOf(group)})` : ''}
        </button>
      </div>
      <MovesLine moves={h.moves} par={l.par} unit={['crossing', 'crossings']}>
        {l.torch != null && <> · <span className={minutesLeft < (l.par ?? 0) ? 'rc-low' : undefined}>torch: {minutesLeft} of {l.torch} min left</span></>}
      </MovesLine>
      <PuzzleControls
        onUndo={() => { if (!busy) { h.undo(); setLoad([]); setSay(''); setTip(0) } }}
        onRestart={() => { if (!busy) { h.restart(); setLoad([]); setSay(''); setTip(0) } }}
        canUndo={h.moves > 0}
        done={won}
        hint={hint(() => {
          if (busy) return false
          const g = hintFrom(l, s)
          if (g == null) { setSay(night ? 'The torch can’t last from here: undo a walk.' : 'No way across from here: undo a crossing.'); return }
          setLoad([])
          setTip(g)
          setSay('')
        })}
      />
      {!won && <p className="small muted center" style={{ margin: 0 }}>Tap people to put them {night ? 'on the bridge' : 'in the boat'}, then tap the {night ? 'torch' : 'boat'} or {night ? 'Walk' : 'Row'} across. A crossing that breaks a rule is turned back and doesn’t count.{night ? ' Each walk takes as long as the slower walker.' : ''}</p>}
    </>
  )
}

export default function RiverCrossing() {
  return (
    <PuzzleGame
      game={game}
      levels={LEVELS}
      daily={(day) => dailyLevel(dateKey(day), (day.getDay() + 6) % 7)}
      par={(l) => l.par ?? null}
      name={nameOf}
      unit={['crossing', 'crossings']}
      Board={Board}
    />
  )
}
