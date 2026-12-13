import {
  IconArrowsExchange,
  IconChartBar,
  IconCheck,
  IconFileInvoice,
  IconPigMoney,
  IconSparkles,
  IconTarget,
  IconTargetArrow,
  IconTrendingDown,
  IconUser,
  IconX,
} from '../icons'
import { useEffect, useState } from 'react'

import { categoryIcon } from '../../config/categoryIcons'
import { formatCurrency, formatDate } from '../../lib/format'
import { signedLabel } from '../../lib/txDisplay'

/** How long "Saved." stays up before the card folds away. */
const SAVED_HOLD_MS = 1500

const PERIOD_SUFFIX = { monthly: '/ mo', quarterly: '/ qtr', yearly: '/ yr' }
const PERIOD_WORD = { monthly: 'Monthly', quarterly: 'Quarterly', yearly: 'Yearly' }
const TYPE_WORD = { income: 'Income', expense: 'Expense', transfer: 'Transfer' }
const SIDE_WORD = { business: 'Business', personal: 'Personal' }

const dayLabel = (iso) => (iso === new Date().toISOString().slice(0, 10) ? 'Today' : formatDate(iso))
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)

/**
 * What each kind of card says. Every card has the same anatomy: an eyebrow,
 * an icon, a title with one quiet line under it, the figure, and then the
 * details as a short labelled list, so nothing important hides behind an
 * ellipsis and the person learns to read one card and can read them all.
 */
function describe(card, { symbol, categoryIcons }) {
  const { prefill: p, existing } = card
  const money = (v) => formatCurrency(v, symbol)

  switch (card.type) {
    case 'ADD_TRANSACTION': {
      const amount = Number(p.amount) || 0
      const signed = p.type === 'income' ? amount : p.type === 'expense' ? -amount : 0
      return {
        eyebrow: 'Add transaction',
        Icon: categoryIcon(categoryIcons[p.category]),
        title: p.category || p.description || 'Transaction',
        subtitle: p.category ? p.description : null,
        fields: [
          ['Type', TYPE_WORD[p.type]],
          ['Date', dayLabel(p.date)],
          ['Profile', SIDE_WORD[p.profile]],
        ],
        figure: amount > 0 ? signedLabel(signed, symbol) : 'Not set',
        tone: p.type === 'income' ? 'pos' : null,
        saveLabel: 'Save',
      }
    }
    case 'UPDATE_GOAL':
      return {
        eyebrow: existing ? 'Update goal' : 'New goal',
        Icon: IconTarget,
        title: p.name || 'Savings goal',
        subtitle: 'Savings goal',
        fields: [
          existing && Number(existing.target) !== p.target && ['Target was', money(existing.target)],
          ['Deadline', p.deadline ? formatDate(p.deadline) : 'None'],
          p.current > 0 && ['Saved so far', money(p.current)],
        ],
        figure: p.target ? money(p.target) : 'Not set',
        saveLabel: existing ? 'Update' : 'Save',
      }
    case 'ADD_SAVINGS_ENTRY':
      return {
        eyebrow: 'Savings deposit',
        Icon: IconPigMoney,
        title: existing ? existing.name : p.goalName || 'Savings',
        subtitle: 'Deposit',
        fields: [
          ['Date', dayLabel(p.date)],
          existing && ['Balance', `${money(existing.current ?? 0)} → ${money((Number(existing.current) || 0) + p.amount)}`],
        ],
        figure: p.amount ? signedLabel(p.amount, symbol) : 'Not set',
        tone: 'pos',
        saveLabel: 'Save',
        fixLabel: 'Create goal',
      }
    case 'SET_BUDGET':
      return {
        eyebrow: existing ? 'Update budget' : 'Set budget',
        Icon: p.category ? categoryIcon(categoryIcons[p.category]) : IconTargetArrow,
        title: p.category || 'Budget',
        subtitle: 'Spending limit',
        fields: [
          ['Repeats', PERIOD_WORD[p.period]],
          ['Profile', 'Business'],
          existing && ['Was', money(existing.amount)],
        ],
        figure: p.amount ? `${money(p.amount)} ${PERIOD_SUFFIX[p.period]}` : 'Not set',
        saveLabel: existing ? 'Update' : 'Save',
      }
    case 'ADD_INVOICE':
      return {
        eyebrow: 'New invoice',
        Icon: IconFileInvoice,
        title: p.clientName || 'Client',
        subtitle: clip(p.description || '', 60) || null,
        fields: [
          ['Due', formatDate(p.dueDate)],
          p.rate && p.tax > 0 && ['Subtotal', money(p.subtotal)],
          p.rate && p.tax > 0 && ['Tax', `${p.taxRate}%`],
        ],
        figure: p.rate ? money(p.total) : 'Not set',
        badge: 'Draft',
        saveLabel: 'Save draft',
      }
    case 'ADD_CLIENT':
      return {
        eyebrow: 'Add client',
        Icon: IconUser,
        title: p.name || 'Client',
        subtitle: p.company !== p.name ? p.company : null,
        fields: [
          p.email && ['Email', p.email],
          p.phone && ['Phone', p.phone],
          ['Profile', 'Business'],
        ],
        figure: null,
        saveLabel: 'Save client',
      }
    case 'ADD_TRANSFER':
      return {
        eyebrow: 'Transfer',
        Icon: IconArrowsExchange,
        title: 'Business → Personal',
        subtitle: 'Owner draw or salary',
        fields: [['Date', dayLabel(p.date)]],
        figure: p.amount ? money(p.amount) : 'Not set',
        note: 'Recorded on both sides: an expense to the business, income to you.',
        saveLabel: 'Save',
      }
    case 'UPDATE_NET_WORTH':
      return {
        eyebrow: existing ? 'Update net worth' : 'Net worth entry',
        Icon: p.type === 'liability' ? IconTrendingDown : IconChartBar,
        title: p.name || 'Entry',
        subtitle: p.category || null,
        fields: [
          ['Kind', p.type === 'liability' ? 'Liability' : 'Asset'],
          existing && ['Was', money(existing.amount)],
        ],
        figure: p.amount ? signedLabel(p.type === 'liability' ? -p.amount : p.amount, symbol) : 'Not set',
        tone: p.type === 'liability' ? null : 'pos',
        saveLabel: existing ? 'Update' : 'Save',
      }
    default:
      return null
  }
}

