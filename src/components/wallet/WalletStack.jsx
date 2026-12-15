import { formatCurrency } from '../../lib/format'
import useElementWidth from '../../hooks/useElementWidth'
import { CARD_TONES, figureOf } from '../../lib/wallet'
import WalletCard from './WalletCard'

/* How much of each card shows in the stack: enough for the top strip, so the
   mark, the name and the figure of every card are readable at once. */
const PEEK = 62
/* Below a chosen card the rest tuck into a pile, each a thin edge. */
const PILE_GAP = 18
const PILE_STEP = 9
const PILE_SLICE = 14

/**
 * Cards the way a phone wallet holds them. At rest they overlap in a stack,
 * each showing its top strip. Tapping one brings it to the top, full size,
 * and the others drop into a pile beneath it; tapping the pile, or the card
 * again, deals them back out.
 *
 * Every card is laid out absolutely from one measured width, so each move
 * between the two arrangements is a transform the browser can animate.
 */
export default function WalletStack({ positions, selectedId, onSelect, symbol }) {
  const [ref, width] = useElementWidth(360)
  const height = Math.round(width / 1.586)
  const chosen = positions.findIndex((p) => p.id === selectedId)
  const others = positions.length - 1

  const stackHeight =
    chosen === -1
      ? (positions.length - 1) * PEEK + height
      : height + (others > 0 ? PILE_GAP + (others - 1) * PILE_STEP + PILE_SLICE : 0)

  let pileIndex = 0
  return (
    <div className="bfh-wstack" ref={ref} style={{ height: stackHeight }} data-open={chosen !== -1 || undefined}>
      {positions.map((position, i) => {
        const tone = CARD_TONES[i % CARD_TONES.length]
        const isChosen = i === chosen
        const inPile = chosen !== -1 && !isChosen
        const j = inPile ? pileIndex++ : 0

        const y = chosen === -1 ? i * PEEK : isChosen ? 0 : height + PILE_GAP + j * PILE_STEP
        const { label, value } = figureOf(position)

        return (
          <button
            key={position.id}
            type="button"
            className="bfh-wstack__card"
            data-pile={inPile || undefined}
            data-chosen={isChosen || undefined}
            style={{
              '--y': `${y}px`,
              '--s': inPile ? 1 - (others - j) * 0.02 : 1,
              '--slice': `${PILE_SLICE}px`,
              height,
              zIndex: isChosen ? 100 : inPile ? j : i,
            }}
            onClick={() => onSelect(isChosen || inPile ? null : position.id)}
            aria-expanded={chosen === -1 ? false : isChosen}
            aria-label={
              inPile
                ? 'Show all cards'
                : `${position.name}, ${label.toLowerCase()} ${formatCurrency(value, symbol)}${isChosen ? ', tap to put back' : ''}`
            }
            tabIndex={inPile && j > 0 ? -1 : 0}
          >
            <WalletCard position={position} tone={tone} symbol={symbol} />
          </button>
        )
      })}
    </div>
  )
}
