import { useRouter } from '@tanstack/react-router'
import { authClient } from '@twincam/auth/client'
import type { PublicOrganization } from '@twincam/core/contracts/users'
import { Button } from '@twincam/ui/components/button'
import { Card, CardContent, CardHeader, CardTitle } from '@twincam/ui/components/card'
import { Field, FieldDescription, FieldError, FieldLabel } from '@twincam/ui/components/field'
import { Input } from '@twincam/ui/components/input'
import { type FormEvent, useEffect, useState } from 'react'
import { AppPageHeader } from '../../components/app-page-header'

interface OrganizationPageProps {
  organization: PublicOrganization
  role: string
}

export function OrganizationPage({ organization, role }: Readonly<OrganizationPageProps>) {
  const router = useRouter()
  const [organizations, setOrganizations] = useState<PublicOrganization[]>([])
  const [isPending, setIsPending] = useState(true)
  const [email, setEmail] = useState('')
  const [feedback, setFeedback] = useState<string>()
  const canInvite = role === 'owner' || role === 'admin'

  useEffect(() => {
    authClient.organization.list().then((result) => {
      if (result.data) setOrganizations(result.data)
      setIsPending(false)
    })
  }, [])

  const switchOrganization = async (organizationId: string) => {
    await authClient.organization.setActive({ organizationId })
    await router.invalidate()
    await router.navigate({ to: '/organization' })
  }

  const invite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFeedback(undefined)
    const result = await authClient.organization.inviteMember({
      email: email.trim(),
      role: 'member',
    })

    if (result.error) {
      setFeedback(result.error.message ?? 'Não foi possível enviar o convite.')
      return
    }

    setEmail('')
    setFeedback('Convite registrado para envio.')
  }

  return (
    <section className='mx-auto flex w-full max-w-3xl flex-col gap-6 p-6'>
      <AppPageHeader description={`Tenant ativo: ${organization.slug}`} title={organization.name} />

      <Card>
        <CardHeader>
          <CardTitle>Alternar organização</CardTitle>
        </CardHeader>
        <CardContent>
          <Field name='active-organization'>
            <FieldLabel>Workspace ativo</FieldLabel>
            <select
              className='h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'
              disabled={isPending}
              onChange={(event) => switchOrganization(event.target.value)}
              value={organization.id}
            >
              {(organizations.length > 0 ? organizations : [organization]).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>
        </CardContent>
      </Card>

      {canInvite ? (
        <Card>
          <CardHeader>
            <CardTitle>Convidar membro</CardTitle>
          </CardHeader>
          <CardContent>
            <form className='flex flex-col gap-4 sm:flex-row sm:items-end' onSubmit={invite}>
              <Field className='flex-1' name='member-email'>
                <FieldLabel>Email</FieldLabel>
                <Input
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder='pessoa@empresa.com'
                  required
                  type='email'
                  value={email}
                />
                <FieldDescription>O novo membro entra com o papel member.</FieldDescription>
                <FieldError>{feedback}</FieldError>
              </Field>
              <Button type='submit'>Enviar convite</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </section>
  )
}
