import { studyProgressQueryOptions } from '@features/study'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { PublicOrganization, PublicUser } from '@twincam/core/contracts/users'
import type { StudyAchievementKey, StudyProgress } from '@twincam/core/study'
import { Badge } from '@twincam/ui/components/badge'
import { Button } from '@twincam/ui/components/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@twincam/ui/components/card'
import { Progress, ProgressIndicator, ProgressTrack } from '@twincam/ui/components/progress'
import { ArrowRight, Flame, LockKeyhole, Sparkles, Target, Trophy } from 'lucide-react'
import type { ComponentType, ReactNode } from 'react'
import { AppPageHeader } from '../../components/app-page-header'
import { AppPageLayout } from '../../layouts/app-page-layout'

interface DashboardPageProps {
  organization: PublicOrganization
  user: PublicUser
}

const ACHIEVEMENT_CONTENT: Record<
  StudyAchievementKey,
  { detail: string; icon: ComponentType<{ className?: string }>; label: string }
> = {
  accuracy_90: { detail: '90% em 10 cartões ou mais', icon: Target, label: 'Precisão alta' },
  first_session: { detail: 'Conclua sua primeira sessão', icon: Sparkles, label: 'Primeiro passo' },
  streak_5: { detail: 'Estude em 5 dias seguidos', icon: Flame, label: 'Fogo aceso' },
}

const formatAccuracy = (accuracy: number | null) => (accuracy === null ? '—' : `${accuracy}%`)
const formatStreak = (days: number) => `${days} ${days === 1 ? 'dia' : 'dias'}`

export function DashboardPage({ organization, user }: Readonly<DashboardPageProps>) {
  const firstName = user.name.split(' ')[0]
  const progressQuery = useQuery(studyProgressQueryOptions(organization.id))

  if (progressQuery.isPending) {
    return (
      <AppPageLayout title='Seu progresso' description={`Boa jornada, ${firstName}.`}>
        <p role='status'>Carregando seu progresso…</p>
      </AppPageLayout>
    )
  }

  if (progressQuery.isError) {
    return (
      <AppPageLayout title='Seu progresso' description={`Boa jornada, ${firstName}.`}>
        <Card>
          <CardContent className='flex flex-col items-start gap-3 p-6'>
            <p className='text-destructive' role='alert'>
              Não foi possível carregar seu progresso.
            </p>
            <Button onClick={() => void progressQuery.refetch()} variant='outline'>
              Tentar novamente
            </Button>
          </CardContent>
        </Card>
      </AppPageLayout>
    )
  }

  const progress = progressQuery.data
  const activeDays = progress.dailyActivity.filter((day) => day.answers > 0).length
  const hasActivity = progress.cardsStudied > 0
  const description = progress.currentStreak
    ? `Você está estudando há ${formatStreak(progress.currentStreak)} seguidos. Continue no seu ritmo.`
    : hasActivity
      ? 'Cada resposta ajuda a acompanhar seu aprendizado. Faça outra sessão quando quiser.'
      : 'Comece com uma sessão curta para registrar seu primeiro avanço.'

  return (
    <AppPageLayout>
      <section className='relative overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/10 via-background to-background p-6 sm:p-8'>
        <Sparkles className='absolute -top-8 -right-5 size-36 text-primary/10' />
        <AppPageHeader
          actions={
            <Button render={<Link to='/collections' />} size='lg'>
              Escolher coleção <ArrowRight />
            </Button>
          }
          className='relative sm:items-center'
          description={
            <>
              <span className='block text-sm'>Boa jornada, {firstName}.</span>
              {description}
            </>
          }
          title='Acompanhe seu progresso no Twinflash'
        />
      </section>

      <section
        aria-label='Resumo de progresso'
        className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'
      >
        <MetricCard
          icon={<Flame />}
          label='Sequência atual'
          tone='orange'
          value={formatStreak(progress.currentStreak)}
        />
        <MetricCard
          icon={<Target />}
          label='Precisão média'
          tone='blue'
          value={formatAccuracy(progress.averageAccuracy)}
        />
        <MetricCard
          icon={<Trophy />}
          label='XP acumulado'
          tone='violet'
          value={`${progress.totalXp} XP`}
        />
        <MetricCard
          icon={<Sparkles />}
          label='Cartões respondidos'
          tone='emerald'
          value={String(progress.cardsStudied)}
        />
      </section>

      <section className='grid gap-4 lg:grid-cols-[1.4fr_1fr]'>
        <Card>
          <CardHeader className='flex-row items-start justify-between gap-4'>
            <div>
              <CardTitle>Precisão diária</CardTitle>
              <CardDescription>Respostas nos últimos sete dias</CardDescription>
            </div>
            <Badge variant='secondary'>{activeDays} de 7 dias ativos</Badge>
          </CardHeader>
          <CardContent>
            <AccuracyChart dailyActivity={progress.dailyActivity} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Dias de uso</CardTitle>
            <CardDescription>Cartões respondidos nos últimos sete dias</CardDescription>
          </CardHeader>
          <CardContent className='space-y-5'>
            <div className='flex items-end justify-between gap-2'>
              {progress.dailyActivity.map((day) => {
                const weekday = new Intl.DateTimeFormat('pt-BR', {
                  timeZone: 'UTC',
                  weekday: 'short',
                })
                  .format(new Date(`${day.date}T00:00:00.000Z`))
                  .replace('.', '')
                const active = day.answers > 0
                return (
                  <div className='flex flex-1 flex-col items-center gap-2' key={day.date}>
                    <div
                      aria-label={`${day.date}: ${day.answers} respostas`}
                      className={`flex h-24 w-full items-end rounded-lg border p-1 ${active ? 'bg-primary/10' : 'bg-muted/30'}`}
                      role='img'
                    >
                      <div
                        className={`w-full rounded-md ${active ? 'h-full bg-primary' : 'h-2 bg-muted-foreground/20'}`}
                      />
                    </div>
                    <span className='text-muted-foreground text-xs'>{weekday}</span>
                  </div>
                )
              })}
            </div>
            <div className='flex items-center justify-between rounded-xl bg-muted/40 p-3 text-sm'>
              <span className='text-muted-foreground'>Sessões concluídas</span>
              <span className='font-semibold'>{progress.completedSessions}</span>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className='grid gap-4 lg:grid-cols-[1fr_1.4fr]'>
        <Card>
          <CardHeader>
            <CardTitle>Nível {progress.level}</CardTitle>
            <CardDescription>Acumule XP concluindo sessões de estudo</CardDescription>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='flex items-center justify-between text-sm'>
              <span className='font-medium'>{progress.xpIntoLevel} / 250 XP</span>
              <span className='text-muted-foreground'>{progress.totalXp} XP no total</span>
            </div>
            <Progress
              aria-label='Progresso para o próximo nível'
              value={(progress.xpIntoLevel / 250) * 100}
            >
              <ProgressTrack>
                <ProgressIndicator />
              </ProgressTrack>
            </Progress>
            <p className='text-muted-foreground text-sm'>
              Faltam {progress.xpToNextLevel} XP para o próximo nível. Cada cartão acertado vale 10
              XP.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className='flex-row items-start justify-between gap-4'>
            <div>
              <CardTitle>Conquistas</CardTitle>
              <CardDescription>Marcos do seu histórico de estudo</CardDescription>
            </div>
            <Trophy className='size-5 text-amber-500' />
          </CardHeader>
          <CardContent className='grid gap-3 sm:grid-cols-3'>
            {progress.achievements.map((achievement) => {
              const content = ACHIEVEMENT_CONTENT[achievement.key]
              return (
                <Achievement
                  detail={content.detail}
                  icon={content.icon}
                  key={achievement.key}
                  label={content.label}
                  unlocked={achievement.unlockedAt !== null}
                />
              )
            })}
          </CardContent>
        </Card>
      </section>

      <p className='text-muted-foreground text-xs'>Espaço de estudo: {organization.name}</p>
    </AppPageLayout>
  )
}

