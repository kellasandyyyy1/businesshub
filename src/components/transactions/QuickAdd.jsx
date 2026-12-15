import { useLiveQuery } from 'dexie-react-hooks'

import { useProfile } from '../../context/ProfileContext'
import { db } from '../../db/db'
import { ofProfile } from '../../db/queries'
import TransactionModal from './TransactionModal'

/**
 * The add form, opened over whatever page is showing. The + button used to
 * route to the transactions page first, so the page behind the sheet swapped
 * just as it rose; this reads only what the form needs and stays put.
 */
export default function QuickAdd({ preset, onClose }) {
  const { profile } = useProfile()
  const lists = useLiveQuery(async () => {
    const inProfile = ofProfile(profile)
    const [categories, clients] = await Promise.all([
      db.categories.orderBy('name').filter(inProfile).toArray(),
      db.clients.orderBy('name').filter(inProfile).toArray(),
    ])
    return { categories, clients }
  }, [profile])

  // One frame at most: Dexie answers from memory, and mounting the form
  // without its lists would flash an empty category picker.
  if (!lists) return null

  return (
    <TransactionModal
      transaction={preset}
      categories={lists.categories}
      clients={lists.clients}
      onClose={onClose}
    />
  )
}
