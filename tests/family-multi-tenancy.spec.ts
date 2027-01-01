import { test, expect, type Page } from '@playwright/test';
import { AuthPage } from './page-objects/AuthPage';
import { FamilyTreePage } from './page-objects/FamilyTreePage';
import { TasksPage } from './page-objects/TasksPage';
import { navigateTo } from './utils/auth-helpers';
import { faker } from '@faker-js/faker';

const newEmail = () => `${faker.string.uuid()}@example.com`;

async function signUp(page: Page, name: string, email = newEmail()) {
  const authPage = new AuthPage(page);
  await authPage.goto();
  await authPage.register(name, email, 'TestPassword123!');
  await authPage.expectFamilySetup();
}

async function createFamily(page: Page, name: string) {
  await page.getByTestId('family-name').fill(name);
  await page.getByTestId('create-family-button').click();
  await expect(page.getByText('Invite Family Members')).toBeVisible({ timeout: 10000 });
}

async function expectInFamily(page: Page, name: string) {
  await expect(page.getByTestId('family-switcher')).toContainText(name, { timeout: 10000 });
}

// Tasks are assigned to a family member, and a new family has none
async function addTask(page: Page, title: string) {
  const family = new FamilyTreePage(page);
  await family.goto();
  await family.addMember({ name: 'Alex', role: 'Child' });

  const tasks = new TasksPage(page);
  await tasks.goto();
  await tasks.addTask({ title, assignee: 'Alex' });
  await tasks.expectTaskVisible(title);
}

test.describe('Family Multi-tenancy', () => {
  test('should create family and verify data isolation', async ({ browser }) => {
    const users = [
      { name: 'User One', family: 'Smith Family', task: 'Family 1 Task' },
      { name: 'User Two', family: 'Johnson Family', task: 'Family 2 Task' },
    ];
    const pages: Page[] = [];

    for (const user of users) {
      const page = await (await browser.newContext()).newPage();
      pages.push(page);
      await signUp(page, user.name);
      await createFamily(page, user.family);
      await page.getByTestId('skip-invite-button').click();
      await page.getByRole('button', { name: 'Get Started' }).click();
      await expectInFamily(page, user.family);
      await addTask(page, user.task);
    }

    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      await page.reload();
      const tasks = new TasksPage(page);
      await tasks.goto();
      await tasks.expectTaskVisible(users[i].task);
      await tasks.expectTaskNotVisible(users[1 - i].task);
    }

    for (const page of pages) await page.context().close();
  });

  test('should handle family invitation flow', async ({ browser }) => {
    const inviter = await (await browser.newContext()).newPage();
    const invitee = await (await browser.newContext()).newPage();
    const inviteeEmail = newEmail();

    // User 1 creates a family and invites user 2
    await signUp(inviter, 'Inviter User');
    await createFamily(inviter, 'Invite Test Family');
    await inviter.getByTestId('invite-email').fill(inviteeEmail);
    await inviter.getByTestId('send-invite-button').click();
    await expect(inviter.getByText('All Set!')).toBeVisible({ timeout: 10000 });
    const inviteCode = await inviter.getByTestId('invite-code').innerText();
    await inviter.getByRole('button', { name: 'Get Started' }).click();
    await expectInFamily(inviter, 'Invite Test Family');

    // User 2 signs up and joins with the code
    await signUp(invitee, 'Invitee User', inviteeEmail);
    await invitee.getByTestId('invite-code').fill(inviteCode);
    await invitee.getByTestId('accept-invite-button').click();
    await expectInFamily(invitee, 'Invite Test Family');

    // What user 1 adds reaches user 2 without a reload
    await navigateTo(invitee, 'Tasks');
    await addTask(inviter, 'Shared Task');
    await new TasksPage(invitee).expectTaskVisible('Shared Task');

    await inviter.context().close();
    await invitee.context().close();
  });
});
