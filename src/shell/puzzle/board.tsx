// Small pieces every puzzle board uses: a move history with undo (kept across a refresh), the
// Undo / Start over / Hint row, and the moves line.
import { useEffect, type ReactNode } from 'react'
import { useRunState } from '../session'
import { feel } from '../feel'
import { Button } from '../../ui/components'

/**
 * Every position so far (the first is the start), saved for this tab under `runKey`. `moves` is
 * the number of moves made (positions after the first).
 */
export function useHistory<S>(runKey: string, start: () => S) {
  const [history, setHistory] = useRunState<S[]>(runKey, () => [start()])
  const state = history[history.length - 1]
  return {
    state,
    history,
    moves: history.length - 1,
    push: (s: S) => setHistory([...history, s]),
    /** Replace the current position without counting a move (e.g. a drag still in progress). */
    replace: (s: S) => setHistory([...history.slice(0, -1), s]),
    undo: () => { if (history.length > 1) { setHistory(history.slice(0, -1)); feel.tap() } },
    restart: () => { if (history.length > 1) { setHistory([history[0]]); feel.tap() } },
    /** Go back to an earlier position (index into history). */
    backTo: (i: number) => setHistory(history.slice(0, i + 1)),
  }
}

/** Z undoes and R starts over, unless typing in a field or the puzzle is finished. */
export function useUndoKeys(undo: () => void, restart: () => void, off: boolean) {
  useEffect(() => {
    if (off) return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement | null)?.closest('input, textarea')) return
      if (e.key === 'z' || e.key === 'Z') { e.preventDefault(); undo() }
      else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); restart() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
}

export function PuzzleControls({ onUndo, onRestart, canUndo, hint, done, children }: {
  onUndo: () => void
  onRestart: () => void
  canUndo: boolean
  hint?: ReactNode
  done?: boolean
  children?: ReactNode
}) {
  useUndoKeys(onUndo, onRestart, !!done)
  if (done) return null
  return (
    <div className="row pz-controls">
      <Button variant="ghost" onClick={onUndo} disabled={!canUndo} hint="Z">Undo</Button>
      <Button variant="ghost" onClick={onRestart} disabled={!canUndo} hint="R">Start over</Button>
      {hint}
      {children}
    </div>
  )
}

/** "12 moves", with the fewest possible when known. */
export function MovesLine({ moves, par, unit = ['move', 'moves'], children }: { moves: number; par?: number | null; unit?: [string, string]; children?: ReactNode }) {
  return (
    <p className="small muted center pz-moves" aria-live="polite">
      {moves} {moves === 1 ? unit[0] : unit[1]}{par != null ? ` · fewest ${par}` : ''}{children}
    </p>
  )
}
