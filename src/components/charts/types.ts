/** Delade diagramtyper. Separat fil: `<script setup>` får inte exportera. */

export interface LinePoint {
  at: string
  /** null = lucka i mätningen; linjen bryts istället för att interpolera. */
  value: number | null
}

export interface BarDatum {
  /** Kategorietikett under stapeln. */
  label: string
  value: number | null
  /** Längre text till tooltipen, t.ex. fullständigt datum. */
  title?: string
}

export interface Column {
  key: string
  header: string
  /** Höger-justera och linjera siffrorna. */
  numeric?: boolean
}

export interface StatePoint {
  at: string
  /** null = mätpunkt utan känt läge. */
  on: boolean | null
}

/** Seriefärgerna är validerade mot appens ytor – se global.scss. */
export type SeriesVar = '--viz-1' | '--viz-2'
