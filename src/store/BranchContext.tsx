import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import type { BranchResponse } from '../api/types';
import { branchApi } from '../api/client';
import { useAuth } from './AuthContext';

interface BranchState {
  branches: BranchResponse[];
  currentBranch: BranchResponse | null;
  setCurrentBranch: (branch: BranchResponse | null) => void;
  reload: () => void;
}

const BranchContext = createContext<BranchState | null>(null);

const STORAGE_KEY = 'currentBranchId';

export function BranchProvider({ children }: { children: ReactNode }) {
  const { user, isAdmin } = useAuth();
  const [branches, setBranches] = useState<BranchResponse[]>([]);
  const [currentBranch, setCurrentBranchState] = useState<BranchResponse | null>(null);

  const reload = useCallback(() => {
    if (!user || !isAdmin) return;
    branchApi.getAll()
      .then(data => {
        setBranches(data);
        // Restaurar sucursal guardada
        const savedId = localStorage.getItem(STORAGE_KEY);
        if (savedId) {
          const found = data.find(b => b.id === Number(savedId));
          if (found) {
            setCurrentBranchState(found);
            return;
          }
        }
        // Por defecto null (todas las sucursales)
        setCurrentBranchState(null);
      })
      .catch(() => {});
  }, [user, isAdmin]);

  useEffect(() => {
    reload();
  }, [reload]);

  const setCurrentBranch = (branch: BranchResponse | null) => {
    setCurrentBranchState(branch);
    if (branch) {
      localStorage.setItem(STORAGE_KEY, String(branch.id));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  return (
    <BranchContext.Provider value={{ branches, currentBranch, setCurrentBranch, reload }}>
      {children}
    </BranchContext.Provider>
  );
}

export function useBranch() {
  const ctx = useContext(BranchContext);
  if (!ctx) throw new Error('useBranch debe usarse dentro de BranchProvider');
  return ctx;
}
