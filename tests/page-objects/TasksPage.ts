import { Page, expect } from '@playwright/test';
import { DEFAULT_TEST_USER, navigateTo } from '../utils/auth-helpers';
import { confirmDelete, daysFromNow, getDialog, getItemButton, submitDialog } from '../utils/ui-helpers';

export class TasksPage {
    constructor(private page: Page) { }

    get addTaskButton() {
        return this.page.locator('main').getByRole('button', { name: 'Add Task', exact: true });
    }

    get taskTitleInput() {
        return getDialog(this.page).getByLabel('Task title');
    }

    get taskAssigneeSelect() {
        return getDialog(this.page).getByLabel('Select family member to assign task to');
    }

    get taskDueDateInput() {
        return getDialog(this.page).getByLabel('Task due date');
    }

    get taskPrioritySelect() {
        return getDialog(this.page).getByLabel('Select task priority level');
    }

    getTask(title: string) {
        return this.page.locator('main').getByText(title, { exact: true });
    }

    getTaskCheckbox(title: string) {
        return this.page.locator('main').getByRole('checkbox', { name: title, exact: true });
    }

    async goto() {
        await navigateTo(this.page, 'Tasks');
    }

    // The form requires an assignee and a due date
    async addTask(task: { title: string; assignee?: string; dueDate?: string; priority?: string }) {
        await this.addTaskButton.click();
        await this.taskTitleInput.fill(task.title);
        await this.taskAssigneeSelect.selectOption(task.assignee || DEFAULT_TEST_USER.name);
        await this.taskDueDateInput.fill(task.dueDate || daysFromNow(1));
        if (task.priority) await this.taskPrioritySelect.selectOption(task.priority);
        await submitDialog(this.page);
    }

    async editTask(oldTitle: string, newData: { title?: string; priority?: string }) {
        await getItemButton(this.page, oldTitle, 'Edit task').click();
        if (newData.title) await this.taskTitleInput.fill(newData.title);
        if (newData.priority) await this.taskPrioritySelect.selectOption(newData.priority);
        await submitDialog(this.page);
    }

    async completeTask(title: string) {
        await this.getTaskCheckbox(title).click();
        await this.expectTaskCompleted(title);
    }

    async deleteTask(title: string) {
        await getItemButton(this.page, title, 'Delete task').click();
        await confirmDelete(this.page);
    }

    async expectTaskVisible(title: string) {
        await expect(this.getTask(title)).toBeVisible();
    }

    async expectTaskNotVisible(title: string) {
        await expect(this.getTask(title)).toBeHidden();
    }

    async expectTaskCompleted(title: string) {
        await expect(this.getTaskCheckbox(title)).toBeChecked();
    }
}
