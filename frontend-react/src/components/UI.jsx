/* Legacy wrapper aliases unified to the light-first Fintech Design System. */

import {
  ConfirmDialog,
  EmptyPanel,
  SkeletonBlock,
  SurfaceCard,
} from './ds'

export function Skeleton({ className = '' }) {
  return <SkeletonBlock className={className} />
}

export function SkeletonCard({ lines = 3, className = '' }) {
  return (
    <SurfaceCard className={className}>
      <SkeletonBlock className="h-4 w-1/3 mb-4" />
      <div className="space-y-3">
        {Array.from({ length: lines }).map((_, i) => (
          <SkeletonBlock key={i} className="h-10 w-full" />
        ))}
      </div>
    </SurfaceCard>
  )
}

export function StatSkeleton() {
  return (
    <SurfaceCard>
      <SkeletonBlock className="h-3 w-1/2 mb-3" />
      <SkeletonBlock className="h-6 w-3/4" />
    </SurfaceCard>
  )
}

export function EmptyState({ icon, title, description, action }) {
  return <EmptyPanel icon={icon} title={title} description={description} action={action} />
}

export function ConfirmModal(props) {
  return <ConfirmDialog {...props} />
}

export function Card({ title, children, className = '' }) {
  return (
    <SurfaceCard title={title} className={className}>
      {children}
    </SurfaceCard>
  )
}
