import { expect, test } from '../helpers/app-test'

const uniqueName = () => `E2E cartões ${crypto.randomUUID().slice(0, 8)}`

test.describe('@collections persisted study flow', () => {
  test('creates a collection and card, then reads them after reload', async ({ page }) => {
    const collectionName = uniqueName()
    const front = `olá ${crypto.randomUUID().slice(0, 6)}`

    await page.goto('/collections')
    await page.getByRole('button', { name: 'Nova coleção' }).click()
    await page.getByRole('textbox', { name: 'Nome da coleção' }).fill(collectionName)
    await page
      .getByRole('textbox', { name: 'Descrição da coleção' })
      .fill('Criada pela jornada E2E.')
    await page.getByRole('button', { name: 'Criar coleção' }).click()

    const collectionCard = page.locator('[data-slot="card"]').filter({ hasText: collectionName })
    await expect(collectionCard).toBeVisible()
    await collectionCard.getByRole('link', { name: 'Estudar coleção' }).click()

    await expect(page).toHaveURL(/collectionId=/)
    await page.getByRole('link', { name: 'Criar cartão' }).click()
    await expect(page).toHaveURL(/\/flashcards\/create\?collectionId=/)
    await page.getByRole('textbox', { name: 'Frente em português' }).fill(front)
    await page.getByRole('textbox', { name: 'Verso em inglês' }).fill('hello')
    await page.getByRole('textbox', { name: 'Exemplo opcional' }).fill('Hello, how are you?')
    await page.getByRole('button', { name: 'Adicionar cartão' }).click()

    await page.getByRole('link', { name: 'Voltar aos cartões' }).click()
    const card = page.getByRole('button', { name: `Estudar ${front}` })
    await expect(card).toContainText('hello')
    await page.reload()
    const collectionId = new URL(page.url()).searchParams.get('collectionId')
    await expect(page.getByRole('combobox', { name: 'Coleção' })).toHaveValue(collectionId ?? '')
    await expect(page.getByRole('button', { name: `Estudar ${front}` })).toContainText('hello')

    await page.getByRole('button', { name: `Estudar ${front}` }).click()
    await expect(page.getByText(front, { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Revelar inglês' }).click()
    await expect(page.getByText('hello', { exact: true })).toBeVisible()
  })
})
