'use client';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { DotLottiePlayer } from '@dotlottie/react-player';
import '@dotlottie/react-player/dist/index.css';
import { Loader2 } from 'lucide-react';

interface TransactionStep {
  title: string;
  subtitle: string;
  icon: 'loading' | 'signature' | 'done' | 'declined' | 'error';
}

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  activeStep: number;
  steps: TransactionStep[];
  errorMessage?: string;
}

const TransactionModal = ({
  open,
  onClose,
  activeStep,
  steps,
  errorMessage,
}: TransactionModalProps) => {
  const currentStep = steps[activeStep];

  if (!currentStep) return null;

  const renderIcon = () => {
    const lottieUrl = `/lotties/${currentStep.icon}.lottie`;

    // Check if lottie file exists for this icon, otherwise fallback to SVG
    switch (currentStep.icon) {
      case 'loading':
        return (
          <div className='flex h-[250px] w-[250px] items-center justify-center'>
            <DotLottiePlayer
              src={lottieUrl}
              autoplay
              loop
              className='w-[250px]'
            />
          </div>
        );
      case 'signature':
        return (
          <div className='flex h-[250px] w-[250px] items-center justify-center'>
            <DotLottiePlayer
              src={lottieUrl}
              autoplay
              loop
              className='w-[250px]'
            />
          </div>
        );
      case 'done':
        return (
          <div className='flex h-[250px] w-[250px] items-center justify-center'>
            <DotLottiePlayer
              src={lottieUrl}
              autoplay
              loop
              className='w-[250px]'
            />
          </div>
        );
      case 'declined':
      case 'error':
        return (
          <div className='flex h-[250px] w-[250px] items-center justify-center'>
            <DotLottiePlayer
              src={lottieUrl}
              autoplay
              loop
              className='w-[250px]'
            />
          </div>
        );
      default:
        return <Loader2 className='text-primary h-16 w-16 animate-spin' />;
    }
  };

  const isLoading =
    currentStep.icon === 'loading' || currentStep.icon === 'signature';

  return (
    <Dialog open={open} onOpenChange={isLoading ? undefined : onClose}>
      <DialogContent className='sm:max-w-lg'>
        <div className='bg-background/95 text-foreground flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-[30px] p-5 xl:p-20'>
          {/* Icon */}
          <div className='flex items-center justify-center'>{renderIcon()}</div>

          <div className='mt-5 flex flex-col items-center justify-center gap-3 text-center text-xs tracking-wide'>
            {/* Title */}
            <div className='text-xs font-bold tracking-widest uppercase'>
              {currentStep.title}
            </div>

            {/* Subtitle */}
            <div className='text-muted-foreground text-sm'>
              {currentStep.subtitle}
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div className='max-w-sm rounded-lg bg-red-50 p-3 text-center text-sm text-red-500 dark:bg-red-900/20'>
                {errorMessage}
              </div>
            )}

            {/* Close Button */}
            <div className='flex flex-col items-center gap-3'>
              <div className='flex items-center gap-3'>
                <Button
                  onClick={onClose}
                  disabled={isLoading}
                  loading={isLoading}
                  className='mt-2 rounded-full px-10'
                >
                  {isLoading ? 'Processing...' : 'Close'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default TransactionModal;
