# UPDATED PROJECT REQUIREMENTS: PRIVATE, LOCAL-FIRST PERSONAL FINANCE TRACKER

Modify the Personal Finance Tracker project to operate as a single-user, private, offline-first application.

## 1. Remove All User Authentication

This application is exclusively for personal use.

Completely remove:
- User registration.
- Login and logout.
- Password recovery.
- User management.
- Multi-user functionality.
- Subscription and payment systems.
- Cloud-based user accounts.

The application should open directly to the financial dashboard.

Do not create unnecessary authentication screens.

## 2. Local Database Architecture

Use IndexedDB with Dexie.js as the primary database.

All financial information must be stored locally on the user's device.

Store:
- Income records.
- Expense records.
- Account balances.
- Transaction history.
- Budgets.
- Savings goals.
- Financial obligations.
- Recurring transactions.
- AI recommendations.
- Monthly reports.
- User preferences.
- Application settings.

Requirements:
- The application must work without internet access for all core financial operations.
- Adding, editing and deleting transactions must work offline.
- Analytics must calculate from locally stored records.
- Dashboard figures must update immediately after transactions change.
- No financial records should automatically be uploaded to an external database.
- Use IndexedDB transactions to maintain data consistency.
- Include database versioning and migration support.

## 3. Local Data Backup and Restoration

This is a critical feature.

Create a dedicated Backup and Restore section.

Features:
- Export the entire financial database as a JSON backup.
- Import a previously exported backup.
- Export income records as CSV.
- Export expense records as CSV.
- Export all transactions as CSV.
- Create downloadable backups.
- Display the date of the last backup.
- Remind the user periodically to back up their records.

Before restoring a backup, show a confirmation screen explaining whether existing records will be replaced or merged.

Never silently overwrite existing financial records.

Provide a way to verify imported data before committing it.

## 4. AI Assistant Integration

AI functionality should be optional and must not prevent the application from working offline.

Use OpenAI API integration for:
- Spending pattern analysis.
- Monthly financial assessments.
- Expense reduction recommendations.
- Budget suggestions.
- Purchase affordability assessments.
- Financial accountability conversations.
- Next-month financial planning.

Important implementation requirements:

1. The AI API key must never be hardcoded into frontend source code.
2. Allow the user to configure an AI provider and API key through application settings.
3. Do not transmit financial records automatically.
4. Only send the minimum financial information required when the user requests AI analysis.
5. Prefer aggregated financial summaries over complete transaction histories.
6. Clearly indicate when AI analysis requires an internet connection.
7. Store generated recommendations locally.
8. Provide useful offline financial analytics when AI is unavailable.

For a fully local AI option, consider optional integration with a locally running model through Ollama.

The application must not require an AI subscription to perform basic financial tracking.

## 5. PDF Financial Reporting

Implement a complete PDF reporting system using jsPDF and jsPDF-AutoTable.

The user must be able to download financial reports directly from the application.

Provide the following PDF reports:

### Monthly Financial Report

Include:
- Report month and year.
- Opening balance.
- Total income.
- Total expenses.
- Net cash flow.
- Closing balance.
- Savings contributions.
- Income breakdown.
- Expense breakdown by category.
- Essential versus non-essential spending.
- Budget performance.
- Monthly spending charts.
- Comparison with the previous month.
- AI financial assessment.
- AI recommendations for the next month.

### Other Downloadable Reports

- Daily financial report.
- Weekly financial report.
- Custom date-range report.
- Income statement.
- Expense statement.
- Transaction history.
- Budget performance report.
- Savings progress report.

PDF requirements:
- Professional document layout.
- Clear typography.
- Consistent financial branding.
- Nigerian Naira formatting where applicable.
- Properly formatted tables.
- Charts and visual summaries.
- Page numbers.
- Report generation date.
- Clear section headings.

Allow the user to preview a report before downloading it.

Use descriptive filenames, for example:

Personal_Financial_Report_November_2026.pdf

All PDF generation should happen locally without requiring an external reporting service.

## 6. Application Settings

Create a settings page containing:

- Preferred currency, default ₦.
- Date format.
- Financial month settings.
- AI provider configuration.
- AI API key configuration.
- AI analysis preferences.
- Data backup and restoration.
- Export options.
- Application data management.
- PWA installation instructions.

Provide an option to clear all financial records, protected by a strong confirmation process.

## 7. PWA and Offline Functionality

Make the application installable as a Progressive Web App.

Requirements:
- Installable on Android, Windows and supported desktop browsers.
- Offline application shell.
- Service worker caching.
- Local database persistence.
- Responsive interface.
- Fast application loading.
- Automatic local data synchronization between application views.
- No dependency on a remote server for basic financial operations.

The application must clearly communicate that its financial records belong to the current browser/device and are not automatically synchronized across devices.

## 8. Final Acceptance Criteria

Before considering the project complete, verify:

1. The application opens without registration or login.
2. Income can be recorded offline.
3. Expenses can be recorded offline.
4. Account balances update correctly.
5. Transfers between accounts are not counted as income or expenses.
6. Budgets and analytics work using local data.
7. AI analysis works when configured and connected.
8. Core financial tracking continues working without internet.
9. Monthly PDF reports can be generated and downloaded.
10. Backup files can be exported and restored.
11. Refreshing or reopening the application does not erase financial records.
12. No financial information is transmitted to an external database.

The final product should be a private personal financial management tool, not a commercial multi-user SaaS application.

**Core principle: My financial records belong to me, remain on my device, and must be accessible even without an internet connection.**