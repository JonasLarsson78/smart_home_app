/** Tolkar svaret från `POST /groups/{gid}/on|off` till ett besked. */

import type { Group, GroupActionResult } from '@/api'

export interface ActionFeedback {
  kind: 'success' | 'error'
  text: string
}

/**
 * Sant när gruppen saknar uttag och alltså inte har något läge att växla.
 *
 * `on` i `GET /groups` gäller BARA uttag: IR har inget läge alls, och
 * lampornas läge läses inte i listan. Sådana grupper får knapparna Starta och
 * Stäng av i stället för växlaren.
 *
 * Avgörs på antalet medlemmar, inte på att `on` saknas – API:t utelämnar `on`
 * även för vanliga uttagsgrupper ibland.
 */
export function isIrOnly(
  group: Pick<Group, 'plugs' | 'plugCount' | 'ir' | 'lights'>,
): boolean {
  const plugs = group.plugs.length || group.plugCount
  return plugs === 0 && (group.ir.length > 0 || group.lights.length > 0)
}

/**
 * Kort bekräftelse efter att en grupp styrts.
 *
 * IR-apparater kan misslyckas en och en utan att hela anropet gör det, så de
 * namnges. Utan det hade ett tyst `ok:false` sett ut som att allt gick bra.
 */
export function describeGroupAction(
  result: GroupActionResult | null,
  groupName: string,
  action: 'on' | 'off' | 'toggle',
): ActionFeedback | null {
  if (!result) return null // felet har redan visats av storen

  const failed = [...result.ir, ...result.lights].filter((d) => !d.ok)
  if (failed.length) {
    const names = failed.map((d) => d.name).join(', ')
    const detail = failed.find((d) => d.error)?.error
    return {
      kind: 'error',
      text: detail ? `${names} svarade inte: ${detail}` : `${names} svarade inte.`,
    }
  }

  // Inget att bekräfta när varken IR eller lampor var inblandade.
  if (!result.ir.length && !result.lights.length) return null

  const verb = action === 'off' ? 'stängdes av' : 'startades'
  return { kind: 'success', text: `${groupName} ${verb}.` }
}
