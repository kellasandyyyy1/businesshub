import {
  IconBuilding,
  IconCheck,
  IconChevronLeft,
  IconKeyboard,
  IconLayoutColumns,
  IconMessageCircle,
  IconPlus,
  IconSparkles,
  IconUser,
  IconWallet,
} from './icons'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import AIAssistant from './ai/AIAssistant'
import AnimatedLogo from './AnimatedLogo'
import { useAssistantActions } from '../context/AssistantActionsContext'
import { useProfile } from '../context/ProfileContext'
import { putSetting } from '../db/db'
import { formatAmount } from '../lib/format'
import { useIsMobile } from '../hooks/useMediaQuery'
import useFocusTrap from '../hooks/useFocusTrap'

const CURRENCIES = [
  { code: 'PHP', symbol: '₱', locale: 'en-PH' },
  { code: 'USD', symbol: '$', locale: 'en-US' },
  { code: 'SGD', symbol: 'S$', locale: 'en-SG' },
  { code: 'AUD', symbol: 'A$', locale: 'en-AU' },
]

const MODE_OPTIONS = [
  {
    id: 'business',
    Icon: IconBuilding,
    title: 'Business',
    body: 'Track revenue, invoices, expenses, and clients for your business or freelance work.',
  },
  {
    id: 'personal',
    Icon: IconUser,
    title: 'Personal',
    body: 'Track your spending, savings goals, and personal net worth.',
  },
  {
    id: 'both',
    Icon: IconLayoutColumns,
    title: 'Both',
    body: 'Switch between business and personal finances in one app.',
    recommended: true,
  },
]

/**
 * The steps each setup actually has.
 *
 * A one-sided setup skips the assistant tour: it is the longest step and the
 * least urgent, and someone who asked for one thing should be asked fewer
 * questions, not the same number.
 */
const stepsFor = (mode) =>
  mode === 'both'
    ? ['Mode', 'Setup', 'Cash', 'Assistant', 'Ready']
    : ['Mode', 'Setup', 'Cash', 'Ready']

/** What the assistant is good for, in the order someone would meet it. */
const ASSISTANT_FEATURES = [
  {
    icon: IconMessageCircle,
    label: 'Ask in plain English or Filipino',
    sub: 'How much did I spend this month? Magkano na ang gastos ko?',
  },
  {
    icon: IconPlus,
    label: 'Add transactions by typing',
    sub: "Say 'log 3000 Meralco bill' and it fills the form for you.",
  },
  {
    icon: IconSparkles,
    label: 'Get insights on your finances',
    sub: 'Ask about runway, top expenses, overdue invoices, and more.',
  },
]

/** Mac reads Cmd, everything else reads Ctrl. */
const shortcutLabel = () =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform ?? '')
    ? 'Cmd+K'
    : 'Ctrl+K'

/** The glyph that heads each step, so every screen opens on a picture of its question. */
const STEP_GLYPH = {
  Setup: IconUser,
  Cash: IconWallet,
  Assistant: IconSparkles,
}

/**
 * How far along, as a row of capsules that fill as you go, the way iOS setup
 * shows it. Done and current are solid; the rest wait as a faint track.
 */
function Progress({ count, step }) {
  return (
    <div
      className="bfh-onb__progress"
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={step + 1}
      aria-label={`Step ${step + 1} of ${count}`}
    >
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="bfh-onb__seg" data-on={i <= step ? 'true' : 'false'} />
      ))}
    </div>
  )
}

/**
 * First run, before any data exists. A full page rather than a modal. There
 * is nothing behind it worth showing yet.
 *
 * The first question is what the app is for, because the answer decides which
 * of the rest are worth asking. Someone tracking only their own money should
 * never be asked to name a business.
 */
