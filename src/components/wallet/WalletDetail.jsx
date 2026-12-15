import { IconArrowsExchange, IconCreditCardPay, IconPencil, IconRefresh } from '../icons'

import SignalBadge from '../SignalBadge'
import { formatCurrency, formatDate, formatDayMonth, timeAgo } from '../../lib/format'
import { HIGH_USAGE, figureOf } from '../../lib/wallet'
import { signedLabel } from '../../lib/txDisplay'

function Due({ position, symbol }) {
  if (!position.due || position.owed <= 0) return null
  const { days, date } = position.due
  const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`
  if (days <= 3) return <SignalBadge tone="warn">Payment due {when}, {formatDayMonth(date)}</SignalBadge>
  return (
    <p className="bfh-wdetail__line">
      Next payment due {formatDayMonth(date)}. {formatCurrency(position.owed, symbol)} owed.
    </p>
  )
}

/**
 * What sits under the chosen card: the figure in full, how sure Dual is of
 * it, three actions, and the last few entries that moved it.
 */
export default function WalletDetail({ position, activity, symbol, onMatch, onMove, onEdit }) {
  const credit = position.kind === 'credit'
  const { label, value } = figureOf(position)
  const { stale } = position
  const usage = credit && position.usage !== null ? position.usage : null

  return (
    <section className="bfh-wdetail" aria-label={`${position.name} details`} key={position.id}>
      <div className="bfh-wdetail__figure">
        <span className="bfh-wdetail__label">{credit && label === 'Available' ? 'Available credit' : label}</span>
        <span className="bfh-wdetail__value" data-negative={value < 0 || undefined}>
          {formatCurrency(value, symbol)}
        </span>
      </div>

      {usage !== null && (
        <div className="bfh-wdetail__usage">
          <span className="bfh-wdetail__track" aria-hidden="true">
            <span className="bfh-wdetail__fill" style={{ width: `${Math.min(usage, 1) * 100}%` }} />
          </span>
          <span className="bfh-wdetail__line">
            {formatCurrency(Math.max(position.owed, 0), symbol)} of {formatCurrency(position.limit, symbol)} used
            {usage >= HIGH_USAGE && `, ${Math.round(usage * 100)}%. Keeping it under 30% helps your credit score.`}
          </span>
        </div>
      )}

      {credit && <Due position={position} symbol={symbol} />}

      <p className="bfh-wdetail__fresh" data-stale={stale || undefined}>
        Matched to the app {timeAgo(position.asOf)}
        {position.entries > 0 && `, ${position.entries} ${position.entries === 1 ? 'entry' : 'entries'} since`}.
        {stale && ' Worth checking it again.'}
      </p>

      <div className="bfh-wdetail__actions">
        <button type="button" className="bfh-wdetail__action" onClick={onMatch}>
          <span className="bfh-wdetail__actionicon">
            <IconRefresh size={20} stroke={1.75} aria-hidden="true" />
          </span>
          Match
        </button>
        <button type="button" className="bfh-wdetail__action" onClick={onMove}>
          <span className="bfh-wdetail__actionicon">
            {credit ? (
              <IconCreditCardPay size={20} stroke={1.75} aria-hidden="true" />
            ) : (
              <IconArrowsExchange size={20} stroke={1.75} aria-hidden="true" />
            )}
          </span>
          {credit ? 'Pay card' : 'Move'}
        </button>
        <button type="button" className="bfh-wdetail__action" onClick={onEdit}>
          <span className="bfh-wdetail__actionicon">
            <IconPencil size={20} stroke={1.75} aria-hidden="true" />
          </span>
          Edit
        </button>
      </div>

      <div className="bfh-wdetail__activity">
        <h3 className="bfh-wdetail__heading">Latest activity</h3>
        {activity.length === 0 ? (
          <p className="bfh-wdetail__line">
            Nothing recorded with {position.name} yet. Pick it as the payment method on an entry and it shows here.
          </p>
        ) : (
          <ul className="bfh-wdetail__list">
            {activity.map(({ tx, flow }) => (
              <li key={tx.id ?? `${tx.date}-${tx.createdAt}`}>
                <span className="bfh-wdetail__desc">
                  <span className="bfh-wdetail__title">{tx.description || tx.category || 'Entry'}</span>
                  <span className="bfh-wdetail__date">{formatDate(tx.date)}</span>
                </span>
                <span className="bfh-wdetail__amount" data-in={flow > 0 || undefined}>
                  {signedLabel(flow, symbol)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
