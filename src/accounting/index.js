'use strict';

const readline = require('node:readline');
const { AccountData, MAX_BALANCE_CENTS } = require('./data');
const { AccountingOperations } = require('./operations');

const AMOUNT_PROMPTS = {
  credit: 'Enter credit amount: ',
  debit: 'Enter debit amount: ',
};

function formatBalance(balanceCents) {
  const whole = Math.floor(balanceCents / 100);
  const fraction = balanceCents % 100;
  return `${String(whole).padStart(6, '0')}.${String(fraction).padStart(2, '0')}`;
}

function parseAmountCents(input) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(input.trim());
  if (!match) {
    return null;
  }

  const fraction = (match[2] || '').padEnd(2, '0');
  const amountCents = BigInt(match[1]) * 100n + BigInt(fraction || '0');
  if (amountCents > BigInt(MAX_BALANCE_CENTS)) {
    return null;
  }

  return Number(amountCents);
}

function displayMenu(output) {
  output.write('--------------------------------\n');
  output.write('Account Management System\n');
  output.write('1. View Balance\n');
  output.write('2. Credit Account\n');
  output.write('3. Debit Account\n');
  output.write('4. Exit\n');
  output.write('--------------------------------\n');
}

async function run(input = process.stdin, output = process.stdout) {
  const accountData = new AccountData();
  const operations = new AccountingOperations(accountData);
  const interfaceInstance = readline.createInterface({ input, output });
  const lines = interfaceInstance[Symbol.asyncIterator]();
  let shouldExit = false;
  let selectedExit = false;

  async function ask(prompt) {
    output.write(`${prompt}\n`);
    const next = await lines.next();
    return next.done ? null : next.value;
  }

  try {
    while (!shouldExit) {
      displayMenu(output);
      const choice = await ask('Enter your choice (1-4): ');
      if (choice === null) {
        break;
      }

      switch (choice.trim()) {
        case '1':
          output.write(`Current balance: ${formatBalance(operations.getBalance())}\n`);
          break;
        case '2':
        case '3': {
          const operation = choice.trim() === '2' ? 'credit' : 'debit';
          const rawAmount = await ask(AMOUNT_PROMPTS[operation]);
          if (rawAmount === null) {
            shouldExit = true;
            break;
          }

          const amountCents = parseAmountCents(rawAmount);
          if (amountCents === null) {
            output.write('Invalid amount. Enter a value from 0.00 to 999999.99.\n');
            break;
          }

          const result = operations[operation](amountCents);
          if (result.status === 'maximum-balance') {
            output.write('Credit would exceed the maximum balance of 999999.99.\n');
          } else if (result.status === 'insufficient-funds') {
            output.write('Insufficient funds for this debit.\n');
          } else {
            const message = operation === 'credit' ? 'Amount credited' : 'Amount debited';
            output.write(`${message}. New balance: ${formatBalance(result.balanceCents)}\n`);
          }
          break;
        }
        case '4':
          shouldExit = true;
          selectedExit = true;
          break;
        default:
          output.write('Invalid choice, please select 1-4.\n');
      }
    }

    if (selectedExit) {
      output.write('Exiting the program. Goodbye!\n');
    }
  } finally {
    interfaceInstance.close();
  }
}

if (require.main === module) {
  run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { formatBalance, parseAmountCents, run };
