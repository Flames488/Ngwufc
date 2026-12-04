import crestUrl from "../../assets/ngwu-fc-crest.jpg";

export interface ClubCrestProps {
  size?: "sm" | "md" | "lg";
  decorative?: boolean;
}

/**
 * Renders the official NGWU FC club crest artwork with preserved proportions.
 */
export function ClubCrest({ size = "sm", decorative = false }: ClubCrestProps) {
  const sizeClass =
    size === "lg"
      ? "ngwu-crest-frame ngwu-crest-frame--lg"
      : size === "md"
        ? "ngwu-crest-frame ngwu-crest-frame--md"
        : "ngwu-crest-frame";

  return (
    <span className={sizeClass} aria-hidden={decorative ? "true" : undefined}>
      <img
        src={crestUrl}
        alt={decorative ? "" : "NGWU FC official club crest"}
        className="ngwu-crest-img"
      />
    </span>
  );
}
