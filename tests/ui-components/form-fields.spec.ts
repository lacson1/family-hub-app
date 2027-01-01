import { test, expect } from '@playwright/test';
import { login } from '../utils/auth-helpers';
import { openAddForm } from '../utils/ui-helpers';
import { faker } from '@faker-js/faker';

test.describe('Form Fields - UI Components', () => {
    test.beforeEach(async ({ page }) => {
        await login(page);
    });

    test.describe('Text Input Fields', () => {
        test('should type into text input field', async ({ page }) => {
            const input = (await openAddForm(page, 'Contacts')).getByPlaceholder('John Smith');
            const name = faker.person.fullName();
            await input.fill(name);
            await expect(input).toHaveValue(name);
        });

        test('should clear text input field', async ({ page }) => {
            const input = (await openAddForm(page, 'Tasks')).getByLabel('Task title');
            await input.fill('Test Task');
            await input.clear();
            await expect(input).toHaveValue('');
        });

        test('should show placeholder text in empty fields', async ({ page }) => {
            const input = (await openAddForm(page, 'Calendar')).getByPlaceholder('Event title');
            await expect(input).toHaveValue('');
        });
    });

    test.describe('Email Input Fields', () => {
        test('should accept valid email format', async ({ page }) => {
            const input = (await openAddForm(page, 'Contacts')).getByPlaceholder('john@example.com');
            await expect(input).toHaveAttribute('type', 'email');
            const email = faker.internet.email();
            await input.fill(email);
            await expect(input).toHaveValue(email);
        });
    });

    test.describe('Phone Input Fields', () => {
        test('should accept phone number input', async ({ page }) => {
            const input = (await openAddForm(page, 'Contacts')).getByPlaceholder('(555) 123-4567').first();
            await input.fill('555-123-4567');
            await expect(input).toHaveValue('555-123-4567');
        });
    });

    test.describe('Date Input Fields', () => {
        for (const [name, label] of [['Tasks', 'Task due date'], ['Calendar', 'Event date']] as const) {
            test(`should select date from date picker in the ${name} form`, async ({ page }) => {
                const input = (await openAddForm(page, name)).getByLabel(label);
                await input.fill('2030-12-25');
                await expect(input).toHaveValue('2030-12-25');
            });
        }
    });

    test.describe('Time Input Fields', () => {
        test('should select time from time picker', async ({ page }) => {
            const input = (await openAddForm(page, 'Calendar')).getByLabel('Event start time');
            await input.fill('14:30');
            await expect(input).toHaveValue('14:30');
        });
    });

    test.describe('Select Dropdown Fields', () => {
        test('should open and select from dropdown', async ({ page }) => {
            const select = (await openAddForm(page, 'Tasks')).getByLabel('Select task priority level');
            await select.selectOption('high');
            await expect(select).toHaveValue('high');
        });

        test('should show all dropdown options', async ({ page }) => {
            const options = (await openAddForm(page, 'Calendar')).getByLabel('Event type').locator('option');
            expect(await options.evaluateAll(all => all.map(option => (option as HTMLOptionElement).value)))
                .toEqual(['family', 'personal', 'work']);
        });

        test('should change dropdown value', async ({ page }) => {
            const select = (await openAddForm(page, 'Contacts')).getByLabel('Contact category');
            await select.selectOption('Medical');
            await expect(select).toHaveValue('Medical');
            await select.selectOption('School');
            await expect(select).toHaveValue('School');
        });
    });

    test.describe('Textarea Fields', () => {
        test('should type multi-line text in textarea', async ({ page }) => {
            const textarea = (await openAddForm(page, 'Calendar')).getByPlaceholder('Event description');
            await textarea.fill('Line 1\nLine 2\nLine 3');
            await expect(textarea).toHaveValue('Line 1\nLine 2\nLine 3');
        });
    });

    test.describe('Number Input Fields', () => {
        test('should accept numeric input in number fields', async ({ page }) => {
            const input = (await openAddForm(page, 'Money')).getByPlaceholder('0.00');
            await expect(input).toHaveAttribute('type', 'number');
            await input.fill('150.50');
            await expect(input).toHaveValue('150.50');
        });
    });

    test.describe('File Upload Fields', () => {
        test('should show file upload button in image picker', async ({ page }) => {
            const dialog = await openAddForm(page, 'Family');
            await dialog.getByText('Click to change pattern or upload photo').locator('..').locator('.cursor-pointer').click();
            const input = page.locator('input[type="file"]');
            await expect(input).toHaveAttribute('accept', /image/);
        });
    });

    test.describe('Field Disabled States', () => {
        test('should not allow input in disabled fields', async ({ page }) => {
            const dialog = await openAddForm(page, 'Calendar');
            await expect(dialog.getByLabel('Event start time')).toBeEnabled();
            await dialog.getByLabel('All-day event').check();
            await expect(dialog.getByLabel('Event start time')).toBeDisabled();
        });
    });

    test.describe('Keyboard Navigation in Forms', () => {
        test('should navigate form fields with Tab and Shift+Tab', async ({ page }) => {
            const dialog = await openAddForm(page, 'Shopping');
            await dialog.getByLabel('Shopping item name').focus();
            await page.keyboard.press('Tab');
            await expect(dialog.getByLabel('Item quantity')).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await expect(dialog.getByLabel('Shopping item name')).toBeFocused();
        });
    });

    test.describe('Field Value Persistence', () => {
        test('should maintain field values during form interaction', async ({ page }) => {
            const dialog = await openAddForm(page, 'Contacts');
            await dialog.getByPlaceholder('John Smith').fill('Test Person');
            await dialog.getByPlaceholder('john@example.com').fill('test@example.com');
            await dialog.getByLabel('Contact category').selectOption('Work');
            await expect(dialog.getByPlaceholder('John Smith')).toHaveValue('Test Person');
            await expect(dialog.getByPlaceholder('john@example.com')).toHaveValue('test@example.com');
        });
    });
});
