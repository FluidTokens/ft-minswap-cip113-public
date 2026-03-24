import React from 'react';
import { InfoIcon } from 'lucide-react';

import CopyButton from '@/components/ui/copy-button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

type Props = {
  label: string;
  value: string | number | React.ReactNode;
  copyable?: boolean;
  copyValue?: string;
  infoTooltip?: string;
  orientation?: 'vertical' | 'horizontal'; // Add orientation prop
  alertText?: string;
};

function KeyValueText({
  label,
  value,
  copyable = false,
  copyValue,
  infoTooltip,
  orientation = 'vertical', // Default to vertical
  alertText,
}: Props) {
  const isHorizontal = orientation === 'horizontal';

  return (
    <div
      className={cn(
        'relative w-full',
        isHorizontal && 'flex items-center justify-between'
      )}
    >
      {/* Label + Tooltip Section */}
      <div
        className={cn(
          'flex items-center space-x-1', // Always keep tooltip near the label
          !isHorizontal && 'mb-1'
        )}
      >
        <p className={cn('text-muted-foreground', !isHorizontal && 'text-sm')}>
          {label}
        </p>
        {infoTooltip && (
          <Tooltip>
            <TooltipTrigger>
              <InfoIcon className='text-muted-foreground h-4 w-4' />
            </TooltipTrigger>
            <TooltipContent className='z-[999999999]'>
              <p className='text-xs'>{infoTooltip}</p>
            </TooltipContent>
          </Tooltip>
        )}
      </div>
      {/* Value + Copy Button Section */}
      <div
        className={cn(
          'flex',
          isHorizontal ? 'items-center space-x-2' : 'relative items-center'
        )}
      >
        <p className={cn(isHorizontal && 'text-right')}>{value}</p>
        {copyable && (
          <CopyButton
            className={cn(
              isHorizontal ? 'shrink-0' : 'm-0 ml-2 p-0',
              'h-6 w-6'
            )}
            textToCopy={(copyValue && copyValue.toString()) || ''}
          />
        )}
      </div>
      {alertText && (
        <span className='rounded bg-yellow-300 px-2 py-0.5 text-[10px] text-yellow-600'>
          {alertText}
        </span>
      )}
    </div>
  );
}

export default KeyValueText;
