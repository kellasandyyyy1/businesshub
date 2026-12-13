import { IconArrowsExchange, IconPlus, IconWallet } from '../components/icons'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'

import EmptyState from '../components/EmptyState'
import PaymentMethodIcon from '../components/PaymentMethodIcon'
import WalletDetail from '../components/wallet/WalletDetail'
import { AccountModal, MatchModal, MoveModal } from '../components/wallet/WalletModals'
import WalletStack from '../components/wallet/WalletStack'
import { useProfile } from '../context/ProfileContext'
import { db } from '../db/db'
import { useMethodList } from '../hooks/usePaymentMethods'
import useSettings from '../hooks/useSettings'
import { formatCurrency } from '../lib/format'
import { accountActivity, walletSummary } from '../lib/wallet'

/**
 * Wallet: what is in each account and what is owed on each card.
 *
 * Shared by both profiles, because the payment-method list is: the same GCash
 * pays for groceries and for a client lunch, and its balance is one number.
 */
export default function Wallet() {
  const { profile } = useProfile()
  const { symbol } = useSettings()
  const methods = useMethodList()
  const transactions = useLiveQuery(() => db.transactions.toArray(), [])

  // { type: 'track' | 'edit' | 'match' | 'move', method?, from?, to? }
  const [open, setOpen] = useState(null)
  const close = () => setOpen(null)
  const [selectedId, setSelectedId] = useState(null)

  const summary = useMemo(
    () => (methods && transactions ? walletSummary(methods, transactions) : null),
    [methods, transactions],
  )

  // Escape puts a chosen card back, unless a form is open over it.
  useEffect(() => {
    if (!selectedId || open) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedId(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedId, open])

  if (!summary) return <div className="bfh-page" />

  const byId = Object.fromEntries(methods.map((m) => [m.id, m]))
  const untracked = methods.filter((m) => m.active && !m.account)
  const movable = methods.filter((m) => m.active || m.account)
  const tracked = summary.accounts
  const positionOf = (id) => tracked.find((a) => a.id === id)
  // A card that stopped being tracked while chosen simply is not chosen.
  const selected = selectedId ? positionOf(selectedId) : null

  return (
    <div className="bfh-page bfh-wallet">
      <div className="bfh-block bfh-personalhead bfh-wallet__head">
        <h1 className="bfh-personalhead__title">Wallet</h1>
        {tracked.length > 0 && (
          <span className="bfh-wallet__headactions">
            <button type="button" className="bfh-btn-ghost" onClick={() => setOpen({ type: 'move' })}>
              <IconArrowsExchange size={14} stroke={1.75} aria-hidden="true" />
              Move money
            </button>
            {untracked.length > 0 && (
              <button
                type="button"
                className="bfh-btn-primary bfh-btn-primary--inline"
                onClick={() => setOpen({ type: 'track' })}
              >
                <IconPlus size={14} stroke={1.75} aria-hidden="true" />
                Add a card
              </button>
            )}
          </span>
        )}
      </div>

      {tracked.length === 0 ? (
        <div className="bfh-block">
          <EmptyState
            icon={IconWallet}
            heading="See what's in each account"
            body="Tell Dual what your bank, e-wallet or card shows today. Every entry you record against it after that keeps the balance up to date, and credit cards show what you can still spend."
            actionLabel={untracked.length ? 'Add a card' : undefined}
            onAction={untracked.length ? () => setOpen({ type: 'track' }) : undefined}
          />
        </div>
      ) : (
        <>
          <dl className="bfh-block bfh-wallet__totals">
            {summary.hasMoney && (
              <div>
                <dt>Money in accounts</dt>
                <dd data-negative={summary.onHand < 0 || undefined}>{formatCurrency(summary.onHand, symbol)}</dd>
              </div>
            )}
            {summary.hasCards && (
              <div>
                <dt>Owed on cards</dt>
                <dd>{formatCurrency(summary.owed, symbol)}</dd>
              </div>
            )}
            {summary.available !== null && (
              <div>
                <dt>Credit you can still use</dt>
                <dd>{formatCurrency(summary.available, symbol)}</dd>
              </div>
            )}
          </dl>

          <div className="bfh-block bfh-wallet__main" data-open={selected ? '' : undefined}>
            <WalletStack
              positions={tracked}
              selectedId={selected?.id ?? null}
              onSelect={setSelectedId}
              symbol={symbol}
            />

            <div className="bfh-wallet__side">
              {selected ? (
                <WalletDetail
                  position={selected}
                  activity={accountActivity(selected.id, transactions)}
                  symbol={symbol}
                  onMatch={() => setOpen({ type: 'match', method: byId[selected.id] })}
                  onMove={() =>
                    setOpen(
                      selected.kind === 'credit'
                        ? { type: 'move', to: selected.id }
                        : { type: 'move', from: selected.id },
                    )
                  }
                  onEdit={() => setOpen({ type: 'edit', method: byId[selected.id] })}
                />
              ) : (
                <p className="bfh-wallet__hint">
                  Tap a card to see what moved it, match it to your bank app, or pay it off. Balances are worked out
                  from what you record; Dual doesn't connect to your bank.
                </p>
              )}
            </div>
          </div>

          {untracked.length > 0 && (
            <section className="bfh-block bfh-wallet__others" aria-labelledby="wallet-others">
              <h2 id="wallet-others" className="bfh-wallet__subtitle">
                Not tracked yet
              </h2>
              <ul className="bfh-wallet__otherlist">
                {untracked.map((m) => (
                  <li key={m.id}>
                    <PaymentMethodIcon name={m.name} size={28} />
                    <span className="bfh-wallet__othername">{m.name}</span>
                    <button
                      type="button"
                      className="bfh-wallet__action"
                      onClick={() => setOpen({ type: 'track', method: m })}
                    >
                      Add to Wallet
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {(open?.type === 'track' || open?.type === 'edit') && (
        <AccountModal
          key={open.method?.id ?? 'new'}
          method={open.type === 'edit' ? open.method : null}
          position={open.type === 'edit' ? positionOf(open.method.id) : null}
          choices={open.method ? [open.method] : untracked}
          symbol={symbol}
          onClose={close}
        />
      )}
      {open?.type === 'match' && (
        <MatchModal method={open.method} position={positionOf(open.method.id)} symbol={symbol} onClose={close} />
      )}
      {open?.type === 'move' && (
        <MoveModal
          methods={movable}
          profile={profile}
          defaultFrom={open.from}
          defaultTo={open.to}
          symbol={symbol}
          onClose={close}
        />
      )}
    </div>
  )
}
