import type { ReactNode } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

type Props = { title: string; description?: string; children: ReactNode; footer?: ReactNode }

export function AuthLayout({ title, description, children, footer }: Props) {
  return (
    <main className="grid min-h-svh place-items-center p-4">
      <div className="w-full max-w-sm space-y-4">
        <p className="text-center text-2xl font-bold tracking-tight">LIW</p>
        <Card>
          <CardHeader>
            <CardTitle>{title}</CardTitle>
            {description ? <CardDescription>{description}</CardDescription> : null}
          </CardHeader>
          <CardContent className="grid gap-4">{children}</CardContent>
        </Card>
        {footer ? <div className="text-center text-sm text-muted-foreground">{footer}</div> : null}
      </div>
    </main>
  )
}

export function FormMessage({ children, tone = 'error' }: { children: ReactNode; tone?: 'error' | 'success' }) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={tone === 'error' ? 'text-sm text-destructive' : 'text-sm text-foreground'}
    >
      {children}
    </p>
  )
}
