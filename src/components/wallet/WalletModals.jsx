import { useEffect, useRef, useState } from 'react'

import { useToast } from '../../context/ToastContext'
import useFocusTrap from '../../hooks/useFocusTrap'
import { formatCurrency } from '../../lib/format'
import { matchBalance, moveMoney, saveAccount, stopTracking } from '../../lib/methodStore'
import { ACCOUNT_KINDS, guessAccountKind } from '../../lib/paymentMethods'
import { short } from '../../lib/toastCopy'
import { localDate } from '../../lib/wallet'

const SAVE_FAIL = "Couldn't save. Try again."

/** The modal frame every Wallet form shares: Escape and the backdrop close it. */
function Frame({ label, title, onClose, onSubmit, children, foot }) {
  const trapRef = useFocusTrap()

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className="bfh-modal" role="dialog" aria-modal="true" aria-label={label}>
      <button type="button" className="bfh-modal__backdrop" aria-label="Close" onClick={onClose} />
      <form className="bfh-modal__panel" ref={trapRef} onSubmit={onSubmit} noValidate>
        <header className="bfh-modal__head">
          <h2 className="bfh-panel__title">{title}</h2>
        </header>
        <div className="bfh-form">{children}</div>
        <footer className="bfh-modal__foot">{foot}</footer>
      </form>
    </div>
  )
}

function MoneyInput({ symbol, value, onChange, inputRef, label }) {
  return (
    <span className="bfh-moneyfield">
      <span className="bfh-moneyfield__symbol" aria-hidden="true">
        {symbol}
      </span>
      <input
        ref={inputRef}
        type="number"
        inputMode="decimal"
        step="0.01"
        value={value}
        onChange={onChange}
        aria-label={label}
      />
    </span>
  )
}

const asNumber = (text) => (String(text).trim() === '' ? NaN : Number(text))

/* ---- Track an account, or edit one ------------------------------------------- */

/**
 * `method` is the method being edited, or null to pick one from `choices`.
 * `position` is its worked-out figure, so editing starts from what the card
 * shows; leaving that figure alone keeps the old anchor and its history.
 */
