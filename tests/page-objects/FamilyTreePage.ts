import { Page, expect } from '@playwright/test';
import { navigateTo } from '../utils/auth-helpers';
import { confirmDelete, getDialog, getItemButton, submitDialog } from '../utils/ui-helpers';

/** Members are managed on the Family page, and their relationships on the Family Tree page */
export class FamilyTreePage {
    constructor(private page: Page) { }

    get addMemberButton() {
        return this.page.locator('main').getByRole('button', { name: 'Add Member', exact: true });
    }

    get addRelationshipButton() {
        return this.page.locator('main').getByRole('button', { name: 'Add Relationship', exact: true });
    }

    get memberNameInput() {
        return getDialog(this.page).getByPlaceholder('Enter full name...');
    }

    get memberPhoneInput() {
        return getDialog(this.page).getByPlaceholder('(123) 456-7890');
    }

    get memberEmailInput() {
        return getDialog(this.page).getByPlaceholder('email@example.com');
    }

    getMember(name: string) {
        return this.page.locator('main').getByText(name, { exact: true });
    }

    async goto() {
        await navigateTo(this.page, 'Family');
    }

    async gotoTree() {
        await navigateTo(this.page, 'Family Tree');
    }

    private async chooseRole(role: string) {
        await getDialog(this.page).getByRole('button', { name: role, exact: true }).click();
    }

    private async showAdditionalInformation() {
        await getDialog(this.page).getByRole('button', { name: 'Show Additional Information' }).click();
    }

    async addMember(member: { name: string; role: string; phone?: string; email?: string; birthDate?: string }) {
        await this.addMemberButton.click();
        await this.memberNameInput.fill(member.name);
        await this.chooseRole(member.role);
        if (member.phone || member.email || member.birthDate) await this.showAdditionalInformation();
        if (member.birthDate) await getDialog(this.page).getByLabel('Birth date').fill(member.birthDate);
        if (member.phone) await this.memberPhoneInput.fill(member.phone);
        if (member.email) await this.memberEmailInput.fill(member.email);
        await submitDialog(this.page);
    }

    async editMember(oldName: string, newData: { name?: string; role?: string; phone?: string }) {
        await getItemButton(this.page, oldName, 'Edit family member').click();
        if (newData.name) await this.memberNameInput.fill(newData.name);
        if (newData.role) await this.chooseRole(newData.role);
        if (newData.phone) await this.showAdditionalInformation();
        if (newData.phone) await this.memberPhoneInput.fill(newData.phone);
        await submitDialog(this.page);
    }

    async deleteMember(name: string) {
        await getItemButton(this.page, name, 'Delete family member').click();
        await confirmDelete(this.page);
    }

    async openRelationshipForm() {
        await this.gotoTree();
        await this.addRelationshipButton.click();
        return getDialog(this.page);
    }

    /** Fill in the relationship form, with members by name */
    async fillRelationship(person1: string, person2: string, type: 'Parent of' | 'Child of' | 'Spouse' | 'Sibling') {
        const dialog = getDialog(this.page);
        await dialog.getByRole('button', { name: type }).click();
        for (const [id, name] of [['#person', person1], ['#relatedPerson', person2]]) {
            const select = dialog.locator(id);
            const value = await select.locator('option', { hasText: name }).first().getAttribute('value');
            await select.selectOption(value);
        }
    }

    async addRelationship(...relationship: Parameters<FamilyTreePage['fillRelationship']>) {
        await this.openRelationshipForm();
        await this.fillRelationship(...relationship);
        await submitDialog(this.page);
    }

    async expectMemberVisible(name: string) {
        await expect(this.getMember(name).first()).toBeVisible();
    }

    async expectMemberNotVisible(name: string) {
        await expect(this.getMember(name)).toHaveCount(0);
    }
}
