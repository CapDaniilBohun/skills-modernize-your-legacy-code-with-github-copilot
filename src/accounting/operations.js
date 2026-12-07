'use strict';

const { MAX_BALANCE_CENTS } = require('./data');

class AccountingOperations {
  constructor(accountData) {
    if (
      !accountData
      || typeof accountData.readBalance !== 'function'
      || typeof accountData.writeBalance !== 'function'
    ) {
      throw new TypeError('An account data store with read and write methods is required.');
    }

    this.accountData = accountData;
  }

  getBalance() {
    return this.accountData.readBalance();
  }

  credit(amountCents) {
    this.validateAmount(amountCents);

    const updatedBalanceCents = this.getBalance() + amountCents;
    if (updatedBalanceCents > MAX_BALANCE_CENTS) {
      return { status: 'maximum-balance', balanceCents: this.getBalance() };
    }

    this.accountData.writeBalance(updatedBalanceCents);
    return { status: 'credited', balanceCents: updatedBalanceCents };
  }

  debit(amountCents) {
    this.validateAmount(amountCents);

    const currentBalanceCents = this.getBalance();
    if (currentBalanceCents < amountCents) {
      return { status: 'insufficient-funds', balanceCents: currentBalanceCents };
    }

    const updatedBalanceCents = currentBalanceCents - amountCents;
    this.accountData.writeBalance(updatedBalanceCents);
    return { status: 'debited', balanceCents: updatedBalanceCents };
  }

  validateAmount(amountCents) {
    if (
      !Number.isSafeInteger(amountCents)
      || amountCents < 0
      || amountCents > MAX_BALANCE_CENTS
    ) {
      throw new RangeError('Amount must be between 0.00 and 999999.99.');
    }
  }
}

module.exports = { AccountingOperations };
