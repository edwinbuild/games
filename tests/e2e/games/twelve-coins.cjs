// Plays today's coins along the best weighings (the next one is shown in test mode only, since the
// scale answers each weighing as it likes): a guess while answers remain is ruled wrong and starts
// the try again; undo takes a weighing back; a refresh keeps the weighings; the plan finds the fake
// in the fewest weighings. Then level 1 from the Levels tab, to its stars.
async function play(page, { checks = false } = {}) {
  const scale = page.locator('.tc-scale')
  await scale.waitFor()
  const weighed = async () => Number(await scale.getAttribute('data-weighings'))
  const coin = (i) => page.locator('.tc-cell').nth(i).locator('.tc-coin')
  async function weigh(w) {
    const n = await weighed()
    const clear = page.locator('.tc-clear').first()
    if (await clear.isEnabled()) await clear.click()
    await page.getByRole('button', { name: '◀ Left' }).click()
    for (const [k, i] of w.left.entries()) {
      if (k === 0 && checks) {
        // The first coin goes on by dragging it to the left pan.
        const c = await coin(i).boundingBox(), d = await page.locator('.tc-pan--left .tc-dish').boundingBox()
        await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2); await page.mouse.down()
        await page.mouse.move(d.x + d.width / 2, d.y + d.height / 2, { steps: 8 }); await page.mouse.up()
        await page.locator('.tc-pan--left .tc-coin').first().waitFor()
      } else await coin(i).click()
    }
    await page.getByRole('button', { name: 'Right ▶' }).click()
    for (const i of w.right) await coin(i).click()
    await page.locator('.tc-weigh').click()
    await page.locator(`.tc-scale[data-weighings="${n + 1}"]`).waitFor()
  }
  async function name(c, heavy) {
    await page.locator('.tc-name').click()
    await page.locator('.tc-pick button').nth(c).click()
    const hl = page.getByRole('button', { name: heavy ? 'Heavier' : 'Lighter', exact: true })
    if (await hl.count()) await hl.click()
    await page.getByRole('button', { name: /^Coin \d+ is (heavier|lighter)$/ }).click()
  }
  if (checks) {
    // Naming a coin straight away is always ruled wrong: the try starts again.
    await name(0, true)
    await page.getByText(/Not proven yet/).waitFor()
    await page.getByRole('button', { name: 'Start again' }).click()
    await page.getByText(/0 weighings · fewest \d+ · try 2/).waitFor()
  }
  let used = 0
  for (;;) {
    const next = JSON.parse(await scale.getAttribute('data-next'))
    if (next.name != null) { await name(next.name, next.heavy); break }
    await weigh(next)
    used++
    if (checks && used === 1) {
      await page.getByText(/^1 weighing · fewest/).waitFor()
      await page.getByRole('button', { name: /^Undo/ }).click()
      await page.locator('.tc-scale[data-weighings="0"]').waitFor()
      await weigh(next)
      await page.reload(); await scale.waitFor()
      if ((await weighed()) !== 1) throw new Error('a refresh should keep the weighings')
    }
    if (used > 8) throw new Error('too many weighings')
  }
  return used
}

module.exports = async ({ page, B }) => {
  await page.context().addInitScript(() => localStorage.setItem('qg:test-solutions', 'true'))
  await page.goto(B + '/twelve-coins/')
  const par = Number((await page.getByText(/Fewest possible: \d+/).textContent()).match(/Fewest possible: (\d+)/)[1])
  const n = await play(page, { checks: true })
  if (n !== par) throw new Error(`the plan took ${n}, the fewest is ${par}`)
  await page.getByRole('button', { name: /See my result/ }).click()
  await page.getByText(new RegExp(`Solved in ${par} weighings?`)).waitFor()
  await page.getByText(/perfect/).first().waitFor()

  await page.getByRole('button', { name: 'Play the levels' }).click()
  await page.getByRole('button', { name: /Start: level 1/ }).click()
  await play(page)
  await page.getByText('★★★').first().waitFor()
  await page.getByRole('button', { name: /Next level/ }).click()
  await page.getByText(/Level 2 of/).waitFor()
}
