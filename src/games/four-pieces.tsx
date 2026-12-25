import { getGame } from './registry'
import { PuzzleGame, type BoardProps } from '../shell/puzzle/PuzzleGame'
import { DissectBoard, type DLevel } from './dissect/Board'
import { FOUR } from './four-pieces/pieces'
import { dailyLevel, levels } from './four-pieces/daily'
import './four-pieces.css'

const game = getGame('four-pieces')
function Board(props: BoardProps<DLevel>) {
  return <DissectBoard {...props} set={FOUR} className="fp" trayScale={0.72} noun="T puzzle" />
}

export default function FourPieces() {
  return <PuzzleGame game={game} levels={levels} daily={dailyLevel} par={() => null} name={(l) => l.name} Board={Board} />
}
