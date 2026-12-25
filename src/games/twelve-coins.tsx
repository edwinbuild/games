import { useEffect, useRef, useState } from 'react'
import { getGame } from './registry'
import { another, answer, countOf, dailyLevel, hintFrom, known, LEVELS, possAfter, total, type Level, type Tip, type Weighing } from './twelve-coins/coins'
import { dateKey } from '../shell/daily'
import { load } from '../shell/storage'
import { feel } from '../shell/feel'
import { useRunState } from '../shell/session'
import { PuzzleGame, type BoardProps } from '../shell/puzzle/PuzzleGame'
import { MovesLine, PuzzleControls, useHistory } from '../shell/puzzle/board'
import './twelve-coins.css'

const game = getGame('twelve-coins')
const TILT = 13
const NOTES = ['', 'H?', 'L?', '✓']
const NOTE_NAMES = ['no note', 'maybe heavy', 'maybe light', 'genuine']
type Side = 'left' | 'right'
const same = (a: number[], b: number[]) => a.length === b.length && [...a].sort().every((x, i) => x === [...b].sort()[i])
const tipText = (t: Tip) => (t === 0 ? 'The pans balance.' : t === 1 ? 'The left pan is heavier.' : 'The right pan is heavier.')

function Board({ level, runKey, onSolved, hint }: BoardProps<Level>) {
  const lv = level
  const t = total(lv)
  const label = (i: number) => (i >= lv.n ? 'G' : String(i + 1))
  const coinName = (i: number) => (i >= lv.n ? 'the spare genuine coin' : `coin ${i + 1}`)
  const h = useHistory<Weighing[]>(runKey, () => [])
  const ws = h.state
  const p = possAfter(lv, ws)
  const last = ws.at(-1)
  const [pans, setPans] = useState<{ left: number[]; right: number[] }>(() => (last ? { left: last.left, right: last.right } : { left: [], right: [] }))
  const [side, setSide] = useState<Side>('left')
  const [notes, setNotes] = useRunState<number[]>(`${runKey}:notes`, () => Array(t).fill(0))
  const [fails, setFails] = useRunState<number>(`${runKey}:fails`, 0)
  const [naming, setNaming] = useState(false)
  const [pick, setPick] = useState<number | null>(null)
  const [heavy, setHeavy] = useState<boolean | null>(lv.fake ? lv.fake === 'heavy' : null)
  const [wrong, setWrong] = useState<{ coin: number; heavy: boolean } | null>(null)
  const [won, setWon] = useState<{ coin: number; heavy: boolean } | null>(null)
  const [msg, setMsg] = useState('')
  const [tip, setTip] = useState<{ left: number[]; right: number[] } | null>(null)
  const [drag, setDrag] = useState<{ i: number; dx: number; dy: number } | null>(null)
  const grab = useRef<{ i: number; x: number; y: number; moved: boolean } | null>(null)
  const dragged = useRef({ i: -1, t: 0 })
  const reported = useRef(false)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const testMode = load<boolean>('test-solutions', false)

  const where = (i: number): Side | null => (pans.left.includes(i) ? 'left' : pans.right.includes(i) ? 'right' : null)
  const showing = last && same(last.left, pans.left) && same(last.right, pans.right) ? last.tip : null
  const angle = showing == null ? 0 : -showing * TILT
  const done = won != null

  function put(i: number, to: Side | null) {
    if (done || wrong) return
    const left = pans.left.filter((x) => x !== i), right = pans.right.filter((x) => x !== i)
    if (to === 'left') left.push(i)
    if (to === 'right') right.push(i)
    setPans({ left, right })
    setMsg('')
    feel.tap()
  }
  function tapCoin(i: number) {
    if (where(i)) put(i, null)
    else put(i, side)
  }
  function key(e: React.KeyboardEvent, i: number) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); put(i, 'left') }
    else if (e.key === 'ArrowRight') { e.preventDefault(); put(i, 'right') }
    else if (e.key === 'ArrowDown' || e.key === 'Backspace') { e.preventDefault(); put(i, null) }
  }
  function weigh() {
    if (done || wrong) return
    const { left, right } = pans
    if (!left.length || left.length !== right.length) { setMsg(left.length || right.length ? 'Put the same number of coins on each pan.' : 'Put some coins on the pans first.'); feel.bad(); return }
    if (showing != null) { setMsg('You just weighed exactly these. Move some coins first.'); feel.bad(); return }
    const tp = answer(p, left, right)
    h.push([...ws, { left: [...left], right: [...right], tip: tp }])
    setTip(null)
    setMsg('')
    feel.click()
    timers.current.push(window.setTimeout(() => (tp === 0 ? feel.tap() : feel.click()), 520))
  }
  function cycleNote(i: number) {
    if (done) return
    setNotes(notes.map((v, j) => (j === i ? (v + 1) % 4 : v)))
    feel.tap()
  }
  function name() {
    if (pick == null || heavy == null) return
    const k = known(p)
    setNaming(false)
    if (k && k.coin === pick && k.heavy === heavy) {
      setWon(k)
      if (!reported.current) {
        reported.current = true
        feel.success()
        timers.current.push(window.setTimeout(() => onSolved(ws.length), 650))
      }
      return
    }
    setWrong(another(p, pick, heavy) ?? k)
    feel.bad()
  }
  function again() {
    setWrong(null)
    setFails(fails + 1)
    h.restart()
    setPans({ left: [], right: [] })
    setNotes(Array(t).fill(0))
    setPick(null)
    setTip(null)
    setMsg('')
  }

  // Drag a coin onto a pan (or back to the tray).
  function down(e: React.PointerEvent, i: number) {
    if (done || wrong || e.button > 0) return
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    grab.current = { i, x: e.clientX, y: e.clientY, moved: false }
  }
  function move(e: React.PointerEvent) {
    const g = grab.current
    if (!g) return
    const dx = e.clientX - g.x, dy = e.clientY - g.y
    if (!g.moved && Math.hypot(dx, dy) < 8) return
    g.moved = true
    setDrag({ i: g.i, dx, dy })
  }
  function up(e: React.PointerEvent) {
    const g = grab.current
    grab.current = null
    if (!g?.moved) return
    setDrag(null)
    dragged.current = { i: g.i, t: Date.now() }
    const el = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x instanceof HTMLElement && x.dataset.drop) as HTMLElement | undefined
    if (!el) return
    const to = el.dataset.drop as Side | 'tray'
    put(g.i, to === 'tray' ? null : to)
  }
  // A drag ends in a click as well; only a tap moves the coin.
  const onClick = (i: number) => { if (dragged.current.i === i && Date.now() - dragged.current.t < 400) return; tapCoin(i) }

  const coinProps = (i: number, small: boolean) => ({
    type: 'button' as const,
    className: `tc-coin${small ? (pans.left.length > 8 || pans.right.length > 8 ? ' is-tiny' : ' is-small') : ''}${i >= lv.n ? ' is-spare' : ''}${drag?.i === i ? ' is-drag' : ''}${tip?.left.includes(i) ? ' tip-l' : tip?.right.includes(i) ? ' tip-r' : ''}${won?.coin === i ? ' is-fake' : ''}`,
    style: drag?.i === i ? { transform: `translate(${drag.dx}px, ${drag.dy}px)` } : undefined,
    onClick: () => onClick(i),
    onKeyDown: (e: React.KeyboardEvent) => key(e, i),
    onPointerDown: (e: React.PointerEvent) => down(e, i),
    onPointerMove: move,
    onPointerUp: up,
    onPointerCancel: () => { grab.current = null; setDrag(null) },
    disabled: done || !!wrong,
  })
  const nextForTest = testMode && !done ? JSON.stringify(known(p) ? { name: known(p)!.coin, heavy: known(p)!.heavy } : hintFrom(lv, p)) : undefined
  const left = countOf(p)
  const dy = Math.sin((TILT * Math.PI) / 180) * 28

  const pan = (s: Side) => {
    const shift = showing == null ? 0 : (s === 'left' ? 1 : -1) * showing * dy
    const coins = pans[s]
    return (
      <div className={`tc-pan tc-pan--${s}${side === s ? ' is-active' : ''}`} style={{ transform: `translateY(${shift}cqw)` }}>
        <span className="tc-strings" aria-hidden="true" />
        <div className="tc-pile" data-drop={s}>
          {coins.map((i) => <button key={i} {...coinProps(i, true)} aria-label={`${coinName(i)[0].toUpperCase()}${coinName(i).slice(1)}, on the ${s} pan: tap to take it off`}><span aria-hidden="true">{label(i)}</span></button>)}
        </div>
        <button type="button" className="tc-dish" data-drop={s} onClick={() => { setSide(s); feel.tap() }} disabled={done} aria-pressed={side === s} aria-label={`${s === 'left' ? 'Left' : 'Right'} pan, ${coins.length} coin${coins.length === 1 ? '' : 's'}${side === s ? ': coins you tap go here' : ': tap to put coins here'}`} />
      </div>
    )
  }

  return (
    <>
      <p className="small center tc-about">
        <strong>{lv.n} coins</strong>{lv.spare ? ' and a spare (G) known to be genuine' : ''}. The fake is {lv.fake ? <strong>{lv.fake === 'heavy' ? 'heavier' : 'lighter'}</strong> : 'heavier or lighter'}.
      </p>
      <div className="tc-wrap">
        <div className={`tc-scale${showing != null ? ' is-tipped' : ''}`} data-next={nextForTest} data-weighings={ws.length}>
          <span className="tc-post" aria-hidden="true" />
          <span className="tc-base" aria-hidden="true" />
          <span className="tc-beam" style={{ transform: `rotate(${angle}deg)` }} aria-hidden="true"><i /></span>
          <span className="tc-needle" style={{ transform: `rotate(${angle}deg)` }} aria-hidden="true" />
          {pan('left')}
          {pan('right')}
        </div>
        <div className="tc-bar">
          <div className="tc-sides" role="group" aria-label="Coins you tap go on">
            <button type="button" className={side === 'left' ? 'is-on' : ''} aria-pressed={side === 'left'} onClick={() => setSide('left')} disabled={done}>◀ Left</button>
            <button type="button" className={side === 'right' ? 'is-on' : ''} aria-pressed={side === 'right'} onClick={() => setSide('right')} disabled={done}>Right ▶</button>
          </div>
          <button type="button" className="tc-weigh" onClick={weigh} disabled={done || !!wrong}>Weigh{pans.left.length || pans.right.length ? ` ${pans.left.length} v ${pans.right.length}` : ''}</button>
          <button type="button" className="tc-clear" onClick={() => { setPans({ left: [], right: [] }); setMsg('') }} disabled={done || (!pans.left.length && !pans.right.length)}>Clear</button>
        </div>
        <p className="small center tc-say" role="status">
          {won ? `Found it: ${coinName(won.coin)} is ${won.heavy ? 'heavier' : 'lighter'}.`
            : msg || (tip ? `Hint: weigh ${tip.left.map(label).join(', ')} against ${tip.right.map(label).join(', ')}.` : showing != null ? tipText(showing) : last ? 'Move coins for the next weighing.' : 'Tap coins to put them on a pan, then Weigh.')}
        </p>
        <div className="pz-tray tc-tray" data-drop="tray">
          <ol className="tc-coins" aria-label="Coins">
            {Array.from({ length: t }, (_, i) => (
              <li key={i} className="tc-cell" data-drop="tray">
                {where(i) ? <span className="tc-dimple" aria-hidden="true">{label(i)}</span>
                  : <button {...coinProps(i, false)} aria-label={`${coinName(i)[0].toUpperCase()}${coinName(i).slice(1)}: tap to put it on the ${side} pan`}><span aria-hidden="true">{label(i)}</span></button>}
                {i < lv.n && (
                  <button type="button" className={`tc-note n${notes[i]}`} onClick={() => cycleNote(i)} disabled={done} aria-label={`Note on coin ${i + 1}: ${NOTE_NAMES[notes[i]]}`}>
                    {NOTES[notes[i]] || '·'}
                  </button>
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
      {ws.length > 0 && (
        <ol className="small tc-log" aria-label="Weighings so far">
          {ws.map((w, k) => (
            <li key={k}><span className="tc-log-n">{k + 1}</span> {w.left.map(label).join(' ')} <span className="muted">v</span> {w.right.map(label).join(' ')} <strong>{w.tip === 0 ? '= balance' : w.tip === 1 ? '← left heavier' : 'right heavier →'}</strong></li>
          ))}
        </ol>
      )}
      {!done && !wrong && !naming && <div className="tc-namebar"><button type="button" className="tc-name" onClick={() => { setNaming(true); setTip(null) }}>Name the fake</button></div>}
      {naming && (
        <div className="tc-namer" role="group" aria-label="Name the fake">
          <p className="small center" style={{ margin: 0 }}><strong>Which coin is fake?</strong></p>
          <div className="tc-pick">
            {Array.from({ length: lv.n }, (_, i) => (
              <button key={i} type="button" className={pick === i ? 'is-on' : ''} aria-pressed={pick === i} onClick={() => setPick(i)} aria-label={`Coin ${i + 1}`}>{i + 1}</button>
            ))}
          </div>
          {!lv.fake && (
            <div className="tc-sides tc-hl" role="group" aria-label="Heavier or lighter">
              <button type="button" className={heavy === true ? 'is-on' : ''} aria-pressed={heavy === true} onClick={() => setHeavy(true)}>Heavier</button>
              <button type="button" className={heavy === false ? 'is-on' : ''} aria-pressed={heavy === false} onClick={() => setHeavy(false)}>Lighter</button>
            </div>
          )}
          <div className="row" style={{ justifyContent: 'center' }}>
            <button type="button" className="tc-weigh" disabled={pick == null || heavy == null} onClick={name}>
              {pick == null ? 'Pick a coin' : heavy == null ? `Coin ${pick + 1}: heavier or lighter?` : `Coin ${pick + 1} is ${heavy ? 'heavier' : 'lighter'}`}
            </button>
            <button type="button" className="tc-clear" onClick={() => setNaming(false)}>Cancel</button>
          </div>
        </div>
      )}
      {wrong && (
        <div className="tc-wrong" role="alert">
          <p style={{ margin: 0 }}><strong>Not proven yet.</strong> {coinName(wrong.coin)[0].toUpperCase()}{coinName(wrong.coin).slice(1)} being {wrong.heavy ? 'heavier' : 'lighter'} also fits every weighing so far, and the scale was free to choose it. {left > 1 ? `${left} answers were still possible.` : ''}</p>
          <p className="small" style={{ margin: 0 }}>This try doesn’t count: the coins go back and you start again.</p>
          <button type="button" className="tc-weigh" onClick={again}>Start again</button>
        </div>
      )}
      <MovesLine moves={ws.length} par={lv.par} unit={['weighing', 'weighings']}>{fails ? ` · try ${fails + 1}` : ''}</MovesLine>
      <PuzzleControls
        onUndo={() => { if (wrong) return; h.undo(); setTip(null); setMsg(''); const prev = ws.at(-2); setPans(prev ? { left: prev.left, right: prev.right } : { left: [], right: [] }) }}
        onRestart={() => { if (wrong) return; h.restart(); setTip(null); setMsg(''); setPans({ left: [], right: [] }) }}
        canUndo={ws.length > 0 && !wrong}
        done={done}
        hint={hint(() => {
          if (wrong) return false
          const k = known(p)
          if (k) { setTip(null); setMsg('Only one answer fits now: name the fake.'); return }
          const w = hintFrom(lv, p)
          if (!w) return false
          setMsg('')
          setTip(w)
        })}
      />
      {!done && <p className="small muted center" style={{ margin: 0 }}>Tap a coin to put it on the chosen pan (or drag it); tap a coin on a pan to take it off. The small chip under each coin is for your notes. Name the fake only when you’re sure: the scale never lets a guess be lucky.</p>}
    </>
  )
}

export default function TwelveCoins() {
  return (
    <PuzzleGame
      game={game}
      levels={LEVELS}
      daily={(day) => dailyLevel(dateKey(day), (day.getDay() + 6) % 7)}
      par={(l) => l.par ?? null}
      name={(l) => l.name ?? `${l.n} coins${l.spare ? ' and a spare' : ''}${l.fake ? `, one ${l.fake === 'heavy' ? 'heavier' : 'lighter'}` : ''}`}
      unit={['weighing', 'weighings']}
      Board={Board}
    />
  )
}
