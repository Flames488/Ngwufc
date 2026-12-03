export interface ClubBrandProps {
  onClick?: () => void;
}

/**
 * Header club brand lockup.
 * Uses a minimal typographic placeholder slot rather than inventing an
 * unofficial NGWU FC crest graphic until official crest artwork is supplied.
 */
export function ClubBrand({ onClick }: ClubBrandProps) {
  return (
    <button
      type="button"
      className="ngwu-brand-button"
      onClick={onClick}
      aria-label="NGWU FC Home"
    >
      <span
        className="ngwu-crest-slot"
        title="Official NGWU FC crest slot — official artwork pending"
        aria-hidden="true"
      >
        <span className="ngwu-crest-slot-text">NGWU</span>
      </span>

      <span className="ngwu-wordmark-group">
        <span className="ngwu-wordmark">
          NGWU <span className="ngwu-wordmark-gold">FC</span>
        </span>
        <span className="ngwu-brand-divider" aria-hidden="true" />
        <span className="ngwu-brand-tagline">Play &bull; Compete &bull; Win</span>
      </span>
    </button>
  );
}
