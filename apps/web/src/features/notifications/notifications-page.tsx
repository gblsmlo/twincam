import { Button } from '@twincam/ui/components/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@twincam/ui/components/card'
import { Bell, Check, Flame, Trophy } from 'lucide-react'
import { useState } from 'react'
import { AppPageHeader } from '../../components/app-page-header'

const NOTIFICATIONS = [
  {
    id: 'streak',
    title: 'Sua sequência está acesa',
    description:
      'Você estudou por 6 dias seguidos. Falta um dia para ganhar a medalha de uma semana.',
    time: 'Hoje',
    icon: Flame,
    unread: true,
  },
  {
    id: 'level',
    title: 'Você está perto do próximo nível',
    description: 'Faltam 260 XP para desbloquear o nível Mestre.',
    time: 'Ontem',
    icon: Trophy,
    unread: true,
  },
  {
    id: 'welcome',
    title: 'Bem-vindo ao Twinflash',
    description: 'Organize seus decks em coleções e pratique um pouco todos os dias.',
    time: '22 set',
    icon: Bell,
    unread: false,
  },
] as const

export function NotificationsPage() {
  const [allRead, setAllRead] = useState(false)

  return (
    <main className='mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8'>
      <AppPageHeader
        actions={
          <Button disabled={allRead} onClick={() => setAllRead(true)} size='sm' variant='ghost'>
            {allRead ? 'Tudo lido' : 'Marcar como lidas'}
          </Button>
        }
        description='Acompanhe seus marcos e lembretes de estudo.'
        title='Notificações'
      />

      <Card>
        <CardHeader>
          <CardTitle>Atividade recente</CardTitle>
          <CardDescription>Seus avisos ficam aqui para você não perder o ritmo.</CardDescription>
        </CardHeader>
        <CardContent className='space-y-1'>
          {NOTIFICATIONS.map(
            ({ description, icon: Icon, id, time, title, unread: notificationUnread }) => {
              const unread = notificationUnread && !allRead

              return (
                <div
                  className={`flex gap-4 rounded-xl p-4 ${unread ? 'bg-primary/5' : ''}`}
                  key={id}
                >
                  <span className='flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary'>
                    <Icon className='size-5' />
                  </span>
                  <div className='min-w-0 flex-1 space-y-1'>
                    <div className='flex flex-wrap items-start justify-between gap-2'>
                      <p className='font-medium text-sm'>{title}</p>
                      <span className='text-muted-foreground text-xs'>{time}</span>
                    </div>
                    <p className='text-muted-foreground text-sm'>{description}</p>
                  </div>
                  {unread && (
                    <>
                      <span
                        aria-hidden='true'
                        className='mt-1 size-2 shrink-0 rounded-full bg-primary'
                      />
                      <span className='sr-only'>Não lida</span>
                    </>
                  )}
                </div>
              )
            },
          )}
        </CardContent>
      </Card>

      <div className='flex items-center gap-2 text-muted-foreground text-xs'>
        <Check className='size-4' /> Você está em dia com os avisos importantes.
      </div>
    </main>
  )
}
