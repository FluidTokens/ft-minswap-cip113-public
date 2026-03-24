interface TransactionStep {
  title: string;
  subtitle: string;
  icon: 'loading' | 'signature' | 'done' | 'declined' | 'error';
}

export const swapSteps: TransactionStep[] = [
  {
    title: "Creating Transaction",
    subtitle: "Building the swap transaction, fetching wallet UTXOs, calculating optimal swap rates.",
    icon: "loading",
  },
  {
    title: "Awaiting signature",
    subtitle: "Please sign the transaction in your wallet to proceed with the token swap.",
    icon: "signature",
  },
  {
    title: "Swap completed successfully",
    subtitle: "Your tokens have been swapped successfully. The new tokens will appear in your wallet shortly.",
    icon: "done",
  },
  {
    title: "Insufficient funds",
    subtitle: "This usually means that the wallet has insufficient funds to perform this transaction. Please check your balance and try again.",
    icon: "error",
  },
  {
    title: "User Declined Transaction",
    subtitle: "The wallet signature request was declined by the user, please try again.",
    icon: "declined",
  },
  {
    title: "Something Went Wrong",
    subtitle: "Something went wrong with creating the transaction, please try again or contact support for help.",
    icon: "error",
  },
];

export type { TransactionStep };