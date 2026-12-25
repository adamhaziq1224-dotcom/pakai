import { Shell } from '@/components/Shell'

/** Add ?preview=1 for the desktop testing sidebar, phone border and status bar. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Shell preview={(await searchParams).preview === '1'} />
}
