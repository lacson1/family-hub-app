import { test, expect } from '@playwright/test';
import { DashboardPage } from './page-objects/DashboardPage';
import { TasksPage } from './page-objects/TasksPage';
import { login } from './utils/auth-helpers';
import { daysFromNow, unique } from './utils/ui-helpers';

test.describe('Tasks Management', () => {
    let tasksPage: TasksPage;
    let dashboardPage: DashboardPage;

    test.beforeEach(async ({ page }) => {
        await login(page);
        dashboardPage = new DashboardPage(page);
        tasksPage = new TasksPage(page);
        await dashboardPage.navigateToTasks();
    });

    test('should display tasks page', async () => {
        await dashboardPage.expectOnTasksView();
        await expect(tasksPage.addTaskButton).toBeVisible();
    });

    test('should create a new task', async () => {
        const taskTitle = unique('Task');
        const dueDate = daysFromNow(1);

        await tasksPage.addTask({
            title: taskTitle,
            dueDate: dueDate,
            priority: 'high',
        });

        await tasksPage.expectTaskVisible(taskTitle);
    });

    test('should edit an existing task', async () => {
        const originalTitle = unique('Task');
        const updatedTitle = unique('Task');
        const dueDate = daysFromNow(1);

        // Create a task first
        await tasksPage.addTask({
            title: originalTitle,
            dueDate: dueDate,
        });

        // Edit the task
        await tasksPage.editTask(originalTitle, {
            title: updatedTitle,
            priority: 'high',
        });

        await tasksPage.expectTaskVisible(updatedTitle);
        await tasksPage.expectTaskNotVisible(originalTitle);
    });

    test('should mark task as complete', async () => {
        const taskTitle = unique('Task');
        const dueDate = daysFromNow(1);

        // Create a task
        await tasksPage.addTask({
            title: taskTitle,
            dueDate: dueDate,
        });

        // Mark as complete
        await tasksPage.completeTask(taskTitle);

        await tasksPage.expectTaskCompleted(taskTitle);
    });

    test('should delete a task', async () => {
        const taskTitle = unique('Task');
        const dueDate = daysFromNow(1);

        // Create a task
        await tasksPage.addTask({
            title: taskTitle,
            dueDate: dueDate,
        });

        await tasksPage.expectTaskVisible(taskTitle);

        // Delete the task
        await tasksPage.deleteTask(taskTitle);

        await tasksPage.expectTaskNotVisible(taskTitle);
    });

    test('should create task with all fields', async () => {
        const taskTitle = unique('Task');
        const dueDate = daysFromNow(7);

        await tasksPage.addTask({
            title: taskTitle,
            assignee: 'John Doe',
            dueDate: dueDate,
            priority: 'medium',
        });

        await tasksPage.expectTaskVisible(taskTitle);
    });
});