export default function Onboarding({ onDone }) {
  const [step, setStep] = useState(0)
  const [mode, setMode] = useState('both')

  const [name, setName] = useState('')
  const [userName, setUserName] = useState('')
  const [currency, setCurrency] = useState('PHP')
  const [balance, setBalance] = useState('')
  const [personalBalance, setPersonalBalance] = useState('')
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  // Which way the last move went, so the leaving and arriving panels slide the
  // same way rather than both sliding left.
  const [back, setBack] = useState(false)

  const trapRef = useFocusTrap()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { switchProfile } = useProfile()
  const { assistantOpen, openAssistant, closeAssistant } = useAssistantActions()

  const chosen = CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0]
  const steps = stepsFor(mode)
  const needsBusiness = mode !== 'personal'
  const needsUser = mode !== 'business'
  const readyStep = steps.length - 1
  const assistantStep = mode === 'both' ? 3 : -1

  /**
   * Arrow keys move the choice within a radio group, and focus follows it, so
   * a radio group is one Tab stop the way the platform expects.
   */
  const arrowSelect = (list, current, set) => (e) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const i = list.indexOf(current)
    const next = list[(i + step + list.length) % list.length]
    set(next)
    const group = e.currentTarget.closest('[role="radiogroup"]')
    requestAnimationFrame(() => group?.querySelector('[aria-checked="true"]')?.focus())
  }

  const goTo = (next, isBack = false) => {
    setBack(isBack)
    setStep(next)
  }

  const saveMode = async (e) => {
    e.preventDefault()
    await putSetting('activeMode', mode)
    try {
      localStorage.setItem('dual-onboarding-mode', mode)
    } catch {
      // Remembered in the database either way; this copy is only a convenience.
    }
    goTo(1)
  }

  const saveSetup = async (e) => {
    e.preventDefault()
    if (needsBusiness && !name.trim()) return setError('Business name is required')
    if (needsUser && !userName.trim()) return setError('Your name is required')

    setError(null)
    await Promise.all([
      // A side that was not set up stores an empty name rather than a stale
      // one, so the greeting falls back instead of using something invented.
      putSetting('businessName', needsBusiness ? name.trim() : ''),
      putSetting('userName', needsUser ? userName.trim() : ''),
      putSetting('currency', chosen.code),
      putSetting('symbol', chosen.symbol),
      putSetting('locale', chosen.locale),
    ])
    goTo(2)
    return undefined
  }

  const saveBalance = async (e) => {
    e.preventDefault()
    // openingBalance is the key cash flow reads; a different name here would
    // store the number where nothing looks for it.
    if (needsBusiness && balance !== '') await putSetting('openingBalance', Number(balance) || 0)
    if (needsUser && personalBalance !== '') {
      await putSetting('personalOpeningBalance', Number(personalBalance) || 0)
    }
    goTo(3)
  }

  const finish = async (profile) => {
    setSaving(true)
    await putSetting('onboarded', true)
    switchProfile(profile)
    navigate(profile === 'personal' ? '/personal' : '/')
    onDone()
  }

  const startProfile = mode === 'personal' ? 'personal' : 'business'

  const heading = {
    0: 'What will you use Dual for?',
    1: {
      business: 'Set up your business',
      personal: 'Set up your finances',
      both: "Let's set up both",
    }[mode],
    2: mode === 'personal' ? 'How much do you have saved?' : 'How much cash do you have?',
    3: assistantStep === 3 ? 'Ask Dual anything' : "You're all set",
    4: "You're all set",
  }[step]

  const sub = {
    0: 'You can always add the other later in Settings.',
    1: {
      business: "Two things and you're in.",
      personal: 'Just your name and currency.',
      both: "Three fields and you're in.",
    }[mode],
    2:
      mode === 'personal'
        ? 'Roughly what you have saved right now.'
        : 'Dual starts your cash flow from this number.',
    3:
      assistantStep === 3
        ? 'Ask anything, in English or Filipino.'
        : 'Everything below can be changed in Settings.',
    4: 'Start with business, personal, or try the assistant.',
  }[step]

  /* Money is typed, not spun: a text field with a decimal keypad, no arrows. */
  const amountProps = (value, set) => ({
    type: 'text',
    inputMode: 'decimal',
    autoComplete: 'off',
    value,
    onChange: (e) => set(e.target.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')),
  })

  const canGoBack = step > 0 && step < readyStep

  /** The one way on. Sticky to the bottom on a phone, under the thumb. */
  const footer = (label = 'Continue', extra = null) => (
    <div className="bfh-onb__foot">
      <button type="submit" className="bfh-onb__cta">
        {label}
      </button>
      {extra}
    </div>
  )

  const hero = (Icon) => (
    <span className="bfh-onb__glyph" aria-hidden="true">
      <Icon size={26} stroke={1.5} />
    </span>
  )

  return (
    <div className="bfh-onb" role="dialog" aria-modal="true" aria-label="Set up Dual">
      <div className="bfh-onb__card" ref={trapRef}>
        {/* iOS navigation bar: back on the left, progress in the middle, the
            count on the right. Back lives here, not under the button, so the
            footer carries exactly one action. */}
        <nav className="bfh-onb__bar" aria-label="Setup progress">
          <span className="bfh-onb__barside">
            {canGoBack ? (
              <button
                type="button"
                className="bfh-onb__navback"
                onClick={() => goTo(step - 1, true)}
              >
                <IconChevronLeft size={18} stroke={2} aria-hidden="true" />
                <span>Back</span>
              </button>
            ) : (
              <img className="bfh-onb__mark" src="/favicon.svg" alt="Dual" width="28" height="28" />
            )}
          </span>
          <Progress count={steps.length} step={step} />
          <span className="bfh-onb__barside bfh-onb__count">
            {step + 1} of {steps.length}
          </span>
        </nav>

        <div className="bfh-onb__body" key={step} data-back={back ? 'true' : 'false'}>
          {step !== readyStep && (
            <header className="bfh-onb__head">
              {step === 0 ? (
                <span className="bfh-onb__logo">
                  <AnimatedLogo size={64} />
                </span>
              ) : (
                hero(STEP_GLYPH[steps[step]] ?? IconSparkles)
              )}
              <h1 className="bfh-onb__title">{heading}</h1>
              <p className="bfh-onb__sub">{sub}</p>
            </header>
          )}

          {/* ---- 01 Mode ---- */}
          {step === 0 && (
            <form className="bfh-onb__panel" onSubmit={saveMode}>
              <div className="bfh-onb__group" role="radiogroup" aria-label="What Dual is for">
                {MODE_OPTIONS.map((option) => {
                  const { Icon } = option
                  const selected = mode === option.id
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className="bfh-onb__option"
                      data-selected={selected ? 'true' : 'false'}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => setMode(option.id)}
                      onKeyDown={arrowSelect(MODE_OPTIONS.map((o) => o.id), mode, setMode)}
                    >
                      <span className="bfh-onb__tile" aria-hidden="true">
                        <Icon size={18} stroke={1.5} />
                      </span>
                      <span className="bfh-onb__optionbody">
                        <span className="bfh-onb__optionname">
                          {option.title}
                          {option.recommended && <span className="bfh-onb__badge">Recommended</span>}
                        </span>
                        <span className="bfh-onb__optiondesc">{option.body}</span>
                      </span>
                      <span className="bfh-onb__check" aria-hidden="true">
                        <IconCheck size={14} stroke={2.5} />
                      </span>
                    </button>
                  )
                })}
              </div>
              {footer()}
            </form>
          )}

          {/* ---- 02 Setup ---- */}
          {step === 1 && (
            <form className="bfh-onb__panel" onSubmit={saveSetup} noValidate>
              {needsUser && (
                <label className="bfh-onb__field" htmlFor="onboard-username">
                  <span className="bfh-onb__label">Your name</span>
                  <input
                    id="onboard-username"
                    className="bfh-onb__input"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder="First name"
                    autoComplete="given-name"
                    aria-invalid={error && !userName.trim() ? 'true' : undefined}
                    // eslint-disable-next-line jsx-a11y/no-autofocus
                    autoFocus
                  />
                  <span className="bfh-onb__hint">This is how Dual will greet you.</span>
                </label>
              )}

              {needsBusiness && (
                <label className="bfh-onb__field" htmlFor="onboard-name">
                  <span className="bfh-onb__label">Business name</span>
                  <input
                    id="onboard-name"
                    className="bfh-onb__input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your business or freelance name"
                    autoComplete="organization"
                    aria-invalid={error && !name.trim() ? 'true' : undefined}
                    // eslint-disable-next-line jsx-a11y/no-autofocus
                    autoFocus={!needsUser}
                  />
                </label>
              )}

              <div className="bfh-onb__field">
                <span className="bfh-onb__label" id="onboard-currency">
                  Currency
                </span>
                <div className="bfh-onb__currency" role="radiogroup" aria-labelledby="onboard-currency">
                  {CURRENCIES.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      role="radio"
                      aria-checked={currency === c.code}
                      className="bfh-onb__currencyopt"
                      tabIndex={currency === c.code ? 0 : -1}
                      onClick={() => setCurrency(c.code)}
                      onKeyDown={arrowSelect(CURRENCIES.map((x) => x.code), currency, setCurrency)}
                    >
                      <span className="bfh-onb__currencysym">{c.symbol}</span>
                      <span>{c.code}</span>
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <p className="bfh-onb__error" role="alert">
                  {error}
                </p>
              )}
              {footer()}
            </form>
          )}

          {/* ---- 03 Cash ---- */}
          {step === 2 && (
            <form className="bfh-onb__panel" onSubmit={saveBalance}>
              {/* Grouped rows with the figure on the right, the way iOS lays out a
                  value you set rather than a sentence you write. */}
              <div className="bfh-onb__group">
                {needsBusiness && (
                  <label className="bfh-onb__amountrow" htmlFor="onboard-balance">
                    <span className="bfh-onb__amountlabel">
                      {mode === 'both' ? 'Business cash' : 'Opening cash'}
                    </span>
                    <span className="bfh-onb__amount">
                      <span className="bfh-onb__amountsym" aria-hidden="true">
                        {chosen.symbol}
                      </span>
                      <input
                        id="onboard-balance"
                        className="bfh-onb__amountinput"
                        placeholder="0"
                        {...amountProps(balance, setBalance)}
                        // eslint-disable-next-line jsx-a11y/no-autofocus
                        autoFocus
                      />
                    </span>
                  </label>
                )}
                {needsUser && (
                  <label className="bfh-onb__amountrow" htmlFor="onboard-personal-balance">
                    <span className="bfh-onb__amountlabel">
                      {mode === 'both' ? 'Personal savings' : 'Current savings'}
                    </span>
                    <span className="bfh-onb__amount">
                      <span className="bfh-onb__amountsym" aria-hidden="true">
                        {chosen.symbol}
                      </span>
                      <input
                        id="onboard-personal-balance"
                        className="bfh-onb__amountinput"
                        placeholder="0"
                        {...amountProps(personalBalance, setPersonalBalance)}
                        // eslint-disable-next-line jsx-a11y/no-autofocus
                        autoFocus={!needsBusiness}
                      />
                    </span>
                  </label>
                )}
              </div>
              <p className="bfh-onb__groupnote">A rough figure is fine. You can change it anytime in Settings.</p>

              {footer(
                'Continue',
                <button type="button" className="bfh-onb__skip" onClick={() => goTo(3)}>
                  Skip for now
                </button>,
              )}
            </form>
          )}

          {/* ---- 04 Assistant, only when both sides were asked for ---- */}
          {step === 3 && assistantStep === 3 && (
            <form
              className="bfh-onb__panel"
              onSubmit={(e) => {
                e.preventDefault()
                goTo(4)
              }}
            >
              <ul className="bfh-onb__group bfh-onb__features">
                {ASSISTANT_FEATURES.map((feature) => {
                  const Icon = feature.icon
                  return (
                    <li key={feature.label} className="bfh-onb__feature">
                      <span className="bfh-onb__tile" aria-hidden="true">
                        <Icon size={18} stroke={1.5} />
                      </span>
                      <span className="bfh-onb__optionbody">
                        <span className="bfh-onb__optionname">{feature.label}</span>
                        <span className="bfh-onb__optiondesc">{feature.sub}</span>
                      </span>
                    </li>
                  )
                })}
              </ul>

              {!isMobile && (
                <p className="bfh-onb__groupnote bfh-onb__shortcut">
                  <IconKeyboard size={14} stroke={1.5} aria-hidden="true" />
                  Open it anytime with <kbd className="bfh-onb__kbd">{shortcutLabel()}</kbd>
                </p>
              )}

              {footer(
                'Continue',
                <button type="button" className="bfh-onb__skip" onClick={openAssistant}>
                  Try it now
                </button>,
              )}
            </form>
          )}

          {/* ---- Ready ---- */}
          {step === readyStep && step >= 3 && (
            <div className="bfh-onb__panel bfh-onb__panel--done">
              <div className="bfh-onb__head">
                <span className="bfh-onb__tick" aria-hidden="true">
                  <svg viewBox="0 0 52 52" width="64" height="64">
                    <circle className="bfh-onb__tickring" cx="26" cy="26" r="24" />
                    <path className="bfh-onb__tickmark" d="M15 27 l7 7 l15 -16" />
                  </svg>
                </span>
                <h1 className="bfh-onb__title">You&apos;re all set</h1>
                <p className="bfh-onb__sub">
                  {mode === 'business' && 'Your business dashboard is ready.'}
                  {mode === 'personal' && 'Your personal dashboard is ready.'}
                  {mode === 'both' && 'Business and personal, both ready.'}
                </p>
              </div>

              <dl className="bfh-onb__group bfh-onb__summary">
                {needsUser && (
                  <div>
                    <dt>You</dt>
                    <dd>{userName.trim() || 'Not set'}</dd>
                  </div>
                )}
                {needsBusiness && (
                  <div>
                    <dt>Business</dt>
                    <dd>{name.trim() || 'Not set'}</dd>
                  </div>
                )}
                <div>
                  <dt>Currency</dt>
                  <dd>
                    {chosen.code} · {chosen.symbol}
                  </dd>
                </div>
                {needsBusiness && (
                  <div>
                    <dt>Business cash</dt>
                    <dd>{balance === '' ? 'Not set' : formatAmount(Number(balance) || 0, chosen.symbol)}</dd>
                  </div>
                )}
                {needsUser && (
                  <div>
                    <dt>Savings</dt>
                    <dd>
                      {personalBalance === ''
                        ? 'Not set'
                        : formatAmount(Number(personalBalance) || 0, chosen.symbol)}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="bfh-onb__foot">
                {mode === 'both' ? (
                  <>
                    <button
                      type="button"
                      className="bfh-onb__cta"
                      onClick={() => finish('business')}
                      disabled={saving}
                    >
                      Open Business
                    </button>
                    <button
                      type="button"
                      className="bfh-onb__cta bfh-onb__cta--secondary"
                      onClick={() => finish('personal')}
                      disabled={saving}
                    >
                      Open Personal
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="bfh-onb__cta"
                    onClick={() => finish(startProfile)}
                    disabled={saving}
                  >
                    {mode === 'personal' ? 'Open Personal' : 'Open Business'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {assistantOpen && <AIAssistant onClose={closeAssistant} />}
    </div>
  )
}
