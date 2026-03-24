'use client';

import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

import { Button, ButtonProps } from '@/components/ui/button'; // Import ButtonProps
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

import { cn } from '@/lib/utils';
import { toast } from 'sonner';

type CopyButtonProps = ButtonProps & {
  // Extend ButtonProps to pass all button props
  textToCopy: string;
  className?: string; // Accept className prop
};

const CopyButton: React.FC<CopyButtonProps> = ({
  textToCopy,
  className,
  ...props
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      toast('Copied');
      setTimeout(() => setCopied(false), 1500); // Reset after 1.5 seconds
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant='ghost'
            size='icon'
            className={cn('relative disabled:opacity-100', className)} // Apply passed className here
            onClick={handleCopy}
            aria-label={copied ? 'Copied' : 'Copy to clipboard'}
            disabled={copied}
            {...props} // Pass all remaining props to Button
          >
            {/* Check Icon for 'copied' state */}
            <div
              className={cn(
                'absolute transition-all duration-300',
                copied ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
              )}
            >
              <Check
                className='stroke-emerald-500'
                size={14}
                strokeWidth={2}
                aria-hidden='true'
              />
            </div>
            {/* Copy Icon for default state */}
            <div
              className={cn(
                'absolute transition-all duration-300',
                copied ? 'scale-0 opacity-0' : 'scale-100 opacity-100'
              )}
            >
              <Copy size={16} strokeWidth={2} aria-hidden='true' />
            </div>
          </Button>
        </TooltipTrigger>
        {/* Tooltip content */}
        <TooltipContent className='px-2 py-1 text-xs'>
          {copied ? 'Copied!' : 'Click to copy'}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

export default CopyButton;
