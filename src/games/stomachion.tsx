import { getGame } from './registry'
import { PuzzleGame, type BoardProps } from '../shell/puzzle/PuzzleGame'
import { DissectBoard, type DLevel } from './dissect/Board'
import { STOMACHION } from './stomachion/pieces'
import { dailyLevel, levels } from './stomachion/daily'
import './stomachion.css'

const game = getGame('stomachion')
function Board(props: BoardProps<DLevel>) {
  return <DissectBoard {...props} set={STOMACHION} className="st" trayScale={0.5} noun="Stomachion" />
}

export default function Stomachion() {
  return <PuzzleGame game={game} levels={levels} daily={dailyLevel} par={() => null} name={(l) => l.name} Board={Board} />
}
