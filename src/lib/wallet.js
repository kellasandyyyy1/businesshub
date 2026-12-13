/**
 * Balances for the Wallet page, worked out on the device.
 *
 * Dual never reads a bank. An account's figure is the last one the person
 * stated, plus every entry recorded against that method since. That makes it
 * an estimate by nature, so everything here also reports how old the stated
 * figure is and how many entries have moved it, and the page says both.
 *
 * Amounts are stored unsigned everywhere in the app; `type` gives direction.
 * Entries from both profiles count: a GCash account is one real wallet no
 * matter which side of the books a payment from it was filed under.
 */

/** YYYY-MM-DD in the device's own time zone, the way entries are dated. */
export function localDate(value = new Date()) {
  const d = value instanceof Date ? value : new Date(value)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/**
 * Whether an entry happened after the balance was stated. Entries dated the
 * same day are told apart by when they were typed in: one recorded before the
 * person checked their bank app is already inside the figure they typed.
 */
export function isAfterAnchor(tx, account) {
  const anchorDate = localDate(account.balanceAsOf)
  const date = String(tx.date ?? '')
  if (date !== anchorDate) return date > anchorDate
  return String(tx.createdAt ?? '') > account.balanceAsOf
}

/** How much one entry moved money into (+) or out of (−) a method. */
export function flowInto(tx, methodId) {
  const amount = Math.abs(Number(tx.amount) || 0)
  if (tx.type === 'transfer') {
    let flow = 0
    if (tx.paymentMethodId === methodId) flow -= amount
    if (tx.toMethodId === methodId) flow += amount
    return flow
  }
  if (tx.paymentMethodId !== methodId) return 0
  if (tx.type === 'income') return amount
  if (tx.type === 'expense') return -amount
  return 0
}

/** The next time a statement falls due, on or after today. */
export function nextDueDate(dueDay, today = new Date()) {
  if (!dueDay) return null
  const at = (year, month) => {
    const last = new Date(year, month + 1, 0).getDate()
    return new Date(year, month, Math.min(dueDay, last))
  }
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  let due = at(start.getFullYear(), start.getMonth())
  if (due < start) due = at(start.getFullYear(), start.getMonth() + 1)
  return { date: localDate(due), days: Math.round((due - start) / 86400000) }
}

/**
 * One account's position.
 *
 *   debit, e-wallet, cash:  { balance }
 *   credit:                 { owed, available, limit, usage (0–1 or null), due }
 *
 * Both carry `entries`, how many recorded entries have moved the figure since
 * it was stated, and `asOf`, when that was.
 */
export function accountPosition(method, transactions = [], today = new Date()) {
  const account = method.account
  if (!account) return null

  let flow = 0
  let entries = 0
  for (const tx of transactions) {
    const moved = flowInto(tx, method.id)
    if (!moved || !isAfterAnchor(tx, account)) continue
    flow += moved
    entries += 1
  }

  // A stated figure older than STALE_DAYS is worth checking against the bank app.
  const stale = (today.getTime() - new Date(account.balanceAsOf).getTime()) / 86_400_000 > STALE_DAYS
  const base = { id: method.id, name: method.name, kind: account.kind, last4: account.last4, asOf: account.balanceAsOf, entries, stale }

  if (account.kind !== 'credit') return { ...base, balance: account.balance + flow }

  // A refund or an overpayment can leave a card in credit; it owes nothing then.
  const owed = account.balance - flow
  const limit = account.limit || 0
  return {
    ...base,
    owed,
    limit,
    available: limit ? limit - Math.max(owed, 0) : null,
    usage: limit ? Math.max(owed, 0) / limit : null,
    due: nextDueDate(account.dueDay, today),
  }
}

/** Every tracked account, with the totals the page leads with. */
export function walletSummary(methods = [], transactions = [], today = new Date()) {
  const accounts = methods.filter((m) => m.account).map((m) => accountPosition(m, transactions, today))
  const money = accounts.filter((a) => a.kind !== 'credit')
  const cards = accounts.filter((a) => a.kind === 'credit')
  return {
    accounts,
    onHand: money.reduce((sum, a) => sum + a.balance, 0),
    owed: cards.reduce((sum, a) => sum + Math.max(a.owed, 0), 0),
    available: cards.some((a) => a.available !== null)
      ? cards.reduce((sum, a) => sum + (a.available ?? 0), 0)
      : null,
    hasMoney: money.length > 0,
    hasCards: cards.length > 0,
  }
}

/**
 * The latest entries that touched one method, newest first, each with how it
 * moved that account: a purchase on a card is money out (−), paying the card
 * off is money in (+). Every entry, not only those since the last match, so
 * the list reads like the account's own history.
 */
export function accountActivity(methodId, transactions = [], limit = 6) {
  return transactions
    .map((tx) => ({ tx, flow: flowInto(tx, methodId) }))
    .filter(({ flow }) => flow !== 0)
    .sort((a, b) => {
      const da = `${a.tx.date ?? ''}|${a.tx.createdAt ?? ''}`
      const db = `${b.tx.date ?? ''}|${b.tx.createdAt ?? ''}`
      return da < db ? 1 : da > db ? -1 : 0
    })
    .slice(0, limit)
}

/** Days after which a stated figure is worth checking against the bank app. */
export const STALE_DAYS = 14

/* Finishes a card can wear. Monochrome on purpose, like the rest of Dual: the
   cards are told apart by material (dark onyx, brushed titanium, graphite,
   pearl, slate), never by colour. Given in stack order, so neighbours differ. */
export const CARD_TONES = ['onyx', 'titanium', 'graphite', 'pearl', 'slate']

/** The one figure a card leads with, and what it means for its kind. */
export function figureOf(position) {
  if (position.kind !== 'credit') return { label: 'Balance', value: position.balance }
  if (position.available === null) return { label: 'Owed', value: position.owed }
  return { label: 'Available', value: position.available }
}

/** Usage at or past this share of the limit starts to hurt a credit score. */
export const HIGH_USAGE = 0.3
