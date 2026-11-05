import { useMemo } from 'react'

import useElementWidth from '../../hooks/useElementWidth'
import { formatDayMonth } from '../../lib/format'
import { bucketSeries } from '../../lib/sparkline'

/** Dot grid: a dot and its gap. The dot count per column is the value. */
const PITCH = 7
const RADIUS = 2.4
const ROWS = 6
const MAX_COLUMNS = 16

/**
 * A halftone bar chart: each column is a stack of dots, as many as its share of
 * the tallest column. Drawn at real pixel size, so the dots stay round and
 * evenly spaced whatever the card's width; the column count follows the width.
 *
 * `kind` 'flow' starts every column from zero; 'level' spreads the lowest to
 * the highest point over the rows (a value present always gets one dot).
 * Each column carries a native tooltip with its dates and figure.
 * Hidden from screen readers: the card around it says the same in words.
 */
export default function DotMatrix({ points, kind = 'flow', format, color = 'var(--ink)' }) {
  const [ref, width] = useElementWidth(112)
  const columns = Math.max(4, Math.min(MAX_COLUMNS, Math.floor((width + PITCH - RADIUS * 2) / PITCH)))

  const bars = useMemo(() => {
    const buckets = bucketSeries(points ?? [], columns, kind)
    const values = buckets.map((b) => b.value)
    const max = Math.max(0, ...values)
    const min = kind === 'level' ? Math.min(...values) : 0
    const range = max - min
    return buckets.map((b) => {
      let dots
      if (kind === 'flow') {
        // From zero; anything at all still shows one dot.
        dots = max > 0 && b.value > 0 ? Math.max(1, Math.round((b.value / max) * ROWS)) : 0
      } else {
        // Lowest to highest over the rows; a flat line sits mid-height.
        dots = range > 0 ? 1 + Math.round(((b.value - min) / range) * (ROWS - 1)) : max > 0 ? Math.ceil(ROWS / 2) : 1
      }
      return { ...b, dots }
    })
  }, [points, columns, kind])

  const height = ROWS * PITCH
  const drawn = bars.length * PITCH

  return (
    // The card states the figure in words; the dots are its picture.
    <span className="bfh-dots" ref={ref} aria-hidden="true">
      <svg width={drawn} height={height}>
        {bars.map((bar, i) => {
          const range = bar.from === bar.to ? formatDayMonth(bar.from) : `${formatDayMonth(bar.from)} to ${formatDayMonth(bar.to)}`
          return (
            <g key={bar.from} className="bfh-dots__col">
              <title>{`${range}: ${format ? format(bar.value) : bar.value}`}</title>
              {/* A full-height hit area, wider than the dots, for the tooltip. */}
              <rect x={i * PITCH} y={0} width={PITCH} height={height} fill="transparent" />
              {/* A quiet day keeps one faint dot on the baseline, so the
                  strip reads as one run of days rather than broken bars. */}
              {bar.dots === 0 && (
                <circle cx={i * PITCH + PITCH / 2} cy={height - PITCH / 2} r={RADIUS} fill={color} opacity={0.25} />
              )}
              {Array.from({ length: bar.dots }, (_, r) => (
                <circle
                  key={r}
                  cx={i * PITCH + PITCH / 2}
                  cy={height - r * PITCH - PITCH / 2}
                  r={RADIUS}
                  fill={color}
                />
              ))}
            </g>
          )
        })}
      </svg>
    </span>
  )
}
