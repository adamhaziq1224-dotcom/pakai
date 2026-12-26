/** Runs the real app in one of the two phones. Storage is in memory, so the phones never share data. */
import 'fake-indexeddb/auto'
import { createRoot } from 'react-dom/client'
import { Shell } from '@/components/Shell'

createRoot(document.getElementById('root')!).render(<Shell preview={false} />)
