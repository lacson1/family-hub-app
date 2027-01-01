import { Page, expect } from '@playwright/test';
import { navigateTo } from '../utils/auth-helpers';
import { getDialog, submitDialog } from '../utils/ui-helpers';

const DAY = 24 * 60 * 60 * 1000;
const weekOf = (date: Date) => Math.floor((date.getTime() / DAY + 4) / 7); // Weeks start on Sunday

export class EventsPage {
    constructor(private page: Page) { }

    get addEventButton() {
        return this.page.getByRole('button', { name: 'Add Event', exact: true });
    }

    get eventTitleInput() {
        return getDialog(this.page).getByPlaceholder('Event title');
    }

    get eventDateInput() {
        return getDialog(this.page).getByLabel('Event date');
    }

    get eventTimeInput() {
        return getDialog(this.page).getByLabel('Event start time');
    }

    get eventTypeSelect() {
        return getDialog(this.page).getByLabel('Event type');
    }

    get eventDescriptionInput() {
        return getDialog(this.page).getByPlaceholder('Event description');
    }

    getEvent(title: string) {
        return this.page.locator('.fc-event').getByText(title, { exact: true });
    }

    async goto() {
        await navigateTo(this.page, 'Calendar');
    }

    // The month view hides events of a full day behind "+ more", so look in the week's list
    async showWeekOf(date: string) {
        await this.page.getByRole('button', { name: 'List', exact: true }).click();
        await this.page.getByRole('button', { name: 'Today', exact: true }).click();
        for (let week = weekOf(new Date()); week < weekOf(new Date(date)); week++) {
            await this.page.getByRole('button', { name: 'Next period' }).click();
        }
    }

    async addEvent(event: { title: string; date: string; time: string; type?: string; description?: string }) {
        await this.addEventButton.click();
        await this.eventTitleInput.fill(event.title);
        await this.eventDateInput.fill(event.date);
        await this.eventTimeInput.fill(event.time);
        if (event.type) await this.eventTypeSelect.selectOption(event.type);
        if (event.description) await this.eventDescriptionInput.fill(event.description);
        await submitDialog(this.page);
        await this.showWeekOf(event.date);
    }

    async openEvent(title: string) {
        await this.getEvent(title).click();
        await expect(getDialog(this.page).getByRole('heading', { name: title, exact: true })).toBeVisible();
    }

    async editEvent(oldTitle: string, newData: { title?: string; date?: string; time?: string }) {
        await this.openEvent(oldTitle);
        await getDialog(this.page).getByRole('button', { name: 'Edit', exact: true }).click();
        if (newData.title) await this.eventTitleInput.fill(newData.title);
        if (newData.date) await this.eventDateInput.fill(newData.date);
        if (newData.time) await this.eventTimeInput.fill(newData.time);
        await submitDialog(this.page);
    }

    async deleteEvent(title: string) {
        await this.openEvent(title);
        await getDialog(this.page).getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(getDialog(this.page)).toBeHidden();
    }

    async expectEventVisible(title: string) {
        await expect(this.getEvent(title)).toBeVisible();
    }

    async expectEventNotVisible(title: string) {
        await expect(this.getEvent(title)).toBeHidden();
    }
}
