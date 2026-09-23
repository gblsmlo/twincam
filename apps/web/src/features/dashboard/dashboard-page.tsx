import { Link } from '@tanstack/react-router'
import type { PublicOrganization, PublicUser } from '@twincam/core/contracts/users'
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
import type { ReactNode } from 'react'
import { AppPageHeader } from '../../components/app-page-header'

interface DashboardPageProps {
  organization: PublicOrganization
  user: PublicUser
}

const ACCURACY = [72, 80, 76, 88, 84, 92, 89]
const ACTIVE_DAYS = [1, 1, 0, 1, 1, 1, 1]
const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

export function DashboardPage({ organization, user }: Readonly<DashboardPageProps>) {
  const firstName = user.name.split(' ')[0]

  return (
    <main className='mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 sm:p-6 lg:p-8'>
      <section className='relative overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/10 via-background to-background p-6 sm:p-8'>
        <Sparkles className='absolute -top-8 -right-5 size-36 text-primary/10' />
        <AppPageHeader
          actions={
            <Button render={<Link to='/flashcards' />} size='lg'>
              Começar revisão <ArrowRight />
            </Button>
          }
          className='relative sm:items-center'
          description={
            <>
              <span className='block text-sm'>Boa jornada, {firstName}.</span>
              Você está a uma sessão de bater sua meta semanal. Revise cartões por alguns minutos e
              mantenha o ritmo.
            </>
          }
          title='Continue sua sequência no Twinflash'
        />
      </section>

      <section
        aria-label='Resumo de progresso'
        className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'
      >
        <MetricCard icon={<Flame />} label='Sequência atual' tone='orange' value='6 dias' />
        <MetricCard icon={<Target />} label='Precisão média' tone='blue' value='86%' />
        <MetricCard icon={<Trophy />} label='XP acumulado' tone='violet' value='1.240 XP' />
        <MetricCard icon={<Sparkles />} label='Cartões estudados' tone='emerald' value='248' />
      </section>

      <section className='grid gap-4 lg:grid-cols-[1.4fr_1fr]'>
        <Card>
          <CardHeader className='flex-row items-start justify-between gap-4'>
            <div>
              <CardTitle>Acerto por dia</CardTitle>
              <CardDescription>Precisão nas últimas sete sessões</CardDescription>
            </div>
            <Badge variant='secondary'>+14% na semana</Badge>
          </CardHeader>
          <CardContent>
            <AccuracyChart />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Dias de uso</CardTitle>
            <CardDescription>Seu ritmo nesta semana</CardDescription>
          </CardHeader>
          <CardContent className='space-y-5'>
            <div className='flex items-end justify-between gap-2'>
              {ACTIVE_DAYS.map((active, index) => (
                <div className='flex flex-1 flex-col items-center gap-2' key={WEEKDAYS[index]}>
                  <div
                    aria-label={`${WEEKDAYS[index]}: ${active ? 'estudado' : 'sem estudo'}`}
                    className={`flex h-24 w-full items-end rounded-lg border p-1 ${active ? 'bg-primary/10' : 'bg-muted/30'}`}
                    role='img'
                  >
                    <div
                      className={`w-full rounded-md ${active ? 'h-full bg-primary' : 'h-2 bg-muted-foreground/20'}`}
                    />
                  </div>
                  <span className='text-muted-foreground text-xs'>{WEEKDAYS[index]}</span>
                </div>
              ))}
            </div>
            <div className='flex items-center justify-between rounded-xl bg-muted/40 p-3 text-sm'>
              <span className='text-muted-foreground'>Meta semanal</span>
              <span className='font-semibold'>6 de 7 dias</span>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className='grid gap-4 lg:grid-cols-[1fr_1.4fr]'>
        <Card>
          <CardHeader>
            <CardTitle>Próximo nível</CardTitle>
            <CardDescription>Continue acumulando XP para desbloquear Mestre</CardDescription>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='flex items-center justify-between text-sm'>
              <span className='font-medium'>Nível 4 · Explorador</span>
              <span className='text-muted-foreground'>1.240 / 1.500 XP</span>
            </div>
            <Progress aria-label='Progresso para o próximo nível' value={83}>
              <ProgressTrack>
                <ProgressIndicator />
              </ProgressTrack>
            </Progress>
            <p className='text-muted-foreground text-sm'>
              Faltam 260 XP. Uma revisão completa vale até 90 XP.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className='flex-row items-start justify-between gap-4'>
            <div>
              <CardTitle>Conquistas recentes</CardTitle>
              <CardDescription>Pequenos marcos que mantêm o hábito vivo</CardDescription>
            </div>
            <Trophy className='size-5 text-amber-500' />
          </CardHeader>
          <CardContent className='grid gap-3 sm:grid-cols-3'>
            <Achievement icon={<Flame />} label='Fogo aceso' detail='5 dias seguidos' />
            <Achievement icon={<Target />} label='Precisão alta' detail='90% em uma sessão' />
            <Achievement icon={<LockKeyhole />} label='Próxima' detail='Estude amanhã' locked />
          </CardContent>
        </Card>
      </section>

      <p className='text-muted-foreground text-xs'>Espaço de estudo: {organization.name}</p>
    </main>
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

function AccuracyChart() {
  const points = ACCURACY.map((value, index) => `${index * 16.66 + 2},${100 - value}`).join(' ')

  return (
    <div className='space-y-3'>
      <div className='relative h-48 rounded-xl border bg-muted/20 p-3'>
        <svg
          aria-label='Gráfico de precisão diária'
          className='h-full w-full overflow-visible'
          role='img'
          viewBox='0 0 104 100'
        >
          {[20, 40, 60, 80].map((line) => (
            <line className='stroke-border' key={line} x1='0' x2='104' y1={line} y2={line} />
          ))}
          <polyline
            fill='none'
            points={points}
            className='stroke-primary'
            strokeLinecap='round'
            strokeLinejoin='round'
            strokeWidth='2.5'
            vectorEffect='non-scaling-stroke'
          />
          {ACCURACY.map((value, index) => (
            <circle
              className='fill-background stroke-primary'
              cx={index * 16.66 + 2}
              cy={100 - value}
              key={value + index}
              r='2.2'
              strokeWidth='1.5'
              vectorEffect='non-scaling-stroke'
            />
          ))}
        </svg>
        <div className='absolute inset-x-3 bottom-2 flex justify-between text-muted-foreground text-[10px]'>
          {WEEKDAYS.map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>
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
  icon,
  label,
  locked = false,
}: Readonly<{ detail: string; icon: ReactNode; label: string; locked?: boolean }>) {
  return (
    <div className={`rounded-xl border p-3 ${locked ? 'opacity-55' : ''}`}>
      <span className='mb-3 flex size-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-500'>
        {icon}
      </span>
      <p className='font-medium text-sm'>{label}</p>
      <p className='text-muted-foreground text-xs'>{detail}</p>
    </div>
  )
}
