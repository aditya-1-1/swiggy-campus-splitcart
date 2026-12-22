import React, { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import type { DietaryType } from '../types/splitcart';

interface FoodImageProps {
  src: string;
  alt: string;
  className?: string;
  dietary?: DietaryType;
  showDietaryBadge?: boolean;
}

export const FoodImage: React.FC<FoodImageProps> = ({
  src,
  alt,
  className = 'w-full h-40 object-cover',
  dietary,
  showDietaryBadge = false,
}) => {
  const [failed, setFailed] = useState(false);

  return (
    <div className={`relative overflow-hidden bg-orange-50/70 ${className}`}>
      {!failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-orange-50 to-amber-100 text-[#FC8019] p-3 text-center">
          <UtensilsCrossed className="w-7 h-7 mb-1 opacity-80" />
          <span className="text-[11px] font-semibold text-[#3D4152] line-clamp-2">{alt}</span>
        </div>
      )}

      {showDietaryBadge && dietary && (
        <span
          title={dietary === 'veg' ? 'Pure Veg' : 'Non-Veg'}
          className="absolute top-2 left-2 w-5 h-5 rounded bg-white/95 shadow-sm flex items-center justify-center border border-gray-200"
        >
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              dietary === 'veg' ? 'bg-emerald-600' : 'bg-red-600'
            }`}
          />
        </span>
      )}
    </div>
  );
};
