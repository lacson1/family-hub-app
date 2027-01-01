import { test, expect } from '@playwright/test';
import { login, navigateTo } from './utils/auth-helpers';
import { getDialog } from './utils/ui-helpers';

test.describe('User Flow Simulation - Complete End-to-End Test', () => {
    test.beforeEach(async ({ page }) => {
        await login(page);
        await navigateTo(page, 'User Flow');
    });

    test('Step 1: Page loads and welcome alert shows', async ({ page }) => {
        await expect(page.getByRole('alert')).toContainText('Welcome!');
    });

    test('Steps 2-5: Submit the form, confirm, and see both alerts', async ({ page }) => {
        const input = page.getByLabel('Your Message');
        await input.fill('Test message for user flow simulation');
        await expect(page.getByText('Characters: 37')).toBeVisible();

        await page.getByRole('button', { name: 'Submit form' }).click();
        await expect(page.getByRole('alert')).toContainText('Form submitted successfully!');

        await expect(getDialog(page)).toContainText(/confirm/i);
        await getDialog(page).getByRole('button', { name: /yes|continue|confirm/i }).click();
        await expect(getDialog(page)).toBeHidden();
        await expect(page.getByRole('alert')).toContainText('Error: Action failed.');
    });

    test('Step 6: Test responsive design at different viewports', async ({ page }) => {
        for (const [width, height] of [[375, 667], [768, 1024], [1920, 1080]]) {
            await page.setViewportSize({ width, height });
            await expect(page.getByLabel('Your Message')).toBeVisible();
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
            expect(overflow, `${width}px wide`).toBeLessThanOrEqual(0);
        }
    });

    test('Step 7: Complete the flow with the keyboard', async ({ page }) => {
        await page.getByLabel('Your Message').focus();
        await page.keyboard.type('Keyboard navigation test');
        await page.keyboard.press('Tab');
        await expect(page.getByRole('button', { name: 'Submit form' })).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page.getByRole('alert')).toContainText('Form submitted successfully!');

        await expect(getDialog(page)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(getDialog(page)).toBeHidden();
    });

    test('Step 8: Verify screen reader accessibility', async ({ page }) => {
        await expect(page.getByRole('heading', { level: 1, name: 'User Flow Simulation Demo' })).toBeVisible();
        const input = page.getByLabel('Your Message');
        await expect(input).toHaveAttribute('aria-required', 'true');
        await expect(input).toHaveAccessibleDescription(/This field is required/);
    });

    test('should show where the focus is', async ({ page }) => {
        const button = page.getByRole('button', { name: 'Submit form' });
        const ring = () => button.evaluate(el => getComputedStyle(el).boxShadow);
        const before = await ring();
        await button.focus();
        await expect.poll(ring).not.toBe(before);
    });
});
