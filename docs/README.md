# COBOL Account Management System

This guide describes the COBOL programs under [`src/cobol/`](../src/cobol/) as they are implemented today. It is intended as a reference for engineers modernizing the system to Node.js.

## System overview

The application is a console-based account manager. `MainProgram` displays a menu and delegates balance operations to `Operations`. `Operations` obtains amounts from the console and calls `DataProgram` to read or update the balance.

The current implementation handles one generic balance. Although this repository describes a school accounting context, the COBOL programs do not implement student-specific accounts, fees, cafeteria balances, or school purchase workflows. Do not treat those capabilities or their business rules as existing COBOL behavior.

## Programs

| File | Program | Purpose and responsibilities |
| --- | --- | --- |
| [`main.cob`](../src/cobol/main.cob) | `MainProgram` | Provides the interactive menu, accepts the user's choice, dispatches view/credit/debit requests to `Operations`, rejects choices outside 1–4 with a message, and exits when the user selects 4. |
| [`operations.cob`](../src/cobol/operations.cob) | `Operations` | Implements the balance operations. It reads a balance before displaying or changing it, accepts the credit/debit amount, applies the change, requests a write after successful changes, and displays the result or an insufficient-funds message. |
| [`data.cob`](../src/cobol/data.cob) | `DataProgram` | Stores the balance in working storage and exposes `READ` and `WRITE` operations through its linkage parameters. It is the only program responsible for holding the balance value. |

### Call flow

1. `MainProgram` calls `Operations` with one six-character operation code: `TOTAL `, `CREDIT`, or `DEBIT `.
2. `Operations` calls `DataProgram` with an operation code and a balance parameter. It uses `READ` to retrieve the current value and `WRITE` to store a changed value.
3. `DataProgram` copies the value between its working-storage balance and the caller's balance parameter.

## Business functions and rules currently encoded

- The balance starts at **1,000.00** in `DataProgram`.
- **View balance:** Reads and displays the current balance; it does not change it.
- **Credit:** Adds the entered amount to the current balance and writes the result.
- **Debit:** Subtracts the entered amount and writes the result only when the current balance is at least the debit amount. Otherwise, it displays `Insufficient funds for this debit.` and leaves the stored balance unchanged.
- **Menu:** Choices 1, 2, and 3 request view, credit, and debit; choice 4 exits. Other choices produce an invalid-choice message.
- Amount and balance fields use `PIC 9(6)V99`, providing six integer digits and two decimal digits (up to 999,999.99). The code does not define explicit validation or error handling for malformed input, zero amounts, or values that exceed the field capacity.

### School-domain behavior not implemented

The source contains no student identifier or student account records. The balance is not labeled as tuition, fees, cafeteria funds, or purchase credit. In particular:

- **Student accounts:** There is only one generic balance; there are no per-student records or account lookup rules.
- **Fees:** No fee types, assessment schedules, due dates, waivers, or fee-specific payment rules are present.
- **Cafeteria balances:** No separate meal/cafeteria balance or food-purchase rules are present.
- **School purchases:** A debit is a generic amount subtraction. There is no product or supply catalog, purchase authorization, receipt, or transaction history.

These are gaps to resolve with stakeholders during modernization, not rules to infer from the generic credit/debit logic.

## Inputs, outputs, and storage dependencies

| Program | Inputs | Outputs | Dependencies |
| --- | --- | --- | --- |
| `MainProgram` | A console menu choice (`USER-CHOICE`, one digit). | Menu and validation/exit messages; calls `Operations`. | `Operations` program. No external data files. |
| `Operations` | Operation code from `MainProgram`; a console amount for credit/debit. | Balance/status messages; calls `DataProgram` to read/write the balance. | `DataProgram` program and console input/output. |
| `DataProgram` | `READ` or `WRITE` operation code and a balance parameter through the linkage section. | On `READ`, copies its stored balance to the caller; on `WRITE`, copies the caller's balance into storage. | In-memory working storage only; no external data files. |

There are no declared COBOL file dependencies (`SELECT`/`FD`) in these three files. The balance is held in memory and initialized when the program storage is initialized; it is not saved to disk or a database by this code. A restart therefore does not restore prior credits or debits.

## Node.js implementation

- [`src/accounting/index.js`](../src/accounting/index.js) provides the console menu and input/output flow. Run it with `npm start`; use the **Run Node.js Accounting App** configuration in [`.vscode/launch.json`](../.vscode/launch.json) to launch it in VS Code.
- [`src/accounting/operations.js`](../src/accounting/operations.js) implements view, credit, and debit operations. [`src/accounting/data.js`](../src/accounting/data.js) holds the single in-memory balance and enforces the COBOL numeric field's range.
- Money is represented as integer cents to avoid floating-point rounding. Valid zero-value operations remain allowed. Invalid amount input is reported explicitly, and a credit that would exceed 999999.99 is rejected to protect the fixed-width balance range.
- Balance storage remains in memory and resets when the process exits, matching the COBOL application's lifecycle. Student-specific accounts, fees, cafeteria accounts, and school purchases remain future requirements; they are not inferred from generic credit/debit operations.
- Run `npm test` for unit and console-flow tests. No external npm dependencies are required.

## Proposed school accounting data flow

The following is a conceptual target flow for the requested school-accounting capabilities, not a description of current COBOL behavior. Student records, persistent data files, fee processing, cafeteria accounts, and school-supplies purchases are not implemented in the COBOL programs.

```mermaid
sequenceDiagram
    actor Student
    participant Accounting as School Accounting Application
    participant Balance as Balance Calculation
    participant Fees as Fee Processing
    participant Cafeteria as Cafeteria Account Service
    participant Supplies as School Supplies Purchase Service
    database DataFiles as Student Account Data Files

    Student->>Accounting: Request account balance
    Accounting->>DataFiles: Read student account and balances
    DataFiles-->>Accounting: Account data
    Accounting->>Balance: Calculate current balances
    Balance-->>Accounting: Balance summary
    Accounting-->>Student: Display balance summary

    opt Fee transaction
        Student->>Accounting: Submit fee transaction
        Accounting->>Fees: Process fee transaction
        Fees->>Balance: Apply transaction to fee balance
        Balance->>DataFiles: Store updated fee balance and transaction
        DataFiles-->>Balance: Confirm stored update
        Balance-->>Fees: Updated fee balance
        Fees-->>Accounting: Transaction result
        Accounting-->>Student: Fee result and updated balance
    end

    opt Cafeteria purchase
        Student->>Accounting: Submit cafeteria purchase
        Accounting->>Cafeteria: Process purchase
        Cafeteria->>Balance: Apply purchase to cafeteria balance
        Balance->>DataFiles: Store updated cafeteria balance and transaction
        DataFiles-->>Balance: Confirm stored update
        Balance-->>Cafeteria: Updated cafeteria balance
        Cafeteria-->>Accounting: Purchase result
        Accounting-->>Student: Purchase result and updated balance
    end

    opt School supplies purchase
        Student->>Accounting: Submit school supplies purchase
        Accounting->>Supplies: Process purchase
        Supplies->>Balance: Apply purchase to supplies account
        Balance->>DataFiles: Store updated supplies balance and transaction
        DataFiles-->>Balance: Confirm stored update
        Balance-->>Supplies: Updated supplies balance
        Supplies-->>Accounting: Purchase result
        Accounting-->>Student: Purchase result and updated balance
    end
```
