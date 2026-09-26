import { studyProgressQueryOptions } from '@features/study'
import { useQuery } from '@tanstack/react-query'
import type { StudyAchievementKey } from '@twincam/core/study'
import { Button } from '@twincam/ui/components/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@twincam/ui/components/card'
import { Flame, Sparkles, Target, Trophy } from 'lucide-react'
import type { ComponentType } from 'react'
import { AppPageLayout } from '../../layouts/app-page-layout'

const ACHIEVEMENT_CONTENT: Record<
  StudyAchievementKey,
  { detail: string; icon: ComponentType<{ className?: string }>; label: string }
> = {
  accuracy_90: {
    detail: '90% de acerto em pelo menos 10 cartões',
    icon: Target,
    label: 'Precisão alta',
  },
  first_session: {
    detail: 'Você concluiu sua primeira sessão',
    icon: Sparkles,
    label: 'Primeiro passo',
  },
  streak_5: { detail: 'Você estudou em 5 dias seguidos', icon: Flame, label: 'Fogo aceso' },
}

export function NotificationsPage({ organizationId }: Readonly<{ organizationId: string }>) {
  const progressQuery = useQuery(studyProgressQueryOptions(organizationId))
  const achievements = progressQuery.data?.achievements
    .filter((achievement) => achievement.unlockedAt !== null)
    .sort((left, right) => (right.unlockedAt ?? '').localeCompare(left.unlockedAt ?? ''))

  return (
    <AppPageLayout
      width='narrow'
      description='Conquistas desbloqueadas durante suas sessões de estudo.'
      title='Notificações'
    >
      <Card>
        <CardHeader>
          <CardTitle>Atividade recente</CardTitle>
          <CardDescription>Marcos reais do seu progresso neste espaço de estudo.</CardDescription>
        </CardHeader>
        <CardContent className='space-y-1'>
          {progressQuery.isPending ? (
            <p className='p-4 text-muted-foreground text-sm' role='status'>
              Carregando atividade…
            </p>
          ) : progressQuery.isError ? (
            <div className='flex flex-col items-start gap-3 p-4'>
              <p className='text-destructive text-sm' role='alert'>
                Não foi possível carregar sua atividade.
              </p>
              <Button onClick={() => void progressQuery.refetch()} size='sm' variant='outline'>
                Tentar novamente
              </Button>
            </div>
          ) : achievements?.length ? (
            achievements.map((achievement) => {
              const content = ACHIEVEMENT_CONTENT[achievement.key]
              const Icon = content.icon
              const unlockedAt = new Date(achievement.unlockedAt ?? '')
              const dateLabel = new Intl.DateTimeFormat('pt-BR', {
                dateStyle: 'medium',
                timeStyle: 'short',
                timeZone: 'UTC',
              }).format(unlockedAt)

              return (
                <div className='flex gap-4 rounded-xl p-4' key={achievement.key}>
                  <span className='flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary'>
                    <Icon className='size-5' />
                  </span>
                  <div className='min-w-0 flex-1 space-y-1'>
                    <div className='flex flex-wrap items-start justify-between gap-2'>
                      <p className='font-medium text-sm'>{content.label}</p>
                      <time
                        className='text-muted-foreground text-xs'
                        dateTime={unlockedAt.toISOString()}
                      >
                        {dateLabel}
                      </time>
                    </div>
                    <p className='text-muted-foreground text-sm'>{content.detail}</p>
                  </div>
                  <Trophy aria-hidden='true' className='mt-1 size-4 shrink-0 text-amber-500' />
                </div>
              )
            })
          ) : (
            <p className='p-4 text-muted-foreground text-sm'>
              Nenhuma conquista desbloqueada ainda. Conclua uma sessão para começar.
            </p>
          )}
        </CardContent>
      </Card>
    </AppPageLayout>
  )
}
