'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');
const { AccountData, INITIAL_BALANCE_CENTS, MAX_BALANCE_CENTS } = require('../src/accounting/data');
const { AccountingOperations } = require('../src/accounting/operations');
const { formatBalance, parseAmountCents } = require('../src/accounting');

const APP_PATH = path.join(__dirname, '..', 'src', 'accounting', 'index.js');

function runApp(input) {
  const result = spawnSync(
    process.execPath,
    [APP_PATH],
    { input, encoding: 'utf8' },
  );

  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

function createOperations(initialBalanceCents = INITIAL_BALANCE_CENTS) {
  return new AccountingOperations(new AccountData(initialBalanceCents));
}

test('COBOL-001 displays the menu and initial balance', () => {
  const output = runApp('1\n4\n');

  assert.match(output, /Account Management System/);
  assert.match(output, /1\. View Balance/);
  assert.match(output, /2\. Credit Account/);
  assert.match(output, /3\. Debit Account/);
  assert.match(output, /4\. Exit/);
  assert.match(output, /Current balance: 001000\.00/);
});

test('COBOL-002 rejects an invalid numeric menu choice without changing the balance', () => {
  const output = runApp('5\n1\n4\n');

  assert.match(output, /Invalid choice, please select 1-4\./);
  assert.match(output, /Current balance: 001000\.00/);
});

test('COBOL-003 credits the account and exposes the new balance to a later read', () => {
  const output = runApp('2\n125.50\n1\n4\n');

  assert.match(output, /Amount credited\. New balance: 001125\.50/);
  assert.match(output, /Current balance: 001125\.50/);
});

test('COBOL-004 debits an amount below the balance', () => {
  const output = runApp('3\n100.00\n1\n4\n');

  assert.match(output, /Amount debited\. New balance: 000900\.00/);
  assert.match(output, /Current balance: 000900\.00/);
});

test('COBOL-005 permits a debit equal to the balance', () => {
  const output = runApp('3\n1000.00\n1\n4\n');

  assert.match(output, /Amount debited\. New balance: 000000\.00/);
  assert.match(output, /Current balance: 000000\.00/);
});

test('COBOL-006 rejects an overdraw and leaves the balance unchanged', () => {
  const output = runApp('3\n1000.01\n1\n4\n');

  assert.match(output, /Insufficient funds for this debit\./);
  assert.match(output, /Current balance: 001000\.00/);
});

test('COBOL-007 preserves cents through credit, debit, and balance reads', () => {
  const output = runApp('2\n0.01\n1\n3\n0.01\n1\n4\n');

  assert.match(output, /Amount credited\. New balance: 001000\.01/);
  assert.match(output, /Amount debited\. New balance: 001000\.00/);
  assert.match(output, /Current balance: 001000\.01[\s\S]*Current balance: 001000\.00/);
});

test('COBOL-008 accepts zero-value credit and debit without changing the balance', () => {
  const output = runApp('2\n0.00\n3\n0.00\n1\n4\n');

  assert.match(output, /Amount credited\. New balance: 001000\.00/);
  assert.match(output, /Amount debited\. New balance: 001000\.00/);
  assert.match(output, /Current balance: 001000\.00/);
});

test('COBOL-009 retains balance updates throughout one process', () => {
  const output = runApp('2\n25.00\n1\n4\n');

  assert.match(output, /Amount credited\. New balance: 001025\.00/);
  assert.match(output, /Current balance: 001025\.00/);
});

test('COBOL-010 resets the balance when a new process starts', () => {
  const firstProcess = runApp('2\n25.00\n4\n');
  const secondProcess = runApp('1\n4\n');

  assert.match(firstProcess, /Amount credited\. New balance: 001025\.00/);
  assert.match(secondProcess, /Current balance: 001000\.00/);
});

test('COBOL-011 exits when the user selects option 4', () => {
  const output = runApp('4\n');

  assert.match(output, /Exiting the program\. Goodbye!/);
  assert.equal((output.match(/Account Management System/g) || []).length, 1);
});

test('Node input policy rejects malformed menu choices and resumes the menu', () => {
  const output = runApp('abc\n1\n4\n');

  assert.match(output, /Invalid choice, please select 1-4\./);
  assert.match(output, /Current balance: 001000\.00/);
});

test('Node input policy rejects malformed, negative, over-precision, and out-of-range amounts', () => {
  const output = runApp('2\nabc\n3\n-1.00\n2\n1.001\n3\n1000000.00\n1\n4\n');

  assert.equal((output.match(/Invalid amount\./g) || []).length, 4);
  assert.match(output, /Current balance: 001000\.00/);
});

test('Node input policy rejects a blank amount and does not change the balance', () => {
  const output = runApp('2\n\n1\n4\n');

  assert.match(output, /Invalid amount\./);
  assert.match(output, /Current balance: 001000\.00/);
});

test('balance limit accepts the largest representable value and rejects an overflowing credit', () => {
  const output = runApp('2\n998999.99\n2\n0.01\n1\n3\n999999.99\n1\n4\n');

  assert.match(output, /Amount credited\. New balance: 999999\.99/);
  assert.match(output, /Credit would exceed the maximum balance of 999999\.99\./);
  assert.match(output, /Current balance: 999999\.99/);
  assert.match(output, /Amount debited\. New balance: 000000\.00/);
  assert.match(output, /Current balance: 000000\.00/);
});

test('amount parsing and balance formatting use exact integer cents', () => {
  assert.equal(parseAmountCents('125.5'), 12_550);
  assert.equal(parseAmountCents('0.01'), 1);
  assert.equal(parseAmountCents('999999.99'), MAX_BALANCE_CENTS);
  assert.equal(parseAmountCents('1.001'), null);
  assert.equal(formatBalance(1), '000000.01');
  assert.equal(formatBalance(0), '000000.00');
});

test('data storage rejects balances outside the COBOL numeric field range', () => {
  const accountData = new AccountData();

  assert.throws(() => accountData.writeBalance(-1), RangeError);
  assert.throws(() => accountData.writeBalance(MAX_BALANCE_CENTS + 1), RangeError);
  assert.equal(accountData.readBalance(), INITIAL_BALANCE_CENTS);
});

test('operations preserve a zero balance and reject credit beyond field capacity', () => {
  const operations = createOperations(MAX_BALANCE_CENTS);

  assert.deepEqual(operations.credit(0), {
    status: 'credited',
    balanceCents: MAX_BALANCE_CENTS,
  });
  assert.deepEqual(operations.credit(1), {
    status: 'maximum-balance',
    balanceCents: MAX_BALANCE_CENTS,
  });
  assert.equal(operations.getBalance(), MAX_BALANCE_CENTS);
});
