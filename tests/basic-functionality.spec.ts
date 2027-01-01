import { test, expect } from '@playwright/test';
import { AuthPage } from './page-objects/AuthPage';
import { faker } from '@faker-js/faker';

test.describe('Basic App Functionality', () => {
  test('should load auth page', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByTestId('email')).toBeVisible();
    await expect(page.getByTestId('password')).toBeVisible();
    await expect(page.getByTestId('signin-button')).toBeVisible();
  });

  test('should sign up and see family setup', async ({ page }) => {
    const authPage = new AuthPage(page);
    await authPage.goto();
    await authPage.register('New User', `${faker.string.uuid()}@example.com`, 'TestPassword123!');
    await authPage.expectFamilySetup();
  });
});
