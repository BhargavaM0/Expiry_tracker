import React, { useState } from 'react';
import {
  Archive,
  Beef,
  Coffee,
  Croissant,
  Droplets,
  HeartPulse,
  Leaf,
  Milk,
  Package,
  Sparkles,
} from 'lucide-react';
import type { Product, ProductCategory } from '../types/expiryguard';
import { getCategoryStorageMeta } from '../utils/expiryLogic';

function CategoryFallbackIcon({ category }: { category: ProductCategory }) {
  const cls = 'w-6 h-6 opacity-80';
  switch (category) {
    case 'Dairy':
      return <Milk className={cls} aria-hidden="true" />;
    case 'Fruits and Vegetables':
      return <Leaf className={cls} aria-hidden="true" />;
    case 'Bakery':
      return <Croissant className={cls} aria-hidden="true" />;
    case 'Liquids and Beverages':
      return <Droplets className={cls} aria-hidden="true" />;
    case 'Meat and Seafood':
      return <Beef className={cls} aria-hidden="true" />;
    case 'Pantry / Dry Goods':
      return <Archive className={cls} aria-hidden="true" />;
    case 'Medicines':
      return <HeartPulse className={cls} aria-hidden="true" />;
    case 'Cosmetics':
      return <Sparkles className={cls} aria-hidden="true" />;
    case 'Household Products':
      return <Coffee className={cls} aria-hidden="true" />;
    default:
      return <Package className={cls} aria-hidden="true" />;
  }
}

export const ProductThumbnail: React.FC<{
  name: string;
  category: ProductCategory;
  storageType: Product['storageType'];
  imageUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ name, category, storageType, imageUrl, size = 'md' }) => {
  const [imgError, setImgError] = useState(false);
  const meta = getCategoryStorageMeta({ category, storageType });

  const sizeClass =
    size === 'sm'
      ? 'w-11 h-11 rounded-lg'
      : size === 'lg'
        ? 'w-full h-56 rounded-xl'
        : 'w-full h-36 rounded-xl';

  if (imageUrl && !imgError) {
    return (
      <div className={`${sizeClass} overflow-hidden bg-[#F1F4F1] border border-black/5 shrink-0`}>
        <img
          src={imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} ${meta.bgClass} ${meta.textClass} border ${meta.borderClass} flex flex-col items-center justify-center gap-1.5 shrink-0 select-none`}
      aria-label={`${name} (${category})`}
    >
      <CategoryFallbackIcon category={category} />
      {size !== 'sm' && (
        <span className="text-[11px] font-medium px-3 text-center line-clamp-1 opacity-80">
          {category}
        </span>
      )}
    </div>
  );
};
