/**
 * Day-by-day series for the dot charts on the dashboard's stat cards.
 *
 * Two shapes, because two kinds of figure sit on those cards:
 *
 *   flow   what moved each day (revenue, spending). Bucketed by summing, and
 *          drawn from zero, so a quiet week looks quiet.
 *   level  where something stood each day (a balance, a running total, a
 *          rate). Bucketed by taking the last day, and drawn from the
 *          lowest to the highest point, so the shape of the trend shows.
 */

import { shiftDays } from './format'

/** Every date from `from` to `to`, inclusive. */
function datesBetween(from, to) {
  const out = []
  for (let d = from; d <= to; d = shiftDays(d, 1)) out.push(d)
  return out
}

/** Sums `pick(row)` per date across the window. */
function perDay(rows, from, to, pick) {
  const totals = new Map()
  for (const row of rows) {
    if (row.date < from || row.date > to) continue
    totals.set(row.date, (totals.get(row.date) ?? 0) + pick(row))
  }
  return datesBetween(from, to).map((date) => ({ date, value: totals.get(date) ?? 0 }))
}

const ofType = (type) => (row) => (row.type === type ? Number(row.amount) || 0 : 0)
const signed = (row) => (row.type === 'income' ? Number(row.amount) || 0 : row.type === 'expense' ? -(Number(row.amount) || 0) : 0)

/** Money in each day. */
export const incomeByDay = (rows, from, to) => perDay(rows, from, to, ofType('income'))

/** Money out each day. */
export const spendByDay = (rows, from, to) => perDay(rows, from, to, ofType('expense'))

/** Running total of in minus out, starting from `opening`. */
export function runningBalance(rows, from, to, opening = 0) {
  let total = opening
  return perDay(rows, from, to, signed).map((p) => ({ date: p.date, value: (total += p.value) }))
}

/** The share of income kept so far in the window, day by day, as a percent. */
export function runningSavingsRate(rows, from, to) {
  const income = incomeByDay(rows, from, to)
  const spend = spendByDay(rows, from, to)
  let inSoFar = 0
  let outSoFar = 0
  return income.map((p, i) => {
    inSoFar += p.value
    outSoFar += spend[i].value
    return { date: p.date, value: inSoFar > 0 ? Math.max(0, ((inSoFar - outSoFar) / inSoFar) * 100) : 0 }
  })
}

/**
 * Folds a day-by-day series into `columns` buckets, oldest first. A flow sums
 * its days; a level keeps its last day. Each bucket keeps the dates it covers
 * for the tooltip.
 */
export function bucketSeries(points, columns, kind = 'flow') {
  if (!points.length || columns < 1) return []
  const n = Math.min(columns, points.length)
  const out = []
  for (let i = 0; i < n; i += 1) {
    const start = Math.floor((i * points.length) / n)
    const end = Math.floor(((i + 1) * points.length) / n)
    const slice = points.slice(start, Math.max(end, start + 1))
    out.push({
      from: slice[0].date,
      to: slice[slice.length - 1].date,
      value: kind === 'level' ? slice[slice.length - 1].value : slice.reduce((t, p) => t + p.value, 0),
    })
  }
  return out
}

/** The running average of a day-by-day series: the mean of every day so far. */
export function runningAverage(points) {
  let total = 0
  return points.map((p, i) => {
    total += p.value
    return { date: p.date, value: total / (i + 1) }
  })
}
