import { ChevronRight, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export type Tone = 'teal' | 'blue' | 'mint' | 'cream' | 'rose' | 'neutral'

export function Pill({ tone = 'neutral', icon: Icon, role, children }: {
  tone?: Tone
  icon?: LucideIcon
  role?: string
  children: ReactNode
}) {
  return (
    <span className={`pill tone-${tone}`} role={role}>
      {Icon && <Icon size={14} aria-hidden="true" />}
      <span>{children}</span>
    </span>
  )
}

export function StatTile({ icon: Icon, value, label, tone = 'teal' }: {
  icon: LucideIcon
  value: string | number
  label: string
  tone?: Tone
}) {
  return (
    <div className={`stat-tile tone-${tone}`}>
      <span className="stat-icon" aria-hidden="true"><Icon size={18} /></span>
      <strong className="stat-value">{value}</strong>
      <span className="stat-label">{label}</span>
    </div>
  )
}

export function SectionHeader({ title, subtitle, action }: {
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <div className="section-head">
      <div className="section-head-copy">
        <h2>{title}</h2>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function ActionRow({ icon: Icon, title, subtitle, tone = 'teal', onClick, disabled, id, badge }: {
  icon: LucideIcon
  title: string
  subtitle?: string
  tone?: Tone
  onClick?: () => void
  disabled?: boolean
  id?: string
  badge?: ReactNode
}) {
  return (
    <button type="button" id={id} className="action-row" disabled={disabled} onClick={onClick}>
      <span className={`action-row-icon tone-${tone}`} aria-hidden="true">
        <Icon size={20} />
      </span>
      <span className="action-row-copy">
        <strong>{title}</strong>
        {subtitle && <span>{subtitle}</span>}
      </span>
      {badge}
      <ChevronRight className="action-row-chevron" size={18} aria-hidden="true" />
    </button>
  )
}

export function EmptyState({ icon: Icon, title, body }: {
  icon: LucideIcon
  title: string
  body: string
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon" aria-hidden="true"><Icon size={24} /></span>
      <strong>{title}</strong>
      <p className="muted">{body}</p>
    </div>
  )
}
