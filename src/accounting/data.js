'use strict';

const INITIAL_BALANCE_CENTS = 100_000;
const MAX_BALANCE_CENTS = 99_999_999;

class AccountData {
  constructor(initialBalanceCents = INITIAL_BALANCE_CENTS) {
    this.writeBalance(initialBalanceCents);
  }

  readBalance() {
    return this.balanceCents;
  }

  writeBalance(balanceCents) {
    if (
      !Number.isSafeInteger(balanceCents)
      || balanceCents < 0
      || balanceCents > MAX_BALANCE_CENTS
    ) {
      throw new RangeError('Balance must be between 0.00 and 999999.99.');
    }

    this.balanceCents = balanceCents;
  }
}

module.exports = {
  AccountData,
  INITIAL_BALANCE_CENTS,
  MAX_BALANCE_CENTS,
};
