export type SourceKey = 'github' | 'jira' | 'plane' | 'linear' | 'security'

export interface SourceMeta {
  icon: string
  tile: string
  color: string
}

export const SOURCE_META: Record<SourceKey, SourceMeta> = {
  github: { icon: 'i-simple-icons-github', tile: 'bg-white text-neutral-950', color: 'text-highlighted' },
  jira: { icon: 'i-simple-icons-jira', tile: 'bg-[var(--accent-jira)] text-white', color: 'text-accent-jira' },
  plane: { icon: 'i-simple-icons-plane', tile: 'bg-[var(--accent-plane)] text-white', color: 'text-accent-plane' },
  linear: { icon: 'i-simple-icons-linear', tile: 'bg-[var(--accent-linear)] text-white', color: 'text-accent-linear' },
  security: { icon: 'i-lucide-shield-alert', tile: 'bg-white text-neutral-950', color: 'text-(--status-error)' }
}

export const DISCORD_URL = 'https://discord.gg/WuxjmtgUyX'
