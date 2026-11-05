import { IconArrowUpRight } from '@tabler/icons-react'
import { useNavigate } from 'react-router-dom'

import Delta from '../Delta'
import DotMatrix from './DotMatrix'

/**
 * A dashboard figure, the whole card a way into its page: the name at the top
 * with a round arrow saying so, the figure with its change beside it, what
 * that change is measured against beneath, and a dot chart of how it got
 * there. Everything is ink, the dots included; the only colour on the card is
 * the change's good-or-bad mark, as everywhere else in the app.
 *
 *   delta  { value, goodWhen, format, quiet } for <Delta>, or null
 *   spark  { points, kind, format } for <DotMatrix>, or null
 */
export default function StatCard({ label, value, delta, context, to, spark }) {
  const navigate = useNavigate()

  return (
    <button type="button" className="bfh-statcard" onClick={() => navigate(to)}>
      <span className="bfh-statcard__head">
        <span className="bfh-statcard__title">{label}</span>
        <span className="bfh-statcard__go" aria-hidden="true">
          <IconArrowUpRight size={16} stroke={1.6} />
        </span>
      </span>

      <span className="bfh-statcard__foot">
        <span className="bfh-statcard__numbers">
          <span className="bfh-statcard__figure">
            <span className="bfh-statcard__value">{value}</span>
            {delta && Number.isFinite(delta.value) && (
              <Delta value={delta.value} goodWhen={delta.goodWhen} format={delta.format} quiet={delta.quiet} />
            )}
          </span>
          {context && <span className="bfh-statcard__context">{context}</span>}
        </span>

        {spark?.points?.length > 1 && (
          <DotMatrix points={spark.points} kind={spark.kind} format={spark.format} />
        )}
      </span>
    </button>
  )
}
