/**
 * Demo dataset for the landing page screenshots.
 *
 * Loaded in the browser through the Vite dev server by capture-screens.mjs,
 * never bundled into the app. Every name here is invented sample data: no
 * real person, client or company. Amounts are in pesos and dated relative to
 * the day the capture runs, so the charts always end "now".
 *
 * WARNING: seedDemo() clears the database it runs against. The capture
 * script runs it in a throwaway browser profile, never in yours.
 */
import { db, putSetting } from '/src/db/db.js'

const DAY = 86_400_000
const iso = (d) => d.toISOString().slice(0, 10)
const daysAgo = (n) => iso(new Date(Date.now() - n * DAY))
const daysAhead = (n) => iso(new Date(Date.now() + n * DAY))

/** A small deterministic random, so every capture shows the same figures. */
function rng(seed) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const CLIENTS = [
  { name: 'Bayview Bakeshop', company: 'Bayview Bakeshop', email: 'hello@bayview.example' },
  { name: 'Tala Coffee Bar', company: 'Tala Coffee Bar', email: 'orders@tala.example' },
  { name: 'Mira Events', company: 'Mira Events', email: 'team@mira.example' },
  { name: 'Pino Supply Co.', company: 'Pino Supply Co.', email: 'ap@pino.example' },
  { name: 'Alon Fitness', company: 'Alon Fitness', email: 'admin@alon.example' },
]

