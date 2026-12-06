import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEMO_UPLOADS_DIR = path.resolve(__dirname, '..', '..', 'backend', 'data', 'demo_uploads');

test.describe('Phase 14A: Financial Mutations, Uploads & Refresh Persistence', () => {
  test.setTimeout(90000);

  test('All core mutations, uploads, exports, mock AI, and refresh persistence work with zero uncaught errors', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const ts = Date.now();
    const user = {
      name: `QA Mutate ${ts}`,
      email: `qa_mutate_${ts}@example.com`,
      password: 'StrongPassword@2026!',
    };

    // 1. Landing Page Signup Modal redirects directly to empty /dashboard
    await page.goto('/');
    await expect(page.locator('header nav a:has-text("Pricing")')).toHaveCount(0);
    await page.click('header button:has-text("Sign Up")');
    await expect(page.locator('#signup-name')).toBeVisible({ timeout: 5000 });
    await page.fill('#signup-name', user.name);
    await page.fill('#signup-email', user.email);
    await page.fill('#signup-password', user.password);
    await page.click('button[type="submit"]:has-text("Create Account")');
    await page.waitForURL(/.*\/dashboard/, { timeout: 15000 });
    await expect(page.locator('text=0 transactions')).toBeVisible({ timeout: 10000 });

    // 2. Logout returns to public Landing (/), invalid password stays on modal, valid Login goes directly to /dashboard
    await page.click('button:has-text("Log out")');
    await page.waitForURL((url) => url.pathname === '/', { timeout: 10000 });
    await page.waitForSelector('header button:has-text("Log In")', { timeout: 10000 });

    await page.click('header button:has-text("Log In")');
    await page.fill('#login-email', user.email);
    await page.fill('#login-password', 'WrongPass!999');
    await page.click('button[aria-label="Show password"]');
    await expect(page.locator('#login-password')).toHaveAttribute('type', 'text');
    await page.click('button[type="submit"]:has-text("Sign In")');
    await expect(page.locator('text=Incorrect email or password')).toBeVisible({ timeout: 8000 });
    expect(new URL(page.url()).pathname).toBe('/');

    await page.fill('#login-password', user.password);
    await page.click('button[type="submit"]:has-text("Sign In")');
    await page.waitForURL(/.*\/dashboard/, { timeout: 10000 });
    await page.reload();
    await expect(page.locator('h1:has-text("Dashboard")')).toBeVisible({ timeout: 10000 });

    // Authenticated user can still manually visit public Landing without forced redirect
    await page.goto('/');
    await page.waitForSelector('header a:has-text("Open Dashboard")', { timeout: 10000 });
    expect(new URL(page.url()).pathname).toBe('/');

    // Protected route redirect + safe return flow (/budgets -> /login -> /budgets), then back to /dashboard
    await page.evaluate(() => localStorage.clear());
    await page.goto('/budgets');
    await page.waitForURL(/.*login/, { timeout: 10000 });
    await page.fill('#login-email', user.email);
    await page.fill('#login-password', user.password);
    await page.click('button[type="submit"]');
    await page.waitForURL(/.*\/budgets/, { timeout: 10000 });
    await expect(page.locator('h1:has-text("Monthly Budgets")')).toBeVisible({ timeout: 10000 });
    await page.goto('/dashboard');
    await expect(page.locator('h1:has-text("Dashboard")')).toBeVisible({ timeout: 10000 });

    // 3. Upload fresh CSV statement + overlap duplicate CSV + xlsx + custom-columns mapping CSV
    const fileInput = page.locator('input[type="file"]');
    const statusBox = page.locator('[role="status"]').filter({ hasText: 'Insights below are updated.' });

    await fileInput.setInputFiles(path.join(DEMO_UPLOADS_DIR, 'demo_december_hdfc_fresh.csv'));
    await page.click('button:has-text("Preview import")');
    await expect(page.locator('button:has-text("Confirm & analyze")')).toBeVisible({ timeout: 15000 });
    await page.click('button:has-text("Confirm & analyze")');
    await expect(statusBox).toContainText('demo_december_hdfc_fresh.csv', { timeout: 15000 });
    await expect(page.getByText('6 transactions', { exact: true })).toBeVisible({ timeout: 10000 });

    // Upload overlap/duplicate test CSV first time (triggers overlap warning against Dec 5-10)
    await fileInput.setInputFiles(path.join(DEMO_UPLOADS_DIR, 'demo_overlap_duplicate_test.csv'));
    await page.click('button:has-text("Preview import")');
    await expect(page.locator('button:has-text("Confirm & analyze")')).toBeVisible({ timeout: 15000 });
    await page.click('button:has-text("Confirm & analyze")');
    await expect(statusBox).toContainText('demo_overlap_duplicate_test.csv', { timeout: 15000 });
    await expect(page.getByText('10 transactions', { exact: true })).toBeVisible({ timeout: 10000 });

    // Second upload of same file triggers duplicate transaction(s) warning
    await fileInput.setInputFiles(path.join(DEMO_UPLOADS_DIR, 'demo_overlap_duplicate_test.csv'));
    await page.click('button:has-text("Preview import")');
    await expect(page.locator('button:has-text("Confirm & analyze")')).toBeVisible({ timeout: 15000 });
    await page.click('button:has-text("Confirm & analyze")');
    await expect(statusBox).toContainText('duplicate transaction(s)', { timeout: 15000 });

    // Upload Excel (.xlsx) statement
    await fileInput.setInputFiles(path.join(DEMO_UPLOADS_DIR, 'demo_icici_secondary.xlsx'));
    await page.click('button:has-text("Preview import")');
    await expect(page.locator('button:has-text("Confirm & analyze")')).toBeVisible({ timeout: 15000 });
    await page.click('button:has-text("Confirm & analyze")');
    await expect(statusBox).toContainText('demo_icici_secondary.xlsx', { timeout: 15000 });

    // Upload custom-columns CSV -> triggers Column Mapping Modal
    await fileInput.setInputFiles(path.join(DEMO_UPLOADS_DIR, 'demo_custom_columns_mapping.csv'));
    await page.click('button:has-text("Preview import")');
    const mappingDialog = page.getByRole('dialog', { name: 'Map statement columns' });
    await expect(mappingDialog).toBeVisible({ timeout: 15000 });
    const selects = mappingDialog.locator('select');
    await selects.nth(0).selectOption('Posted On');
    await selects.nth(1).selectOption('Memo');
    await selects.nth(2).selectOption('Debit INR');
    await selects.nth(3).selectOption('Credit INR');
    await selects.nth(6).selectOption('Closing Bal');
    await mappingDialog.locator('button:has-text("Use these columns")').click();
    await expect(page.locator('button:has-text("Confirm & analyze")')).toBeVisible({ timeout: 15000 });
    await page.click('button:has-text("Confirm & analyze")');
    await expect(statusBox).toContainText('demo_custom_columns_mapping.csv', { timeout: 15000 });

    // Reload dashboard and confirm insights + Import Statement drawer work cleanly
    await page.reload();
    await expect(page.locator('text=Spending by Category')).toBeVisible({ timeout: 15000 });
    await page.click('button:has-text("Latest only")');
    await expect(page.locator('button[aria-pressed="true"]:has-text("Latest only")')).toBeVisible({ timeout: 10000 });
    await page.click('button:has-text("All statements")');
    await expect(page.locator('button[aria-pressed="true"]:has-text("All statements")')).toBeVisible({ timeout: 10000 });
    await page.click('button:has-text("Import Statement")');
    await expect(page.locator('text=Drag & drop your bank statement here')).toBeVisible({ timeout: 5000 });
    await page.click('button[aria-label="Close drawer"]');

    // 4. Custom Categories & Auto-Rules (/categories)
    await page.goto('/categories');
    await expect(page.locator('h1:has-text("Categories")')).toBeVisible({ timeout: 10000 });
    await page.click('button:has-text("New Category")');
    await page.fill('#cat-name', 'QA Pet Care');
    await page.click('button:has-text("Save Category")');
    await expect(page.locator('text=QA Pet Care').first()).toBeVisible({ timeout: 10000 });

    await page.click('button:has-text("Add Auto-Rule")');
    await page.fill('#rule-pattern', 'PAWSOME');
    await page.selectOption('#rule-category', 'QA Pet Care');
    await page.click('button:has-text("Save Rule")');
    await expect(page.locator('text=PAWSOME').first()).toBeVisible({ timeout: 10000 });

    await page.reload();
    await expect(page.locator('text=QA Pet Care').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=PAWSOME').first()).toBeVisible({ timeout: 10000 });

    // 5. Accounts & Liability Handling (/accounts)
    await page.goto('/accounts');
    await page.click('button:has-text("Add Account")');
    await page.fill('input[placeholder*="HDFC Salary"]', 'Primary Savings QA');
    await page.fill('input[type="number"]', '50000');
    await page.click('button:has-text("Create Account")');
    await expect(page.locator('text=Primary Savings QA').first()).toBeVisible({ timeout: 10000 });
    await page.reload();
    await expect(page.locator('text=Primary Savings QA').first()).toBeVisible({ timeout: 10000 });

    // 5b. Transactions (/transactions) - Add manual tx, filter, transfer, reload persistence
    await page.goto('/transactions');
    await page.click('button:has-text("Add Transaction")');
    await page.fill('#add-tx-desc', 'QA Artisan Roast Coffee');
    await page.fill('#add-tx-amount', '420');
    await page.locator('form button[type="submit"]:has-text("Add Transaction")').click();
    await expect(page.locator('text=QA Artisan Roast Coffee').locator('visible=true').first()).toBeVisible({ timeout: 10000 });

    await page.fill('#tx-filter-search', 'Artisan Roast');
    await expect(page.locator('text=QA Artisan Roast Coffee').locator('visible=true').first()).toBeVisible({ timeout: 10000 });
    await page.click('button:has-text("Clear Filters")');

    await page.click('button:has-text("Account Transfer")');
    await page.fill('#tr-amount', '1500');
    await page.fill('#tr-desc', 'QA Internal Buffer Transfer');
    await page.click('button:has-text("Execute Transfer")');
    await expect(page.locator('text=QA Internal Buffer Transfer').locator('visible=true').first()).toBeVisible({ timeout: 10000 });
    await page.reload();
    await expect(page.locator('text=QA Artisan Roast Coffee').locator('visible=true').first()).toBeVisible({ timeout: 10000 });

    // 6. Budgets (/budgets) - Create & Edit + reload persistence
    await page.goto('/budgets');
    await page.click('button:has-text("Create Budget")');
    await page.fill('input[placeholder="Optional total limit"]', '45000');
    await page.click('button:has-text("Save Budget")');
    await expect(page.locator('text=Category Spending Allocations').first()).toBeVisible({ timeout: 10000 });
    await page.reload();
    await expect(page.locator('text=₹45,000').first()).toBeVisible({ timeout: 10000 });

    await page.click('button:has-text("Edit Budget")');
    await page.fill('input[placeholder="Optional total limit"]', '48000');
    await page.click('button:has-text("Save Budget")');
    await expect(page.locator('text=₹48,000').first()).toBeVisible({ timeout: 10000 });
    await page.reload();
    await expect(page.locator('text=₹48,000').first()).toBeVisible({ timeout: 10000 });

    // 7. Savings Goals & Contributions (/savings-goals) - Create + Deposit + reload persistence
    await page.goto('/savings-goals');
    await page.click('button:has-text("New Goal")');
    await page.fill('input[placeholder*="Emergency Fund"]', 'QA Backup Fund');
    await page.fill('input[placeholder="e.g. 100000"]', '100000');
    await page.click('button:has-text("Save Goal")');
    await expect(page.locator('text=QA Backup Fund').first()).toBeVisible({ timeout: 10000 });

    await page.click('button:has-text("+ Contribute")');
    await page.fill('input[placeholder="Amount in ₹"]', '25000');
    await page.click('button:has-text("Add Contribution")');
    await expect(page.locator('text=₹25,000').first()).toBeVisible({ timeout: 10000 });
    await page.reload();
    await expect(page.locator('text=QA Backup Fund').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=₹25,000').first()).toBeVisible({ timeout: 10000 });

    // 8. Recurring Payments (/recurring) - Create + Edit + reload persistence
    await page.goto('/recurring');
    await page.click('button:has-text("Add Recurring")');
    await page.fill('input[placeholder*="Netflix"]', 'QA Cloud Storage');
    await page.fill('input[placeholder="e.g. 649"]', '999');
    await page.click('button:has-text("Save Payment")');
    await expect(page.locator('text=QA Cloud Storage').first()).toBeVisible({ timeout: 10000 });
    await page.reload();
    await expect(page.locator('text=QA Cloud Storage').first()).toBeVisible({ timeout: 10000 });

    // 9. Financial Alerts Preferences (/alerts) - Save + reload persistence
    await page.goto('/alerts');
    await page.click('button:has-text("Preferences")');
    await page.fill('form input[type="number"]', '12500');
    await page.click('button:has-text("Save Preferences")');
    await expect(page.locator('form input[type="number"]')).not.toBeVisible({ timeout: 10000 });
    await page.reload();
    await page.click('button:has-text("Preferences")');
    await expect(page.locator('form input[type="number"]')).toHaveValue(/12500/);
    await page.click('button:has-text("Cancel")');

    // 10. AI Copilot (/copilot) - Mock AI badge, human-readable labels, structured tool card & expandable technical details
    await page.goto('/copilot');
    await page.fill('input[placeholder*="Ask about spending"]', 'How much did I spend and earn recently?');
    await page.click('button:has-text("Send")');
    await expect(page.locator('text=Mock AI (Offline Demo)').first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator('text=Analyzed Income & Spending Ledger').first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator('text=Verified Ledger Summary').first()).toBeVisible({ timeout: 15000 });
    await page.click('button:has-text("Technical details")');
    await expect(page.locator('text=get_spending_summary').first()).toBeVisible({ timeout: 10000 });
    await page.reload();
    await expect(page.locator('text=How much did I spend and earn recently?').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=Mock AI (Offline Demo)').first()).toBeVisible({ timeout: 10000 });

    // 11. Reports (/reports) - This Year date check, Budget/Goal fields, CSV & PDF exports without crash
    await page.goto('/reports');
    await page.click('button:has-text("This Year")');
    const currentYear = new Date().getFullYear();
    await expect(page.locator('#report-start')).toHaveValue(`${currentYear}-01-01`);
    await expect(page.locator('text=Spent: —')).toHaveCount(0);

    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.click('button:has-text("Export CSV")'),
    ]);
    expect(csvDownload.suggestedFilename()).toContain('.csv');

    const [pdfDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.click('button:has-text("Download PDF Report")'),
    ]);
    expect(pdfDownload.suggestedFilename()).toContain('.pdf');

    // 12. Mobile sidebar drawer check & 404 Fallback Route + Logout
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dashboard');
    await page.click('button[aria-label="Open menu"]');
    await expect(page.locator('nav[aria-label="Mobile navigation"]')).toBeVisible({ timeout: 5000 });
    await page.click('button[aria-label="Close menu"]');
    await page.setViewportSize({ width: 1280, height: 720 });

    await page.goto('/does-not-exist-404-check');
    await expect(page.locator('text=Page not found')).toBeVisible({ timeout: 10000 });

    await page.goto('/dashboard');
    await page.click('button:has-text("Log out")');
    await page.waitForURL((url) => url.pathname === '/', { timeout: 10000 });
    await expect(page.locator('header button:has-text("Log In")')).toBeVisible({ timeout: 5000 });

    expect(pageErrors).toEqual([]);
  });
});

