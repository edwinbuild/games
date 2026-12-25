import { getGame } from './registry'
import { PuzzleGame, type BoardProps } from '../shell/puzzle/PuzzleGame'
import { DissectBoard, type DLevel } from './dissect/Board'
import { TANGRAM } from './tangram/pieces'
import { dailyLevel, levels } from './tangram/daily'
import './tangram.css'

const game = getGame('tangram')
function Board(props: BoardProps<DLevel>) {
  return <DissectBoard {...props} set={TANGRAM} className="tg" trayScale={0.62} noun="tangram" />
}

export default function Tangram() {
  return <PuzzleGame game={game} levels={levels} daily={dailyLevel} par={() => null} name={(l) => l.name} Board={Board} />
}
