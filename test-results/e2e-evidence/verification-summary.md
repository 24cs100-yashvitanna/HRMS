# HRMS End-to-End Verification

Date: 2026-06-15

## Retained Test Accounts

- Fresh employee ID: 20
- Imported employee ID: 21
- Company employee count after cleanup: 6

Temporary passwords were reset after verification and are not stored in this evidence folder.

## Results

| Flow | Result |
| --- | --- |
| Add Employee through UI | PASS |
| Temporary password generated and shown once | PASS |
| Temporary password login | PASS |
| Password reset and subsequent login | PASS |
| Employee Import through UI | PASS |
| Imported employee login after password setup | PASS |
| Attendance check-in and checkout | PASS |
| Leave request and manager approval | PASS |
| Payroll generation for June 2026 | PASS |
| Employee payslip | PASS |
| CSV report export | PASS |
| Excel report export | PASS |
| PDF report export | PASS |
| Admin, HR, manager, and employee dashboards | PASS |
| Existing permission boundaries | PASS |

## Database Evidence

- Fresh employee annual compensation: INR 1,080,000
- Imported employee annual compensation: INR 900,000
- Fresh employee attendance records: 1, checked out
- Fresh employee leave requests: 1, approved
- June 2026 payroll employees: 6
- Fresh employee June 2026 net pay: INR 49,090.91

## Automated Verification

- Backend tests: 9/9 passed
- Frontend production build: passed
- Prisma migrations: 28 found, database schema up to date
- CSV export: 200
- Excel export: 200
- PDF export: 200
