import { test, expect } from '@playwright/test';

const baseURL = process.env.SMOKE_BASE_URL;
const email = process.env.SMOKE_TEST_EMAIL;
const password = process.env.SMOKE_TEST_PASSWORD;

test('login → start round → question visible', async ({ page }) => {
  if (!baseURL) {
    throw new Error('SMOKE_BASE_URL is not set');
  }
  if (!email) {
    throw new Error('SMOKE_TEST_EMAIL is not set');
  }
  if (!password) {
    throw new Error('SMOKE_TEST_PASSWORD is not set');
  }

  await page.goto('./');

  await expect(page.getByRole('heading', { name: 'Петроградский знаток' })).toBeVisible();
  await expect(page.locator('#email')).toBeVisible();
  await expect(page.locator('#password')).toBeVisible();

  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Войти', exact: true }).click();

  await expect(page.getByRole('button', { name: 'Начать', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Начать', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Выберите уровень' })).toBeVisible();
  await page.getByRole('button', { name: 'Лёгкий', exact: true }).click();

  await expect(page.getByText('Как называется эта улица?')).toBeVisible();
  await expect(page.getByText(/^\d+\s+из\s+\d+$/i)).toBeVisible();
});
