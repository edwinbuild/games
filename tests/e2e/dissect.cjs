// Shared by the dissection puzzles' end-to-end scripts (tangram, stomachion, four-pieces): plays a
// figure along its stored arrangement (shown in test mode only). Each piece is turned by tapping it
// (flipped from the keyboard when needed), then dragged from the tray onto its place.
async function toScreen(page, x, y) {
  return page.evaluate(([x, y]) => {
    const m = document.querySelector('.ds-board').getScreenCTM()
    return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]
  }, [x, y])
}
const pair = (s) => s.split(' ').map(Number)

async function placePiece(page, [i, r, f, x, y]) {
  await page.evaluate(() => document.querySelector('.ds-board').scrollIntoView({ block: 'center' }))
  const piece = page.locator(`.ds-piece[data-i="${i}"]`)
  if (Number(await piece.getAttribute('data-f')) !== f) {
    await piece.focus()
    await page.keyboard.press('f')
    await page.waitForTimeout(60)
  }
  for (let n = 0; n < 8 && Number(await piece.getAttribute('data-r')) !== r; n++) {
    const [gx, gy] = pair(await piece.getAttribute('data-grab'))
    const [sx, sy] = await toScreen(page, gx, gy)
    await page.mouse.click(sx, sy)
    await page.waitForTimeout(220) // pieces glide for 170 ms
  }
  if (Number(await piece.getAttribute('data-r')) !== r) throw new Error(`piece ${i} would not turn to ${r}`)
  const [gx, gy] = pair(await piece.getAttribute('data-grab'))
  const [ax, ay] = pair(await piece.getAttribute('data-at'))
  const [sx, sy] = await toScreen(page, gx, gy)
  const [tx, ty] = await toScreen(page, gx + x - ax, gy + y - ay)
  await page.mouse.move(sx, sy); await page.mouse.down()
  await page.mouse.move((sx + tx) / 2, (sy + ty) / 2, { steps: 5 })
  await page.mouse.move(tx, ty, { steps: 5 }); await page.mouse.up()
  await page.waitForTimeout(220)
  if ((await piece.getAttribute('data-on')) !== '1') throw new Error(`piece ${i} did not land on the felt`)
}

/** Plays the figure on screen to the end. With `checks`, also undoes a move and refreshes mid-way. */
async function solveFigure(page, { checks = false } = {}) {
  const board = page.locator('.ds-board')
  await board.waitFor()
  await board.scrollIntoViewIfNeeded()
  const sol = JSON.parse(await board.getAttribute('data-solution'))
  if (!sol.length) throw new Error('no arrangement shown')
  for (let n = 0; n < sol.length; n++) {
    if (checks && n === Math.min(2, sol.length - 1)) {
      const before = await page.locator('.ds-piece[data-on="1"]').count()
      await page.reload(); await board.waitFor(); await board.scrollIntoViewIfNeeded()
      if ((await page.locator('.ds-piece[data-on="1"]').count()) !== before) throw new Error('a refresh should keep the pieces')
    }
    await placePiece(page, sol[n])
    if (checks && n === 0) {
      await page.getByRole('button', { name: /^Undo/ }).click()
      await page.waitForTimeout(220)
      if ((await page.locator(`.ds-piece[data-i="${sol[0][0]}"]`).getAttribute('data-on')) !== '0') throw new Error('undo should put the piece back in the tray')
      await placePiece(page, sol[0])
    }
  }
  await page.getByText('Solved!').waitFor({ timeout: 3000 })
}

module.exports = { solveFigure }
