import { create } from "zustand";

interface TradingAccount {
  id: string;
  accountType: string;
  status: string;
  initialBalance: number;
  currentEquity: number;
  currentProfit: number;
  currentDailyDD: number;
  currentTotalDD: number;
  dailyDrawdownLimit: number;
  totalDrawdownLimit: number;
  profitTarget: number;
}

interface AccountsState {
  accounts: TradingAccount[];
  selectedAccountId: string | null;
  isLoading: boolean;
  setAccounts: (accounts: TradingAccount[]) => void;
  setSelectedAccount: (id: string | null) => void;
  updateAccount: (id: string, data: Partial<TradingAccount>) => void;
  setLoading: (loading: boolean) => void;
}

export const useAccountsStore = create<AccountsState>((set) => ({
  accounts: [],
  selectedAccountId: null,
  isLoading: false,
  setAccounts: (accounts) => set({ accounts }),
  setSelectedAccount: (id) => set({ selectedAccountId: id }),
  updateAccount: (id, data) =>
    set((state) => ({
      accounts: state.accounts.map((acc) =>
        acc.id === id ? { ...acc, ...data } : acc,
      ),
    })),
  setLoading: (isLoading) => set({ isLoading }),
}));
