import { test, expect } from '@playwright/test';
import { login, navigateTo } from '../utils/auth-helpers';
import { getDialog, getItemButton } from '../utils/ui-helpers';
import { ContactsPage } from '../page-objects/ContactsPage';
import { FamilyTreePage } from '../page-objects/FamilyTreePage';
import { ShoppingPage } from '../page-objects/ShoppingPage';
import { TasksPage } from '../page-objects/TasksPage';
import { faker } from '@faker-js/faker';

test.describe('Alert Dialogs - UI Components', () => {
    test.beforeEach(async ({ page }) => {
        await login(page);
    });

    test.describe('Self-relationship Validation', () => {
        test('should not offer to relate a family member to themselves', async ({ page }) => {
            const dialog = await new FamilyTreePage(page).openRelationshipForm();
            const [person, relatedPerson] = [dialog.locator('#person'), dialog.locator('#relatedPerson')];
            const option = (name: string) => relatedPerson.locator('option', { hasText: name });
            await expect(option('John Doe')).toHaveCount(1);

            await relatedPerson.selectOption({ label: 'John Doe (Parent)' });
            await person.selectOption({ label: 'John Doe (Parent)' });
            await expect(option('John Doe')).toHaveCount(0);
            await expect(option('Jane Doe')).toHaveCount(1);

            // The earlier choice is gone too, so there is nothing to submit
            await expect(relatedPerson).toHaveValue('');
            await expect(dialog.locator('button[type="submit"]')).toBeDisabled();
        });
    });

    test.describe('Alert vs Custom Dialog Comparison', () => {
        test('should prefer custom ConfirmDialog over native alert for better UX', async ({ page }) => {
            let nativeDialogs = 0;
            page.on('dialog', dialog => {
                nativeDialogs++;
                return dialog.accept();
            });

            const name = `Custom dialog ${faker.string.uuid()}`;
            const expectCustomDialog = async (label: string) => {
                await getItemButton(page, name, label).click();
                await expect(getDialog(page)).toContainText('Confirm Delete');
                await getDialog(page).getByRole('button', { name: 'Cancel' }).click();
            };

            const tasks = new TasksPage(page);
            await tasks.goto();
            await tasks.addTask({ title: name });
            await expectCustomDialog('Delete task');

            const contacts = new ContactsPage(page);
            await contacts.goto();
            await contacts.addContact({ name, category: 'Other' });
            await expectCustomDialog('Delete contact');

            const shopping = new ShoppingPage(page);
            await shopping.goto();
            await shopping.addItem({ name, quantity: '1' });
            await expectCustomDialog('Delete item');

            expect(nativeDialogs).toBe(0);
        });

        test('should open every page without native dialogs', async ({ page }) => {
            let nativeDialogs = 0;
            page.on('dialog', dialog => {
                nativeDialogs++;
                return dialog.accept();
            });
            for (const name of ['Family', 'Tasks', 'Calendar', 'Contacts']) await navigateTo(page, name);
            expect(nativeDialogs).toBe(0);
        });
    });
});