export async function seedDemo() {
  const tables = ['transactions', 'clients', 'invoices', 'budgets', 'goals', 'netWorth', 'aiCache', 'trash']
  await Promise.all(tables.map((t) => db.table(t).clear()))

  await putSetting('onboarded', true)
  await putSetting('activeMode', 'both')
  await putSetting('businessName', 'Linya Design Studio')
  await putSetting('userName', 'Sam')
  await putSetting('currency', 'PHP')
  await putSetting('symbol', '₱')
  await putSetting('locale', 'en-PH')
  await putSetting('openingBalance', 185000)
  await putSetting('personalOpeningBalance', 42000)
  await putSetting('lastExport', new Date(Date.now() - 3 * DAY).toISOString())

  const now = new Date().toISOString()
  const biz = (row) => ({ status: 'cleared', profile: 'business', createdAt: now, ...row })
  const own = (row) => ({ status: 'cleared', profile: 'personal', createdAt: now, ...row })

  // ---- Business ------------------------------------------------------------
  const clientIds = await db.clients.bulkAdd(
    CLIENTS.map((c) => ({ ...c, phone: '', notes: '', profile: 'business', createdAt: now })),
    { allKeys: true },
  )

  const r = rng(7)
  const tx = []
  // Six months of a small studio: client work in, rent, software and
  // contractors out, a growing trend so the charts have a shape.
  for (let m = 5; m >= 0; m--) {
    const base = m * 30
    const lift = 1 + (5 - m) * 0.08
    for (let i = 0; i < 3; i++) {
      const c = Math.floor(r() * CLIENTS.length)
      tx.push(
        biz({
          date: daysAgo(base + 4 + i * 8),
          description: `${CLIENTS[c].name} project`,
          amount: Math.round((38000 + r() * 30000) * lift / 100) * 100,
          type: 'income',
          category: 'Client Revenue',
          clientId: clientIds[c],
          paymentMethod: 'Bank Transfer',
        }),
      )
    }
    tx.push(
      biz({ date: daysAgo(base + 2), description: 'Studio rent', amount: 28000, type: 'expense', category: 'Office & Rent', paymentMethod: 'Bank Transfer' }),
      biz({ date: daysAgo(base + 6), description: 'Design software', amount: 3450, type: 'expense', category: 'Software & Subscriptions', paymentMethod: 'Visa' }),
      biz({ date: daysAgo(base + 9), description: 'Fiber internet', amount: 2699, type: 'expense', category: 'Internet & Comms', paymentMethod: 'GCash' }),
      biz({ date: daysAgo(base + 12), description: 'Freelance illustrator', amount: Math.round(12000 + r() * 8000), type: 'expense', category: 'Salaries & Contractors', paymentMethod: 'GCash' }),
      biz({ date: daysAgo(base + 15), description: 'Client lunch', amount: Math.round(1800 + r() * 1500), type: 'expense', category: 'Meals & Entertainment', paymentMethod: 'Mastercard' }),
      biz({ date: daysAgo(base + 18), description: 'Ads for open slots', amount: Math.round(4000 + r() * 3000), type: 'expense', category: 'Marketing', paymentMethod: 'Visa' }),
      biz({ date: daysAgo(base + 20), description: 'Owner draw', amount: 30000, type: 'expense', category: 'Owner Draw / Salary', paymentMethod: 'Bank Transfer' }),
    )
  }
  tx.push(
    biz({ date: daysAgo(1), description: 'Grab to client site', amount: 386, type: 'expense', category: 'Travel & Transport', paymentMethod: 'GrabPay' }),
    biz({ date: daysAgo(0), description: 'Tala Coffee Bar retainer', amount: 25000, type: 'income', category: 'Retainers', clientId: clientIds[1], paymentMethod: 'GCash' }),
  )

  // ---- Personal ------------------------------------------------------------
  const p = rng(11)
  for (let m = 5; m >= 0; m--) {
    const base = m * 30
    tx.push(
      own({ date: daysAgo(base + 20), description: 'Draw from studio', amount: 30000, type: 'income', category: 'Business Draw', paymentMethod: 'Bank Transfer' }),
      own({ date: daysAgo(base + 10), description: 'Weekend workshop', amount: Math.round(6000 + p() * 4000), type: 'income', category: 'Freelance', paymentMethod: 'GCash' }),
      own({ date: daysAgo(base + 3), description: 'Condo rent', amount: 14500, type: 'expense', category: 'Housing & Rent', paymentMethod: 'Bank Transfer' }),
      own({ date: daysAgo(base + 5), description: 'Groceries', amount: Math.round(3200 + p() * 1400), type: 'expense', category: 'Food & Groceries', paymentMethod: 'Maya' }),
      own({ date: daysAgo(base + 12), description: 'Groceries', amount: Math.round(2600 + p() * 1400), type: 'expense', category: 'Food & Groceries', paymentMethod: 'GCash' }),
      own({ date: daysAgo(base + 8), description: 'Jeep and MRT', amount: Math.round(900 + p() * 500), type: 'expense', category: 'Transportation', paymentMethod: 'Cash' }),
      own({ date: daysAgo(base + 14), description: 'Streaming', amount: 549, type: 'expense', category: 'Subscriptions', paymentMethod: 'Visa' }),
      own({ date: daysAgo(base + 16), description: 'Dinner out', amount: Math.round(1200 + p() * 1300), type: 'expense', category: 'Entertainment', paymentMethod: 'Mastercard' }),
      own({ date: daysAgo(base + 22), description: 'To emergency fund', amount: 5000, type: 'expense', category: 'Savings Transfer', paymentMethod: 'GoTyme' }),
    )
  }
  tx.push(
    own({ date: daysAgo(0), description: 'Lunch', amount: 500, type: 'expense', category: 'Food & Groceries', paymentMethod: 'GCash' }),
    own({ date: daysAgo(2), description: 'Pharmacy', amount: 860, type: 'expense', category: 'Healthcare', paymentMethod: 'Cash' }),
  )
  await db.transactions.bulkAdd(tx)

  // ---- Invoices ------------------------------------------------------------
  const invoice = (n, c, status, issued, due, items, extra = {}) => {
    const lines = items.map(([description, quantity, rate]) => ({ description, quantity, rate, amount: quantity * rate }))
    const subtotal = lines.reduce((s, l) => s + l.amount, 0)
    return {
      clientId: clientIds[c],
      invoiceNumber: `INV-${String(n).padStart(4, '0')}`,
      status,
      items: lines,
      subtotal,
      tax: 0,
      discount: 0,
      total: subtotal,
      taxRate: 0,
      discountRate: 0,
      issueDate: issued,
      dueDate: due,
      notes: '',
      profile: 'business',
      createdAt: new Date(issued).toISOString(),
      sentAt: status === 'draft' ? null : new Date(issued).toISOString(),
      paidAt: status === 'paid' ? new Date(due).toISOString() : null,
      ...extra,
    }
  }
  await db.invoices.bulkAdd([
    invoice(1041, 0, 'paid', daysAgo(52), daysAgo(37), [['Packaging redesign', 1, 48000]]),
    invoice(1042, 2, 'paid', daysAgo(40), daysAgo(25), [['Event identity kit', 1, 36500]]),
    invoice(1043, 3, 'overdue', daysAgo(30), daysAgo(6), [['Catalog layout', 24, 1250]]),
    invoice(1044, 1, 'sent', daysAgo(9), daysAhead(6), [['Menu boards', 4, 7500], ['Social templates', 1, 12000]]),
    invoice(1045, 4, 'viewed', daysAgo(5), daysAhead(10), [['Brand refresh, phase 1', 1, 54000]]),
    invoice(1046, 0, 'draft', daysAgo(1), daysAhead(14), [['Holiday box art', 1, 22000]]),
  ])

  // ---- Budgets -------------------------------------------------------------
  await db.budgets.bulkAdd([
    { name: 'Marketing', category: 'Marketing', amount: 8000, period: 'monthly', profile: 'business', createdAt: now },
    { name: 'Software', category: 'Software & Subscriptions', amount: 4000, period: 'monthly', profile: 'business', createdAt: now },
    { name: 'Food & Groceries', category: 'Food & Groceries', amount: 8000, period: 'monthly', profile: 'personal', createdAt: now },
    { name: 'Entertainment', category: 'Entertainment', amount: 3000, period: 'monthly', profile: 'personal', createdAt: now },
    { name: 'Transportation', category: 'Transportation', amount: 2000, period: 'monthly', profile: 'personal', createdAt: now },
    { name: 'Subscriptions', category: 'Subscriptions', amount: 600, period: 'monthly', profile: 'personal', createdAt: now },
  ])

  // ---- Goals and net worth -------------------------------------------------
  await db.goals.bulkAdd([
    { name: 'Emergency fund', target: 120000, current: 78000, deadline: daysAhead(160), notes: '', profile: 'personal', createdAt: now },
    { name: 'New laptop', target: 85000, current: 52000, deadline: daysAhead(75), notes: '', profile: 'personal', createdAt: now },
    { name: 'Japan trip', target: 90000, current: 21500, deadline: daysAhead(270), notes: '', profile: 'personal', createdAt: now },
  ])
  await db.netWorth.bulkAdd([
    { type: 'asset', name: 'Savings account', category: 'Cash & Savings', amount: 96000, notes: '', profile: 'personal', updatedAt: now },
    { type: 'asset', name: 'E-wallets', category: 'Cash & Savings', amount: 14200, notes: '', profile: 'personal', updatedAt: now },
    { type: 'asset', name: 'Index fund', category: 'Investments', amount: 135000, notes: '', profile: 'personal', updatedAt: now },
    { type: 'liability', name: 'Credit card', category: 'Credit Cards', amount: 18400, notes: '', profile: 'personal', updatedAt: now },
    { type: 'liability', name: 'Laptop installment', category: 'Loans', amount: 24000, notes: '', profile: 'personal', updatedAt: now },
  ])

  // Every one-time hint and banner is dismissed, so the screens show the
  // product rather than its onboarding.
  for (const key of [
    'dual-install-dismissed',
    'dual-ai-hint-dismissed',
    'dual-howto-dismissed',
    'dual-mode-hint-dismissed',
  ]) {
    localStorage.setItem(key, 'true')
  }
  localStorage.setItem('dual-open-count', '20')
  localStorage.setItem('dual-onboarded', '1')
  return true
}
