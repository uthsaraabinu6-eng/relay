import { useState } from 'react';
import { getInitials } from '../lib/format';

interface AvatarProps {
  name: string;
  color?: string;
  src?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'profile';
  online?: boolean;
  showPresence?: boolean;
  ring?: boolean;
}

const SIZE_MAP: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-7 w-7 text-[11px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-14 w-14 text-lg',
  profile: 'h-[132px] w-[132px] sm:h-[168px] sm:w-[168px] text-4xl sm:text-5xl',
};

const DOT_MAP: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-2 w-2',
  sm: 'h-2.5 w-2.5',
  md: 'h-3 w-3',
  lg: 'h-3 w-3',
  xl: 'h-3.5 w-3.5',
  profile: 'h-6 w-6',
};

export function Avatar({
  name,
  color = '#1877f2',
  src,
  size = 'md',
  online = false,
  showPresence = false,
  ring = false,
}: AvatarProps) {
  const [failed, setFailed] = useState(false);

  return (
    <span className="relative inline-flex shrink-0 select-none">
      {src && !failed ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`${SIZE_MAP[size]} rounded-full object-cover ${
            ring ? 'ring-4 ring-white' : ''
          }`}
        />
      ) : (
        <span
          style={{ backgroundColor: color }}
          className={`${SIZE_MAP[size]} inline-flex items-center justify-center rounded-full font-bold text-white ${
            ring ? 'ring-4 ring-white' : ''
          }`}
          aria-hidden="true"
        >
          {getInitials(name)}
        </span>
      )}
      {showPresence && (
        <span
          className={`${DOT_MAP[size]} absolute right-0 bottom-0 rounded-full ring-2 ring-white ${
            online ? 'bg-[#31a24c]' : 'bg-[#bcc0c4]'
          }`}
          aria-label={online ? 'Active now' : 'Offline'}
        />
      )}
    </span>
  );
}