function MetricCard({
  icon,
  label,
  tone,
  value,
}: Readonly<{
  icon: ReactNode
  label: string
  tone: 'blue' | 'emerald' | 'orange' | 'violet'
  value: string
}>) {
  const toneClasses = {
    blue: 'bg-blue-500/10 text-blue-500',
    emerald: 'bg-emerald-500/10 text-emerald-500',
    orange: 'bg-orange-500/10 text-orange-500',
    violet: 'bg-violet-500/10 text-violet-500',
  } as const

  return (
    <Card>
      <CardContent className='flex items-center gap-3 p-4'>
        <span
          className={`flex size-10 items-center justify-center rounded-xl ${toneClasses[tone]}`}
        >
          {icon}
        </span>
        <div>
          <p className='text-muted-foreground text-xs'>{label}</p>
          <p className='font-semibold text-lg'>{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function AccuracyChart({
  dailyActivity,
}: Readonly<{ dailyActivity: StudyProgress['dailyActivity'] }>) {
  const points = dailyActivity.flatMap((day, index) => {
    if (!day.answers) return []
    return [{ accuracy: (day.correct / day.answers) * 100, x: index * 16.66 + 2 }]
  })
  const polyline = points.map(({ accuracy, x }) => `${x},${100 - accuracy}`).join(' ')

  return (
    <div className='space-y-3'>
      <div className='relative h-48 rounded-xl border bg-muted/20 p-3'>
        {points.length ? (
          <svg
            aria-label='Gráfico de precisão diária'
            className='h-full w-full overflow-visible'
            role='img'
            viewBox='0 0 104 100'
          >
            {[20, 40, 60, 80].map((line) => (
              <line className='stroke-border' key={line} x1='0' x2='104' y1={line} y2={line} />
            ))}
            {points.length > 1 && (
              <polyline
                fill='none'
                points={polyline}
                className='stroke-primary'
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth='2.5'
                vectorEffect='non-scaling-stroke'
              />
            )}
            {points.map(({ accuracy, x }) => (
              <circle
                className='fill-background stroke-primary'
                cx={x}
                cy={100 - accuracy}
                key={x}
                r='2.2'
                strokeWidth='1.5'
                vectorEffect='non-scaling-stroke'
              />
            ))}
          </svg>
        ) : (
          <p className='absolute inset-0 flex items-center justify-center text-muted-foreground text-sm'>
            Suas respostas aparecerão aqui.
          </p>
        )}
      </div>
      <div className='flex justify-between text-muted-foreground text-xs'>
        <span>0%</span>
        <span>Precisão</span>
        <span>100%</span>
      </div>
    </div>
  )
}

function Achievement({
  detail,
  icon: Icon,
  label,
  unlocked,
}: Readonly<{
  detail: string
  icon: ComponentType<{ className?: string }>
  label: string
  unlocked: boolean
}>) {
  return (
    <div className={`rounded-xl border p-3 ${unlocked ? '' : 'opacity-55'}`}>
      <span className='mb-3 flex size-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-500'>
        {unlocked ? <Icon className='size-4' /> : <LockKeyhole className='size-4' />}
      </span>
      <p className='font-medium text-sm'>{label}</p>
      <p className='text-muted-foreground text-xs'>{unlocked ? detail : `Bloqueada · ${detail}`}</p>
    </div>
  )
}
