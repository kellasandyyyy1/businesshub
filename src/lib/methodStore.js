import { db, putSetting } from '../db/db'
import { matchMethod, methodId, methodsFromSetting } from './paymentMethods'

/**
 * Reads and writes the one payment-method list, the `paymentMethods`
 * setting that Settings → Payment methods edits. The transaction form, the
 * assistant and the filters all use this; nothing keeps a second list.
 */

export async function readMethods() {
  const row = await db.settings.where('key').equals('paymentMethods').first()
  return methodsFromSetting(row?.value)
}

export const saveMethods = (list) => putSetting('paymentMethods', list)

/**
 * Adds a method by name. A name already on the list (ignoring case and
 * spaces) is not added again, the existing one comes back with `existed`.
 */
export async function addMethod(name) {
  const trimmed = String(name ?? '').trim()
  if (!trimmed) return { method: null, existed: false }
  const list = await readMethods()
  const existing = matchMethod(trimmed, list)
  if (existing) return { method: existing, existed: true }
  const method = { id: methodId(trimmed, list.map((m) => m.id)), name: trimmed, active: true }
  await saveMethods([...list, method])
  return { method, existed: false }
}

/**
 * Renames a method and refreshes the name snapshot on every transaction that
 * points at it, so exports and search read the new name too.
 */
export async function renameMethod(id, name) {
  const trimmed = String(name ?? '').trim()
  const list = await readMethods()
  const clash = matchMethod(trimmed, list)
  if (!trimmed || (clash && clash.id !== id)) return false
  await db.transaction('rw', db.settings, db.transactions, async () => {
    await saveMethods(list.map((m) => (m.id === id ? { ...m, name: trimmed } : m)))
    await db.transactions.where('paymentMethodId').equals(id).modify({ paymentMethod: trimmed })
  })
  return true
}

/* ---- Balance tracking ------------------------------------------------------ */

async function patchMethod(id, change) {
  const list = await readMethods()
  if (!list.some((m) => m.id === id)) throw new Error('No such payment method')
  await saveMethods(list.map((m) => (m.id === id ? change(m) : m)))
}

/**
 * Starts tracking a method as an account, or edits one already tracked. A
 * stated balance is a fresh anchor, so it is stamped now; editing only the
 * limit, due day or digits leaves the anchor where it was.
 */
export function saveAccount(id, { kind, balance, limit = null, dueDay = null, last4 = '' }, { restate = true } = {}) {
  return patchMethod(id, (m) => ({
    ...m,
    account: {
      kind,
      balance: restate || !m.account ? Number(balance) || 0 : m.account.balance,
      balanceAsOf: restate || !m.account ? new Date().toISOString() : m.account.balanceAsOf,
      limit,
      dueDay,
      last4,
    },
  }))
}

/** "Match my balance": the figure from the bank app becomes the new anchor. */
export function matchBalance(id, balance) {
  return patchMethod(id, (m) => ({
    ...m,
    account: { ...m.account, balance: Number(balance) || 0, balanceAsOf: new Date().toISOString() },
  }))
}

/** Back to a plain payment method. Its entries are untouched. */
export function stopTracking(id) {
  return patchMethod(id, (m) => {
    const rest = { ...m }
    delete rest.account
    return rest
  })
}

/**
 * Money moved between two of the person's own methods, paying a card off
 * included. Recorded as a transfer, which no income, expense or report total
 * counts, so it moves balances without looking like spending.
 */
export async function moveMoney(profile, { from, to, amount, date, note = '' }) {
  const value = Math.abs(Number(amount))
  if (!from || !to || from.id === to.id || !(value > 0)) throw new Error('Incomplete transfer')
  const paying = to.account?.kind === 'credit'
  return db.transactions.add({
    profile,
    date,
    description: paying ? `Paid ${to.name}` : `Moved to ${to.name}`,
    amount: value,
    type: 'transfer',
    category: '',
    status: 'cleared',
    clientId: null,
    receiptUrl: null,
    notes: note.trim(),
    paymentMethodId: from.id,
    paymentMethod: from.name,
    toMethodId: to.id,
    toMethod: to.name,
    createdAt: new Date().toISOString(),
  })
}

export { methodFields } from './paymentMethods'
