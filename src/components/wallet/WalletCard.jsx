import PaymentMethodIcon from '../PaymentMethodIcon'
import { formatCurrency } from '../../lib/format'
import { ACCOUNT_KINDS } from '../../lib/paymentMethods'
import { figureOf } from '../../lib/wallet'

const KIND_LABEL = Object.fromEntries(ACCOUNT_KINDS.map((k) => [k.value, k.label]))

/**
 * One account as a card face. Everything worth knowing sits in the top strip
 * (mark, name, the figure), because in a stack the top strip is all that
 * shows. The bottom carries only what kind it is and the last four digits.
 * Dual never asks for a full card number, so there is none to show.
 */
export default function WalletCard({ position, tone = 'onyx', symbol }) {
  const { label, value } = figureOf(position)

  return (
    <span className="bfh-wcard" data-tone={tone}>
      <span className="bfh-wcard__top">
        <span className="bfh-wcard__brand">
          <span className="bfh-wcard__logo">
            <PaymentMethodIcon name={position.name} size={28} />
          </span>
          <span className="bfh-wcard__name">{position.name}</span>
        </span>
        <span className="bfh-wcard__figure">
          <span className="bfh-wcard__label">{label}</span>
          <span className="bfh-wcard__value">{formatCurrency(value, symbol)}</span>
        </span>
      </span>

      <span className="bfh-wcard__bottom">
        <span className="bfh-wcard__kind">{KIND_LABEL[position.kind]}</span>
        {position.last4 && (
          <span className="bfh-wcard__digits">
            <span aria-hidden="true">•••• </span>
            {position.last4}
          </span>
        )}
      </span>
    </span>
  )
}
