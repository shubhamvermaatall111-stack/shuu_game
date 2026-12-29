import { Star } from 'lucide-react';

export function StarBadge({ stars, size = 18 }: { stars: number; size?: number }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
      {[1, 2, 3].map((i) => {
        const active = i <= stars;
        return (
          <Star
            key={i}
            size={size}
            fill={active ? '#facc15' : 'rgba(148,163,184,0.18)'}
            color={active ? '#fef08a' : 'rgba(148,163,184,0.38)'}
            style={{
              filter: active ? 'drop-shadow(0 0 6px rgba(250,204,21,0.75))' : 'none',
              transition: 'all 0.25s ease',
            }}
          />
        );
      })}
    </div>
  );
}
