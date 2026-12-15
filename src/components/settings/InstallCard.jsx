import { IconDownload, IconInfoCircle } from '../icons'
import { useState } from 'react'

import IosInstallSheet from '../IosInstallSheet'
import { usePWAInstall } from '../../hooks/usePWAInstall'

/**
 * Top of Settings, only while Dual runs in a browser tab and this browser can
 * actually install it: Chrome, Edge and Android hand over a prompt; iOS gets
 * the manual steps. Once installed, or on a browser that cannot install, it
 * is not rendered at all.
 */
export default function InstallCard({ block = false }) {
  const { canInstall, isIOS, triggerInstall } = usePWAInstall()
  const [iosOpen, setIosOpen] = useState(false)

  if (!canInstall && !isIOS) return null

  return (
    <>
      {/* `block` when it sits directly in the page, so it joins the page's
          staggered entrance instead of appearing ahead of everything else. */}
      <section
        className={block ? 'bfh-block bfh-installcard' : 'bfh-installcard'}
        aria-labelledby="bfh-installcard-title"
      >
        <img className="bfh-installcard__icon" src="/icons/icon-96.png" alt="" width="44" height="44" />
        <div className="bfh-installcard__text">
          <h2 id="bfh-installcard-title" className="bfh-installcard__title">
            Install Dual
          </h2>
          <p className="bfh-installcard__sub">
            Opens from your home screen or dock, full screen, and works offline.
          </p>
        </div>
        {canInstall ? (
          <button type="button" className="bfh-installcard__go" onClick={triggerInstall}>
            <IconDownload size={14} stroke={1.5} aria-hidden="true" />
            <span>Install</span>
          </button>
        ) : (
          <button type="button" className="bfh-installcard__go" onClick={() => setIosOpen(true)}>
            <IconInfoCircle size={14} stroke={1.5} aria-hidden="true" />
            <span>How to install</span>
          </button>
        )}
      </section>

      {iosOpen && <IosInstallSheet onClose={() => setIosOpen(false)} />}
    </>
  )
}