/**
 * What the assistant understood, shown before anything is written. The person
 * reads it, then saves, edits it in the full form, or dismisses it, nothing
 * is stored until they tap Save, and an ignored card simply stays put.
 *
 * `card.status` is owned by the assistant: pending → saving → saved, or
 * dismissed, or error. Folding away after "Saved." is the card's own business.
 * A card with a `problem` cannot be saved as it stands, so its main button
 * opens the form instead of saving a guess.
 */
export default function ActionConfirmCard({ card, symbol, categoryIcons = {}, canEdit, onSave, onEdit, onDismiss }) {
  const { status, problem } = card
  const [folded, setFolded] = useState(false)

  useEffect(() => {
    if (status !== 'saved') return undefined
    const timer = setTimeout(() => setFolded(true), SAVED_HOLD_MS)
    return () => clearTimeout(timer)
  }, [status])

  const view = describe(card, { symbol, categoryIcons })
  if (!view) return null
  const { Icon } = view
  const collapsed = status === 'dismissed' || folded
  const fields = view.fields.filter(Boolean).filter(([, value]) => value)

  return (
    <div className="bfh-confirm" data-state={collapsed ? 'collapsed' : status} aria-hidden={collapsed || undefined}>
      <div className="bfh-confirm__inner">
        <section className="bfh-confirm__card" aria-label={view.eyebrow}>
          {status === 'saved' ? (
            <p className="bfh-confirm__saved" role="status">
              <IconCheck size={16} stroke={2} aria-hidden="true" />
              Saved.
            </p>
          ) : (
            <>
              <header className="bfh-confirm__head">
                <span className="bfh-confirm__eyebrow">
                  <IconSparkles size={13} aria-hidden="true" />
                  {view.eyebrow}
                  {view.badge && <span className="bfh-confirm__badge">{view.badge}</span>}
                </span>
                <button
                  type="button"
                  className="bfh-confirm__close"
                  onClick={() => onDismiss(card.id)}
                  disabled={status === 'saving'}
                  aria-label="Dismiss, do not save"
                >
                  <IconX size={13} stroke={1.75} aria-hidden="true" />
                </button>
              </header>

              <div className="bfh-confirm__details">
                <span className="bfh-confirm__icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <span className="bfh-confirm__body">
                  <span className="bfh-confirm__name">{view.title}</span>
                  {view.subtitle && <span className="bfh-confirm__meta">{view.subtitle}</span>}
                </span>
                {view.figure && (
                  <span className="bfh-confirm__amount" data-tone={view.tone ?? undefined}>
                    {view.figure}
                  </span>
                )}
              </div>

              {fields.length > 0 && (
                <dl className="bfh-confirm__fields">
                  {fields.map(([label, value]) => (
                    <div className="bfh-confirm__field" key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              )}

              {view.note && !problem && <p className="bfh-confirm__note">{view.note}</p>}
              {problem && <p className="bfh-confirm__note bfh-confirm__note--warn">{problem}</p>}
              {status === 'error' && (
                <p className="bfh-confirm__note bfh-confirm__note--warn" role="alert">
                  Could not save. Try again{canEdit ? ', or edit it in the form' : ''}.
                </p>
              )}

              <div className="bfh-confirm__actions">
                {status === 'saving' ? (
                  <span className="bfh-confirm__saving" role="status">
                    Saving
                    <span className="bfh-assist__dots" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </span>
                  </span>
                ) : (
                  <>
                    {canEdit && !problem && (
                      <button type="button" className="bfh-confirm__edit" onClick={() => onEdit(card)}>
                        Edit
                      </button>
                    )}
                    {!problem ? (
                      <button type="button" className="bfh-confirm__save" onClick={() => onSave(card)}>
                        <IconCheck size={13} stroke={2} aria-hidden="true" />
                        {view.saveLabel}
                      </button>
                    ) : canEdit ? (
                      <button type="button" className="bfh-confirm__save" onClick={() => onEdit(card)}>
                        {view.fixLabel ?? 'Complete in form'}
                      </button>
                    ) : (
                      <button type="button" className="bfh-confirm__edit" onClick={() => onDismiss(card.id)}>
                        Dismiss
                      </button>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