export function AccountModal({ method, position, choices = [], symbol, onClose }) {
  const toast = useToast()
  const editing = Boolean(method?.account)
  const [pickedId, setPickedId] = useState(method?.id ?? choices[0]?.id ?? '')
  const target = method ?? choices.find((m) => m.id === pickedId) ?? null

  const startFigure = editing ? (position?.kind === 'credit' ? position.owed : position?.balance) : null
  const [form, setForm] = useState(() => ({
    kind: method?.account?.kind ?? guessAccountKind(target?.name),
    balance: startFigure != null ? String(Math.round(startFigure * 100) / 100) : '',
    limit: method?.account?.limit ? String(method.account.limit) : '',
    dueDay: method?.account?.dueDay ? String(method.account.dueDay) : '',
    last4: method?.account?.last4 ?? '',
  }))
  const [errors, setErrors] = useState({})
  const firstField = useRef(null)

  useEffect(() => {
    firstField.current?.focus()
  }, [])

  // A different method picked means a different first guess at its kind.
  const pick = (id) => {
    setPickedId(id)
    const next = choices.find((m) => m.id === id)
    setForm((f) => ({ ...f, kind: guessAccountKind(next?.name) }))
  }

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const credit = form.kind === 'credit'

  const onSubmit = async (e) => {
    e.preventDefault()
    const next = {}
    const balance = asNumber(form.balance)
    const limit = asNumber(form.limit)
    const dueDay = asNumber(form.dueDay)

    if (!target) next.method = 'Pick a payment method'
    if (Number.isNaN(balance)) next.balance = credit ? 'Enter what you owe, 0 if nothing' : 'Enter the balance, 0 if empty'
    if (credit && (Number.isNaN(limit) || limit <= 0)) next.limit = 'Enter the credit limit'
    if (credit && form.dueDay && !(Number.isInteger(dueDay) && dueDay >= 1 && dueDay <= 31)) next.dueDay = 'A day from 1 to 31'
    if (form.last4 && !/^\d{4}$/.test(form.last4)) next.last4 = 'Exactly 4 digits, or leave it empty'

    setErrors(next)
    if (Object.keys(next).length) return

    // Untouched means the person did not state a new figure: keep the anchor.
    const restate = !editing || String(form.balance) !== String(Math.round(startFigure * 100) / 100) || form.kind !== method.account.kind
    try {
      await saveAccount(
        target.id,
        {
          kind: form.kind,
          balance,
          limit: credit ? limit : null,
          dueDay: credit && form.dueDay ? dueDay : null,
          last4: form.last4,
        },
        { restate },
      )
    } catch {
      toast.error(SAVE_FAIL)
      return
    }
    toast.success(editing ? `${short(target.name)} updated` : `Tracking ${short(target.name)}`)
    onClose()
  }

  const untrack = async () => {
    try {
      await stopTracking(method.id)
    } catch {
      toast.error(SAVE_FAIL)
      return
    }
    toast.info(`${short(method.name)} is no longer tracked. Its entries are kept.`)
    onClose()
  }

  return (
    <Frame
      label={editing ? 'Edit account' : 'Track an account'}
      title={editing ? `Edit ${target?.name ?? 'account'}` : 'Track a balance'}
      onClose={onClose}
      onSubmit={onSubmit}
      foot={
        <>
          {editing && (
            <button type="button" className="bfh-btn-ghost bfh-modal__delete bfh-btn--dashed" onClick={untrack}>
              Stop tracking
            </button>
          )}
          <button type="button" className="bfh-btn-text" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="bfh-btn-primary">
            {editing ? 'Save' : 'Start tracking'}
          </button>
        </>
      }
    >
      {!method && (
        <label className="bfh-formfield bfh-formfield--wide">
          <span className="bfh-fieldlabel">Payment method</span>
          <select ref={firstField} value={pickedId} onChange={(e) => pick(e.target.value)}>
            {choices.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          {errors.method && <span className="bfh-formerror">{errors.method}</span>}
        </label>
      )}

      <div className="bfh-formfield bfh-formfield--wide">
        <span className="bfh-fieldlabel">What is it?</span>
        <div className="bfh-segment bfh-segment--fill bfh-wallet__kinds" role="radiogroup" aria-label="Account type">
          {ACCOUNT_KINDS.map((k) => (
            <button
              key={k.value}
              type="button"
              role="radio"
              className="bfh-segment__option"
              aria-checked={form.kind === k.value}
              onClick={() => setForm((f) => ({ ...f, kind: k.value }))}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>

      <label className="bfh-formfield bfh-formfield--wide">
        <span className="bfh-fieldlabel">{credit ? 'Amount you owe right now' : 'Balance right now'}</span>
        <MoneyInput
          symbol={symbol}
          value={form.balance}
          onChange={set('balance')}
          inputRef={method ? firstField : undefined}
          label={credit ? 'Amount owed' : 'Balance'}
        />
        <span className="bfh-fieldhint">
          {credit
            ? 'From your card app or latest statement. Entries you record from now on move it.'
            : 'Copy it from your bank or e-wallet app. Entries you record from now on move it.'}
        </span>
        {errors.balance && <span className="bfh-formerror">{errors.balance}</span>}
      </label>

      {credit && (
        <>
          <label className="bfh-formfield">
            <span className="bfh-fieldlabel">Credit limit</span>
            <MoneyInput symbol={symbol} value={form.limit} onChange={set('limit')} label="Credit limit" />
            {errors.limit && <span className="bfh-formerror">{errors.limit}</span>}
          </label>
          <label className="bfh-formfield">
            <span className="bfh-fieldlabel">
              Payment due day <span className="bfh-fieldlabel__optional">optional</span>
            </span>
            <input type="number" inputMode="numeric" min="1" max="31" placeholder="e.g. 15" value={form.dueDay} onChange={set('dueDay')} />
            {errors.dueDay && <span className="bfh-formerror">{errors.dueDay}</span>}
          </label>
        </>
      )}

      {form.kind !== 'cash' && (
        <label className="bfh-formfield bfh-formfield--wide">
          <span className="bfh-fieldlabel">
            Last 4 digits <span className="bfh-fieldlabel__optional">optional, to tell cards apart</span>
          </span>
          <input
            inputMode="numeric"
            maxLength={4}
            autoComplete="off"
            placeholder="1234"
            value={form.last4}
            onChange={(e) => setForm((f) => ({ ...f, last4: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
          />
          {errors.last4 && <span className="bfh-formerror">{errors.last4}</span>}
        </label>
      )}
    </Frame>
  )
}

/* ---- Match my balance ---------------------------------------------------------- */

export function MatchModal({ method, position, symbol, onClose }) {
  const toast = useToast()
  const credit = position.kind === 'credit'
  const estimate = credit ? position.owed : position.balance
  const [value, setValue] = useState('')
  const [error, setError] = useState(null)
  const field = useRef(null)

  useEffect(() => {
    field.current?.focus()
  }, [])

  const actual = asNumber(value)
  const gap = Number.isNaN(actual) ? null : Math.round((actual - estimate) * 100) / 100

  const onSubmit = async (e) => {
    e.preventDefault()
    if (Number.isNaN(actual)) return setError(credit ? 'Enter what the app says you owe' : 'Enter the balance the app shows')
    try {
      await matchBalance(method.id, actual)
    } catch {
      toast.error(SAVE_FAIL)
      return
    }
    toast.success(`${short(method.name)} matched`)
    onClose()
  }

  return (
    <Frame
      label="Match balance"
      title={`Match ${method.name}`}
      onClose={onClose}
      onSubmit={onSubmit}
      foot={
        <>
          <button type="button" className="bfh-btn-text" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="bfh-btn-primary">
            Match
          </button>
        </>
      }
    >
      <p className="bfh-wallet__estimate bfh-formfield--wide">
        Dual's estimate: <strong>{formatCurrency(estimate, symbol)}</strong> {credit ? 'owed' : ''}
      </p>
      <label className="bfh-formfield bfh-formfield--wide">
        <span className="bfh-fieldlabel">{credit ? 'What your card app says you owe' : 'What your app shows now'}</span>
        <MoneyInput symbol={symbol} value={value} onChange={(e) => setValue(e.target.value)} inputRef={field} label="Actual figure" />
        {error && <span className="bfh-formerror">{error}</span>}
        {gap !== null && (
          <span className="bfh-fieldhint" role="status">
            {gap === 0
              ? 'Spot on. Nothing was missed.'
              : `${formatCurrency(Math.abs(gap), symbol)} ${gap > 0 ? 'more' : 'less'} than Dual worked out. Usually an entry that wasn't recorded, a fee or interest. The new figure replaces the estimate; no entry is added.`}
          </span>
        )}
      </label>
    </Frame>
  )
}

/* ---- Move money, paying a card off included -------------------------------------- */

export function MoveModal({ methods, profile, defaultFrom, defaultTo, symbol, onClose }) {
  const toast = useToast()
  const [form, setForm] = useState({
    from: defaultFrom ?? methods.find((m) => m.account && m.account.kind !== 'credit')?.id ?? methods[0]?.id ?? '',
    to: defaultTo ?? '',
    amount: '',
    date: localDate(),
    note: '',
  })
  const [errors, setErrors] = useState({})
  const amountRef = useRef(null)

  useEffect(() => {
    amountRef.current?.focus()
  }, [])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const from = methods.find((m) => m.id === form.from)
  const to = methods.find((m) => m.id === form.to)
  const paying = to?.account?.kind === 'credit'

  const onSubmit = async (e) => {
    e.preventDefault()
    const next = {}
    const amount = asNumber(form.amount)
    if (!from) next.from = 'Pick where the money comes from'
    if (!to) next.to = 'Pick where it goes'
    else if (to.id === from?.id) next.to = 'Pick a different account'
    if (Number.isNaN(amount) || amount <= 0) next.amount = 'Enter an amount above 0'
    if (!form.date) next.date = 'Pick a date'
    setErrors(next)
    if (Object.keys(next).length) return

    try {
      await moveMoney(profile, { from, to, amount, date: form.date, note: form.note })
    } catch {
      toast.error(SAVE_FAIL)
      return
    }
    toast.success(paying ? `${formatCurrency(amount, symbol)} paid to ${short(to.name)}` : `${formatCurrency(amount, symbol)} moved to ${short(to.name)}`)
    onClose()
  }

  const option = (m) => (
    <option key={m.id} value={m.id}>
      {m.name}
      {m.account?.last4 ? ` ·${m.account.last4}` : ''}
    </option>
  )

  return (
    <Frame
      label={paying ? 'Pay a card' : 'Move money'}
      title={paying ? `Pay ${to.name}` : 'Move money'}
      onClose={onClose}
      onSubmit={onSubmit}
      foot={
        <>
          <button type="button" className="bfh-btn-text" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="bfh-btn-primary">
            {paying ? 'Record payment' : 'Record move'}
          </button>
        </>
      }
    >
      <label className="bfh-formfield">
        <span className="bfh-fieldlabel">From</span>
        <select value={form.from} onChange={set('from')}>
          {methods.map(option)}
        </select>
        {errors.from && <span className="bfh-formerror">{errors.from}</span>}
      </label>
      <label className="bfh-formfield">
        <span className="bfh-fieldlabel">To</span>
        <select value={form.to} onChange={set('to')}>
          <option value="">Select…</option>
          {methods.filter((m) => m.id !== form.from).map(option)}
        </select>
        {errors.to && <span className="bfh-formerror">{errors.to}</span>}
      </label>
      <label className="bfh-formfield">
        <span className="bfh-fieldlabel">Amount</span>
        <MoneyInput symbol={symbol} value={form.amount} onChange={set('amount')} inputRef={amountRef} label="Amount" />
        {errors.amount && <span className="bfh-formerror">{errors.amount}</span>}
      </label>
      <label className="bfh-formfield">
        <span className="bfh-fieldlabel">Date</span>
        <input type="date" value={form.date} onChange={set('date')} />
        {errors.date && <span className="bfh-formerror">{errors.date}</span>}
      </label>
      <label className="bfh-formfield bfh-formfield--wide">
        <span className="bfh-fieldlabel">
          Note <span className="bfh-fieldlabel__optional">optional</span>
        </span>
        <input value={form.note} onChange={set('note')} placeholder={paying ? 'e.g. November statement' : 'e.g. Cash-in for the week'} />
        <span className="bfh-fieldhint">
          Recorded as a transfer: it moves both balances but is not counted as income or spending.
        </span>
      </label>
    </Frame>
  )
}
