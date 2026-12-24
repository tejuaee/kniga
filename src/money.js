/** 2400 → "$24.00" */
export const dollars = (cents) => `$${(cents / 100).toFixed(2)}`;
