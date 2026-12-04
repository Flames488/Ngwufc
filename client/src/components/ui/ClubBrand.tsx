import { ClubCrest } from "./ClubCrest";

export interface ClubBrandProps {
  onClick?: () => void;
}

export function ClubBrand({ onClick }: ClubBrandProps) {
  return (
    <button
      type="button"
      className="ngwu-brand-button"
      onClick={onClick}
      aria-label="NGWU FC Home"
    >
      <ClubCrest size="sm" decorative />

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
