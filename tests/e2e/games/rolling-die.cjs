// Rolls today's die along the solver's way (shown in test mode only): the arrow keys roll it, a tap
// on the square beside it and a swipe roll it too, a roll onto the wrong number is refused and
// says why, undo takes a roll back, a refresh keeps the die, and the way lands on the fewest rolls.
// Then level 1 from the Levels tab, to its stars.
const KEY = { N: 'ArrowUp', S: 'ArrowDown', E: 'ArrowRight', W: 'ArrowLeft' }
const STEP = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }
async function roll(page, { checks = false } = {}) {
  const board = page.locator('.rd-board')
  await board.waitFor()
  const way = (await board.getAttribute('data-solution')) ?? ''
  if (!way.length) throw new Error('no solution shown')
  const pos = async () => board.getAttribute('data-pos')
  const cols = async () => Number(await board.evaluate((el) => getComputedStyle(el).getPropertyValue('--w')))
  for (let s = 0; s < way.length; s++) {
    const d = way[s]
    const before = await pos()
    if (checks && s === 2) {
      await page.reload(); await board.waitFor()
      if ((await pos()) !== before) throw new Error('a refresh should keep the die')
    }
    if (checks && s === 1) {
      // Tap the square next to the die.
      const w = await cols()
      const at = Number(before.split(':')[0])
      const i = at + STEP[d][1] * w + STEP[d][0]
      await page.locator('.rd-cell').nth(i).click()
    } else if (checks && s === 3) {
      // Swipe across the board.
      await board.scrollIntoViewIfNeeded()
      const box = await board.boundingBox()
      const cx = box.x + box.width / 2, cy = box.y + box.height / 2
      await page.mouse.move(cx, cy); await page.mouse.down()
      await page.mouse.move(cx + STEP[d][0] * 60, cy + STEP[d][1] * 60, { steps: 5 }); await page.mouse.up()
    } else if (checks && s === 4) {
      await page.getByRole('button', { name: new RegExp(`^Roll ${{ N: 'up', S: 'down', E: 'right', W: 'left' }[d]}:`) }).click()
    } else {
      await board.focus()
      await page.keyboard.press(KEY[d])
    }
    await page.waitForFunction((b) => document.querySelector('.rd-board')?.getAttribute('data-pos') !== b, before)
    if (checks && s === 0) {
      await page.getByText(/^1 roll · fewest/).waitFor()
      await page.getByRole('button', { name: /^Undo/ }).click()
      await page.getByText(/^0 rolls · fewest/).waitFor()
      if ((await pos()) !== before) throw new Error('undo should put the die back')
      // A roll the rules forbid (off the board, a wall, or the wrong number) is refused and explained.
      for (const x of ['N', 'S', 'E', 'W']) {
        await board.focus(); await page.keyboard.press(KEY[x])
        if ((await pos()) !== before) { await page.getByRole('button', { name: /^Undo/ }).click(); continue }
        await page.getByText(/edge of the board|is a wall|but the square says/).waitFor()
        break
      }
      await board.focus(); await page.keyboard.press(KEY[d])
      await page.waitForFunction((b) => document.querySelector('.rd-board')?.getAttribute('data-pos') !== b, before)
    }
    await page.waitForTimeout(60)
  }
  return way.length
}

module.exports = async ({ page, B }) => {
  await page.context().addInitScript(() => localStorage.setItem('qg:test-solutions', 'true'))
  await page.goto(B + '/rolling-die/')
  const par = Number((await page.getByText(/^Fewest possible: \d+/).textContent()).match(/\d+/)[0])
  const n = await roll(page, { checks: true })
  if (n !== par) throw new Error(`solver way ${n} should equal the fewest ${par}`)
  await page.getByRole('button', { name: /See my result/ }).click()
  await page.getByText(new RegExp(`Solved in ${par} rolls`)).waitFor()
  await page.getByText(/perfect/).first().waitFor()

  await page.getByRole('button', { name: 'Play the levels' }).click()
  await page.getByRole('button', { name: /Start: level 1/ }).click()
  await roll(page)
  await page.getByText('★★★').first().waitFor()
  await page.getByRole('button', { name: /Next level/ }).click()
  await page.getByText(/Level 2 of 32/).waitFor()
  await page.getByRole('button', { name: /← Levels/ }).click()
  await page.getByRole('button', { name: /Level 1, First rolls, 3 of 3 stars/ }).waitFor()
}
