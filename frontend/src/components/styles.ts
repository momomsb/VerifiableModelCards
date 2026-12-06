/** Classes Tailwind partagées. Les couleurs viennent de @theme (src/index.css). */

const button =
  'inline-flex items-center justify-center gap-2 rounded-box border font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50'
const normalSize = 'px-5 py-2.5'
const smallSize = 'px-3 py-1.5 text-sm'
// not-disabled (et pas enabled) : ces classes servent aussi à des liens <a>.
const primary = 'border-brand bg-brand text-white not-disabled:hover:bg-brand-dark'
const secondary = 'border-edge bg-white text-ink not-disabled:hover:bg-brand-soft'

export const primaryButton = `${button} ${normalSize} ${primary}`
export const secondaryButton = `${button} ${normalSize} ${secondary}`
export const smallPrimaryButton = `${button} ${smallSize} ${primary}`
export const smallSecondaryButton = `${button} ${smallSize} ${secondary}`

export const linkClass = 'font-semibold text-brand underline underline-offset-4 hover:text-brand-dark hover:decoration-2'

/** Champ de formulaire (input ou textarea). */
export const inputClass =
  'w-full min-w-0 rounded-box border border-edge bg-white px-3 py-2 placeholder:text-muted disabled:bg-paper aria-invalid:border-2 aria-invalid:border-bad'

/** Cadre blanc bordé d'un filet. */
export const panelClass = 'rounded-box border border-line bg-white'

/** Titre d'une partie de page. */
export const sectionTitle = 'font-display text-xl font-bold text-ink'
