import React from 'react';

/**
 * Placeholder displayed while the first page of events is loading.
 */
export default function EventCardSkeleton() {
  return (
    <div className="event-card-skeleton">
      <div className="skeleton-image"></div>
      <div className="skeleton-line"></div>
      <div className="skeleton-line short"></div>
    </div>
  );
}

export const CartaoEventoSkeleton = EventCardSkeleton;