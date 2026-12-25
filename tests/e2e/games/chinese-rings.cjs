// Plays today's rings along a shortest way (worked out here from the rule): a ring that can't move
// says why and costs nothing, undo takes a move back, a refresh keeps the rings, and the shortest
// way lands on the fewest moves. Then level 1 from the Levels tab, for three stars.
const place = (s) => { let k = 0; for (let g = s; g; g >>= 1) k ^= g; return k }
const gray = (k) => k ^ (k >> 1)
const canMove = (s, r) => r === 1 || (s & ((1 << (r - 1)) - 1)) === 1 << (r - 2)
function next(s, to) {
  const k = place(s), t = place(to)
  return Math.log2(s ^ gray(k + (t > k ? 1 : -1))) + 1
}
async function play(page, to, { checks = false } = {}) {
  const svg = page.locator('.cr-svg')
  await svg.waitFor()
  const state = async () => Number(await svg.getAttribute('data-state'))
  const ring = (r) => page.getByRole('button', { name: new RegExp(`^Ring ${r},`) })
  let n = 0
  if (checks) {
    // Find a ring that can't move and tap it: nothing changes, and it says why.
    const s = await state()
    const count = await page.locator('.cr-hit').count()
    for (let r = 2; r <= count; r++) if (!canMove(s, r)) { await ring(r).click(); break }
    await page.getByText(/can only move when/).waitFor()
    if ((await state()) !== s) throw new Error('a ring that cannot move should stay')
  }
  while ((await state()) !== to) {
    const s = await state()
    await ring(next(s, to)).click()
    n++
    if (checks && n === 1) {
      await page.getByText(/^1 move · fewest/).waitFor()
      await page.getByRole('button', { name: /^Undo/ }).click()
      if ((await state()) !== s) throw new Error('undo should go back')
      await ring(next(s, to)).click()
    }
    if (checks && n === 3) {
      const before = await state()
      await page.reload(); await svg.waitFor()
      if ((await state()) !== before) throw new Error('a refresh should keep the rings')
    }
  }
  return n
}

module.exports = async ({ page, B }) => {
  await page.goto(B + '/chinese-rings/')
  const par = Number((await page.getByText(/Fewest possible: \d+/).textContent()).match(/Fewest possible: (\d+)/)[1])
  const n = await play(page, 0, { checks: true })
  if (n !== par) throw new Error(`shortest way ${n} should equal the fewest ${par}`)
  await page.getByRole('button', { name: /See my result/ }).click()
  await page.getByText(new RegExp(`Solved in ${par} moves`)).waitFor()
  await page.getByRole('button', { name: 'Play the levels' }).click()
  await page.getByRole('button', { name: /Start: level 1/ }).click()
  await play(page, 0)
  await page.getByText('★★★').first().waitFor()
  await page.getByRole('button', { name: /Next level/ }).click()
  await page.getByText(/Level 2 of/).waitFor()
}
