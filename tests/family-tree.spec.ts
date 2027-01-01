import { test, expect } from '@playwright/test';
import { DashboardPage } from './page-objects/DashboardPage';
import { FamilyTreePage } from './page-objects/FamilyTreePage';
import { login } from './utils/auth-helpers';
import { daysFromNow, unique } from './utils/ui-helpers';
import { faker } from '@faker-js/faker';

test.describe('Family Tree Management', () => {
    let familyTreePage: FamilyTreePage;
    let dashboardPage: DashboardPage;

    test.beforeEach(async ({ page }) => {
        await login(page);
        dashboardPage = new DashboardPage(page);
        familyTreePage = new FamilyTreePage(page);
        await dashboardPage.navigateToFamilyTree();
    });

    test('should display family tree page', async () => {
        await dashboardPage.expectOnFamilyTreeView();
        await expect(familyTreePage.addMemberButton).toBeVisible();
    });

    test('should add a new family member', async () => {
        const memberName = unique('Member');
        const memberRole = 'Sibling';

        await familyTreePage.addMember({
            name: memberName,
            role: memberRole,
            phone: faker.phone.number(),
            email: faker.internet.email(),
        });

        await familyTreePage.expectMemberVisible(memberName);
    });

    test('should not count a birthday that is still to come in the age', async () => {
        const name = unique('Member');
        const birthday = daysFromNow(2);
        const birthDate = `${Number(birthday.slice(0, 4)) - 20}${birthday.slice(4)}`;
        await familyTreePage.addMember({ name, role: 'Sibling', birthDate });

        await familyTreePage.gotoTree();
        await expect(familyTreePage.getMember(name).locator('..')).toContainText('Age: 19');
    });

    test('should edit family member details', async () => {
        const originalName = unique('Member');
        const updatedName = unique('Member');
        const originalRole = 'Parent';

        // Add a member first
        await familyTreePage.addMember({
            name: originalName,
            role: originalRole,
        });

        // Edit the member
        await familyTreePage.editMember(originalName, {
            name: updatedName,
            role: 'Grandparent',
            phone: faker.phone.number(),
        });

        await familyTreePage.expectMemberVisible(updatedName);
        await familyTreePage.expectMemberNotVisible(originalName);
    });

    test('should delete a family member', async () => {
        const memberName = unique('Member');

        // Add a member
        await familyTreePage.addMember({
            name: memberName,
            role: 'Child',
        });

        await familyTreePage.expectMemberVisible(memberName);

        // Delete the member
        await familyTreePage.deleteMember(memberName);

        await familyTreePage.expectMemberNotVisible(memberName);
    });

    test('should add member with complete details', async () => {
        const memberName = unique('Member');

        await familyTreePage.addMember({
            name: memberName,
            role: 'Parent',
            phone: faker.phone.number(),
            email: faker.internet.email(),
        });

        await familyTreePage.expectMemberVisible(memberName);
    });

    test('should create relationship between members', async () => {
        const parent = unique('Member');
        const child = unique('Member');

        // Add two members
        await familyTreePage.addMember({
            name: parent,
            role: 'Parent',
        });

        await familyTreePage.addMember({
            name: child,
            role: 'Child',
        });

        // Create relationship
        await familyTreePage.addRelationship(parent, child, 'Parent of');

        // The tree shows both members
        await familyTreePage.expectMemberVisible(parent);
        await familyTreePage.expectMemberVisible(child);

        // It shows a couple once
        const spouse = unique('Member');
        await familyTreePage.goto();
        await familyTreePage.addMember({ name: spouse, role: 'Spouse' });
        await familyTreePage.addRelationship(parent, spouse, 'Spouse');
        await expect(familyTreePage.getMember(spouse)).toHaveCount(1);
        await expect(familyTreePage.getMember(parent)).toHaveCount(1);
        await familyTreePage.expectMemberVisible(child);
    });
});

