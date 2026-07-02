import { AppData, Transaction } from '../types';

export interface FinanceSummary {
  assetValue: number;
  totalIncome: number;
  totalExpense: number;
  cashBalance: number;
  netWorth: number;
  expensePercentage: number;
  incomeRatio: number;
  expenseRatio: number;
}

export const getFinanceSummary = (
  data: AppData,
  monthlyBudget: number = 5000000
): FinanceSummary => {
  const assetValue = data.assets.reduce((acc, asset) => acc + asset.amount * asset.currentPrice, 0);

  const totalIncome = data.transactions
    .filter((transaction) => transaction.type === 'income')
    .reduce((acc, transaction) => acc + transaction.amount, 0);

  const totalExpense = data.transactions
    .filter((transaction) => transaction.type === 'expense')
    .reduce((acc, transaction) => acc + transaction.amount, 0);

  const cashBalance = totalIncome - totalExpense;
  const netWorth = assetValue + cashBalance;

  const totalFlow = totalIncome + totalExpense;
  const incomeRatio = totalFlow > 0 ? (totalIncome / totalFlow) * 100 : 0;
  const expenseRatio = totalFlow > 0 ? (totalExpense / totalFlow) * 100 : 0;

  const expensePercentage = monthlyBudget > 0
    ? Math.min(100, Math.round((totalExpense / monthlyBudget) * 100))
    : 0;

  return {
    assetValue,
    totalIncome,
    totalExpense,
    cashBalance,
    netWorth,
    expensePercentage,
    incomeRatio,
    expenseRatio,
  };
};

export const getRecentTransactions = (
  transactions: Transaction[],
  limit: number = 10
): Transaction[] => {
  return [...transactions]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, limit);
};
