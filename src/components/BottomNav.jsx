import {
  IconArrowsExchange,
  IconFileInvoice,
  IconLayoutDashboard,
  IconMenu2,
  IconScale,
  IconTargetArrow,
  IconUsers,
} from './icons'
import { NavLink, matchPath, useLocation } from 'react-router-dom'

import { navAnchor } from '../lib/appMap'

import { useDevice } from '../context/BreakpointContext'
import { useProfile } from '../context/ProfileContext'
import useAlerts from '../hooks/useAlerts'

/** The four destinations that earn a permanent slot; the rest live in More. */
const BUSINESS_ITEMS = [
  { to: '/', label: 'Dashboard', icon: IconLayoutDashboard, end: true },
  { to: '/transactions', label: 'Transactions', icon: IconArrowsExchange },
  { to: '/invoices', label: 'Invoices', icon: IconFileInvoice, badge: 'overdueInvoices' },
  { to: '/clients', label: 'Clients', icon: IconUsers },
]

/** Invoices and clients have no personal counterpart; goals and net worth do. */
const PERSONAL_ITEMS = [
  { to: '/personal', label: 'Dashboard', icon: IconLayoutDashboard, end: true },
  { to: '/personal/transactions', label: 'Transactions', icon: IconArrowsExchange },
  { to: '/personal/goals', label: 'Goals', icon: IconTargetArrow },
  { to: '/personal/net-worth', label: 'Net Worth', icon: IconScale },
]

/** Paths that live behind More, so the button can show as active for them. */
const BUSINESS_MORE = ['/income', '/expenses', '/budgets', '/cashflow', '/reports', '/insights', '/settings']
const PERSONAL_MORE = ['/personal/income', '/personal/expenses', '/personal/budgets', '/personal/reports', '/settings']

/**
 * A floating pill of icons. One soft bubble sits behind the page you are on
 * and springs across to the next one when you move, so the bar shows where
 * you went as well as where you are. Labels stay for screen readers only.
 */
export default function BottomNav({ onOpenMore, moreOpen }) {
  const { isMobile, isTablet } = useDevice()
  const { pathname } = useLocation()
  const { isPersonal } = useProfile()
  const alerts = useAlerts()
  const ITEMS = isPersonal ? PERSONAL_ITEMS : BUSINESS_ITEMS
  const MORE_PATHS = isPersonal ? PERSONAL_MORE : BUSINESS_MORE

  // The sidebar takes over from 1024px up.
  if (!isMobile && !isTablet) return null

  const moreActive = moreOpen || MORE_PATHS.some((p) => pathname.startsWith(p))
  const routeIndex = ITEMS.findIndex((item) => matchPath({ path: item.to, end: !!item.end }, pathname))
  // The drawer, once open, owns the bubble; otherwise the route does.
  const activeIndex = moreOpen ? ITEMS.length : routeIndex >= 0 ? routeIndex : moreActive ? ITEMS.length : -1
  const slots = ITEMS.length + 1

  return (
    <nav
      className="bfh-bottomnav"
      aria-label="Primary"
      style={{ '--slots': slots, '--active': Math.max(activeIndex, 0) }}
    >
      <span className="bfh-bottomnav__bubble" data-visible={activeIndex >= 0} aria-hidden="true" />

      {ITEMS.map((item, i) => {
        const Icon = item.icon
        const flagged = item.badge && alerts[item.badge] > 0
        const active = i === activeIndex
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className="bfh-bottomnav__item"
            data-active={active}
            data-help-id={navAnchor(item.to)}
          >
            <span className="bfh-bottomnav__icon">
              <Icon size={22} stroke={1.6} filled={active} aria-hidden="true" />
              {flagged && <span className="bfh-bottomnav__dot" aria-hidden="true" />}
            </span>
            <span className="sr-only">{item.label}</span>
            {flagged && <span className="sr-only">, {alerts[item.badge]} overdue</span>}
          </NavLink>
        )
      })}

      <button
        type="button"
        className="bfh-bottomnav__item"
        data-active={activeIndex === ITEMS.length}
        aria-current={moreActive ? 'true' : undefined}
        aria-expanded={moreOpen}
        onClick={onOpenMore}
        data-help-id="nav-more"
      >
        <span className="bfh-bottomnav__icon">
          <IconMenu2 size={22} stroke={1.6} aria-hidden="true" />
        </span>
        <span className="sr-only">More</span>
      </button>
    </nav>
  )
}
