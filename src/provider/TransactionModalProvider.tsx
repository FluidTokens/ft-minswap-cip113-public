'use client';

import TransactionModal from '@/components/modal/TransactionModal';
import { useTransactionModal } from '@/store/transactionModalStore';

interface TransactionModalProviderProps {
  children: React.ReactNode;
}

function TransactionModalProvider({ children }: TransactionModalProviderProps) {
  const { isOpen, activeStep, steps, errorMessage, closeModal } = useTransactionModal();

  return (
    <>
      {children}
      <TransactionModal
        open={isOpen}
        onClose={closeModal}
        activeStep={activeStep}
        steps={steps}
        errorMessage={errorMessage}
      />
    </>
  );
}

export default TransactionModalProvider;