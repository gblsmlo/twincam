import { expect, test } from '../helpers/app-test'

const uniqueName = () => `E2E cartões ${crypto.randomUUID().slice(0, 8)}`

test.describe('@collections persisted study flow', () => {
  test('creates a collection and card, then reads them after reload', async ({ page }) => {
    const collectionName = uniqueName()
    const front = `Qual é a resposta ${crypto.randomUUID().slice(0, 6)}?`

    await page.goto('/collections')
    await page.getByRole('button', { name: 'Nova coleção' }).click()
    await page.getByRole('textbox', { name: 'Nome da coleção' }).fill(collectionName)
    await page.getByRole('textbox', { name: 'Descrição' }).fill('Criada pela jornada E2E.')
    await page.getByRole('button', { name: 'Criar coleção' }).click()

    const collectionCard = page.getByRole('article', { name: collectionName })
    await expect(collectionCard).toContainText('0 cartões')
    await expect(collectionCard).toContainText('Nunca estudado')
    await collectionCard.getByRole('link', { name: `Abrir coleção ${collectionName}` }).click()

    await expect(page).toHaveURL(/collectionId=/)
    await page.getByRole('link', { name: 'Adicionar cartão' }).click()
    await expect(page).toHaveURL(/\/flashcards\/create\?collectionId=/)
    await page.getByRole('textbox', { name: 'Frente' }).fill(front)
    await page.getByRole('textbox', { name: 'Verso' }).fill('Resposta E2E')
    await page.getByRole('textbox', { name: 'Observações (opcional)' }).fill('Contexto adicional')
    await page.getByRole('button', { name: 'Adicionar cartão' }).click()

    await page.getByRole('link', { name: 'Voltar aos cartões' }).click()
    const card = page.getByRole('article', { name: front })
    await expect(card).toContainText('Resposta E2E')
    await page.reload()
    await expect(page.getByRole('heading', { name: collectionName })).toBeVisible()
    await expect(card).toContainText('Resposta E2E')

    await page.getByRole('button', { name: `Estudar ${front}` }).click()
    await expect(page.getByText(front, { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Revelar resposta' }).click()
    await expect(page.getByText('Resposta E2E', { exact: true })).toBeVisible()
  })
})
