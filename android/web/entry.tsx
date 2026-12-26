/** The PAKAI app inside Android. It is the same interface as the website, loaded from files in the APK. */
import './online'
import { createRoot } from 'react-dom/client'
import { Shell } from '@/components/Shell'
import '@/app/approved.css'
import '@/app/app.css'
import '@/app/ai.css'
import '@/app/dashboard.css'
import '@/app/feel.css'

createRoot(document.getElementById('root')!).render(<Shell preview={false} />)

/** Called by the Back button. Returns false when PAKAI is already on Home, so Android can close it. */
Object.assign(window, {
  pakaiBack(): boolean {
    const dialog = document.querySelector('[role=dialog]')
    if (dialog) { dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true }
    const back = [...document.querySelectorAll<HTMLButtonElement>('#pakai main button')].find(b => b.textContent?.trim().startsWith('←'))
    if (back) { back.click(); return true }
    const tabs = document.querySelectorAll<HTMLButtonElement>('#pakai nav button')
    if (!tabs.length || tabs[0].classList.contains('active')) return false
    tabs[0].click()
    return true
  },
})
