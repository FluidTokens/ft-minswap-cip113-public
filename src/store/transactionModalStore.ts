import { create } from 'zustand';
import { TransactionStep } from '@/shared/transaction-steps';

interface TransactionModalState {
  isOpen: boolean;
  activeStep: number;
  steps: TransactionStep[];
  errorMessage?: string;

  // Actions
  openModal: (steps: TransactionStep[]) => void;
  closeModal: () => void;
  setActiveStep: (step: number) => void;
  setErrorMessage: (message?: string) => void;
  nextStep: () => void;
  setStep: (stepIndex: number, errorMessage?: string) => void;
}

export const useTransactionModal = create<TransactionModalState>((set, get) => ({
  isOpen: false,
  activeStep: 0,
  steps: [],
  errorMessage: undefined,

  openModal: (steps) => {
    set({
      isOpen: true,
      activeStep: 0,
      steps,
      errorMessage: undefined,
    });
  },

  closeModal: () => {
    set({
      isOpen: false,
      activeStep: 0,
      steps: [],
      errorMessage: undefined,
    });
  },

  setActiveStep: (step) => {
    set({ activeStep: step });
  },

  setErrorMessage: (message) => {
    set({ errorMessage: message });
  },

  nextStep: () => {
    const { activeStep, steps } = get();
    if (activeStep < steps.length - 1) {
      set({ activeStep: activeStep + 1 });
    }
  },

  setStep: (stepIndex, errorMessage) => {
    set({
      activeStep: stepIndex,
      errorMessage
    });
  },
}));