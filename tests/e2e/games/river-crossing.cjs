// Plays today's river along the solver's crossings (shown in test mode only): tap people into the
// boat, row; a crossing that breaks a rule is turned back and not counted; undo takes a crossing
// back; a refresh keeps the banks; the solver's way lands on the fewest crossings. Then level 1
// from the Levels tab, to its stars.
async function play(page, { checks = false } = {}) {
  const scene = page.locator('.rc-scene')
  await scene.waitFor()
  const way = JSON.parse(await scene.getAttribute('data-solution'))
  if (!way.length) throw new Error('no solution shown')
  const idle = () => page.locator('.rc-scene:not([data-busy])').waitFor()
  async function cross(group) {
    await idle()
    for (const i of group) await page.locator('.rc-ch').nth(i).click()
    await page.locator('.rc-cross').click()
    await idle()
  }
  if (checks) {
    // Try every pair from the near bank until one breaks a rule: it's turned back and not counted.
    const before = await scene.getAttribute('data-state')
    const n = await page.locator('.rc-ch').count()
    let broke = false
    for (let a = 0; a < n && !broke; a++) for (let b = a + 1; b < n && !broke; b++) {
      await page.locator('.rc-ch').nth(a).click(); await page.locator('.rc-ch').nth(b).click()
      const text = await page.locator('.rc-cross').textContent()
      if (/\(2\)/.test(text)) {
        await page.locator('.rc-cross').click()
        await page.waitForTimeout(950)
        const say = await page.locator('.rc-say').textContent()
        if (/would|outnumber|torch|can’t be with/.test(say)) broke = true
        await idle()
        if (!broke && (await scene.getAttribute('data-state')) !== before) { await page.getByRole('button', { name: /^Undo/ }).click(); await idle() }
      }
      // Empty the boat again.
      while (await page.locator('.rc-ch[aria-pressed="true"]').count()) await page.locator('.rc-ch[aria-pressed="true"]').first().click()
    }
    if (broke && (await scene.getAttribute('data-state')) !== before) throw new Error('a crossing that breaks a rule should be turned back')
    await page.getByText(/^0 crossings · fewest/).waitFor()
  }
  for (let s = 0; s < way.length; s++) {
    if (checks && s === 2) {
      const before = await scene.getAttribute('data-state')
      await page.reload(); await scene.waitFor()
      if ((await scene.getAttribute('data-state')) !== before) throw new Error('a refresh should keep the banks')
    }
    await cross(way[s])
    if (checks && s === 0) {
      await page.getByText(/^1 crossing · fewest/).waitFor()
      await page.getByRole('button', { name: /^Undo/ }).click()
      await page.getByText(/^0 crossings · fewest/).waitFor()
      await cross(way[0])
    }
  }
  return way.length
}

module.exports = async ({ page, B }) => {
  await page.context().addInitScript(() => localStorage.setItem('qg:test-solutions', 'true'))
  await page.goto(B + '/river-crossing/')
  const par = Number((await page.getByText(/Fewest possible: \d+/).textContent()).match(/Fewest possible: (\d+)/)[1])
  const n = await play(page, { checks: true })
  if (n !== par) throw new Error(`solver way ${n} should equal the fewest ${par}`)
  await page.getByRole('button', { name: /See my result/ }).click()
  await page.getByText(new RegExp(`Solved in ${par} crossings`)).waitFor()
  await page.getByText(/perfect/).first().waitFor()

  await page.getByRole('button', { name: 'Play the levels' }).click()
  await page.getByRole('button', { name: /Start: level 1/ }).click()
  await play(page)
  await page.getByText('★★★').first().waitFor()
  await page.getByRole('button', { name: /Next level/ }).click()
  await page.getByText(/Level 2 of/).waitFor()
}
