import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'

export function BrandLogo({
  to = '/',
  className,
}: {
  to?: string
  className?: string
}) {
  return (
    <Link to={to} className={cn('inline-flex items-center gap-2.5 group', className)}>
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm transition-transform group-hover:scale-105">
        <Sparkles className="h-4 w-4" />
      </div>
      <div className="flex flex-col leading-none">
        <span className="text-base font-bold tracking-tight text-foreground">
          CodeMentor
        </span>
        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          Mentorship OS
        </span>
      </div>
    </Link>
  )
}
