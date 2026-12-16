import React from 'react';
import { useInventory } from '../context/InventoryContext';
import type { Product } from '../types/expiryguard';
import { getShelfLifeProgress } from '../utils/expiryLogic';

interface ShelfLifeBarProps {
  product: Pick<Product, 'name' | 'status' | 'expiryDate' | 'purchaseDate' | 'manufacturingDate' | 'consumedAt'>;
  showHeader?: boolean;
  compact?: boolean;
}

export const ShelfLifeBar: React.FC<ShelfLifeBarProps> = ({
  product,
  showHeader = true,
  compact = false,
}) => {
  const { state, now } = useInventory();
  const progress = getShelfLifeProgress(product, state.settings.thresholds, now);

  return (
    <div className="w-full space-y-1">
      {showHeader && (
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-medium text-[#5C6B62]">Shelf Life</span>
          <span className="font-mono font-semibold text-[#18221D] tabular-nums">
            {progress.isConsumed
              ? 'Consumed'
              : progress.isUnrecorded
                ? 'Not recorded'
                : progress.isExpired
                  ? '0% left'
                  : `${progress.percent}% · ${progress.label}`}
          </span>
        </div>
      )}
      <div
        role="progressbar"
        aria-label={`Remaining shelf life for ${product.name}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
        className={`w-full overflow-hidden rounded-full ${progress.trackClass} ${
          compact ? 'h-1.5' : 'h-2'
        }`}
      >
        <div
          className="h-full w-full rounded-full origin-left transition-transform duration-300 ease-out"
          style={{
            backgroundColor: progress.barHex,
            transform: `scaleX(${progress.percent / 100})`,
          }}
        />
      </div>
    </div>
  );
};
