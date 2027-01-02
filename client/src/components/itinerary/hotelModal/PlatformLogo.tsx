type PlatformId = "booking" | "agoda" | "expedia" | "hotels" | "google" | "tripadvisor";

type PlatformLogoProps = {
  platform: PlatformId;
  size?: "sm" | "md";
  className?: string;
};

/**
 * Local inline SVG brand marks and wordmarks — crisp on all DPIs, zero external URLs,
 * zero broken images, and properly proportioned for mobile deal cards & review badges.
 */
export function PlatformLogo({ platform, size = "md", className = "" }: PlatformLogoProps) {
  const heightClass = size === "sm" ? "h-4" : "h-5";

  switch (platform) {
    case "booking":
      return (
        <span className={`inline-flex shrink-0 items-center ${className}`} aria-label="Booking.com">
          <svg
            viewBox="0 0 118 22"
            className={`${heightClass} w-auto`}
            role="img"
            aria-label="Booking.com"
          >
            <rect x="0" y="1" width="20" height="20" rx="4" fill="#003580" />
            <text
              x="10"
              y="15.5"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="Inter, Arial, sans-serif"
              fontWeight="800"
              fontSize="13"
            >
              B.
            </text>
            <text
              x="25"
              y="15.5"
              fill="#003580"
              fontFamily="Inter, Arial, sans-serif"
              fontWeight="800"
              fontSize="13.5"
              letterSpacing="-0.3"
            >
              Booking
            </text>
            <text
              x="81"
              y="15.5"
              fill="#006CE4"
              fontFamily="Inter, Arial, sans-serif"
              fontWeight="700"
              fontSize="13.5"
              letterSpacing="-0.3"
            >
              .com
            </text>
          </svg>
        </span>
      );

    case "agoda":
      return (
        <span className={`inline-flex shrink-0 items-center ${className}`} aria-label="Agoda">
          <svg viewBox="0 0 88 24" className={`${heightClass} w-auto`} role="img" aria-label="Agoda">
            <text
              x="0"
              y="16"
              fill="#202124"
              fontFamily="Inter, Arial, sans-serif"
              fontWeight="800"
              fontSize="16"
              letterSpacing="-0.5"
            >
              agoda
            </text>
            <circle cx="5" cy="21" r="2.2" fill="#E12D39" />
            <circle cx="15" cy="21" r="2.2" fill="#F59E0B" />
            <circle cx="25" cy="21" r="2.2" fill="#10B981" />
            <circle cx="35" cy="21" r="2.2" fill="#8B5CF6" />
            <circle cx="45" cy="21" r="2.2" fill="#2563EB" />
          </svg>
        </span>
      );

    case "expedia":
      return (
        <span className={`inline-flex shrink-0 items-center ${className}`} aria-label="Expedia">
          <svg viewBox="0 0 96 22" className={`${heightClass} w-auto`} role="img" aria-label="Expedia">
            <rect x="0" y="2" width="18" height="18" rx="4" fill="#FDCB00" />
            <path d="M4.5 14.5L13.5 7.5M10.2 7.5h3.3v3.3" stroke="#00253C" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <text
              x="23"
              y="15.8"
              fill="#00253C"
              fontFamily="Inter, Arial, sans-serif"
              fontWeight="800"
              fontSize="14.5"
              letterSpacing="-0.3"
            >
              Expedia
            </text>
          </svg>
        </span>
      );

    case "hotels":
      return (
        <span className={`inline-flex shrink-0 items-center ${className}`} aria-label="Hotels.com">
          <svg viewBox="0 0 106 22" className={`${heightClass} w-auto`} role="img" aria-label="Hotels.com">
            <rect x="0" y="2" width="18" height="18" rx="4" fill="#D32F2F" />
            <text
              x="9"
              y="15.5"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="Inter, Arial, sans-serif"
              fontWeight="800"
              fontSize="12"
            >
              H
            </text>
            <text
              x="23"
              y="15.5"
              fill="#171D1B"
              fontFamily="Inter, Arial, sans-serif"
              fontWeight="700"
              fontSize="13.5"
              letterSpacing="-0.3"
            >
              Hotels.com
            </text>
          </svg>
        </span>
      );

    case "google":
      return (
        <span className={`inline-flex shrink-0 items-center ${className}`} aria-label="Google">
          <svg viewBox="0 0 76 22" className={`${heightClass} w-auto`} role="img" aria-label="Google">
            <circle cx="9" cy="11" r="8" fill="#F6F5F0" stroke="#E4E2DA" strokeWidth="1" />
            <path d="M13.8 11.2c0-.4 0-.7-.1-1H9v2h2.7a2.3 2.3 0 0 1-1 1.5v1.3h1.6c1-.9 1.5-2.2 1.5-3.8z" fill="#4285F4" />
            <path d="M9 16c1.4 0 2.5-.5 3.3-1.2l-1.6-1.3c-.4.3-1 .5-1.7.5-1.3 0-2.4-.9-2.8-2.1H4.5v1.3A5 5 0 0 0 9 16z" fill="#34A853" />
            <path d="M6.2 11.9a3 3 0 0 1 0-1.8V8.8H4.5a5 5 0 0 0 0 4.4l1.7-1.3z" fill="#FBBC05" />
            <path d="M9 8c.7 0 1.4.2 1.9.7l1.4-1.4A5 5 0 0 0 4.5 8.8l1.7 1.3C6.6 8.9 7.7 8 9 8z" fill="#EA4335" />
            <text
              x="21"
              y="15.2"
              fill="#171D1B"
              fontFamily="Inter, Arial, sans-serif"
              fontWeight="600"
              fontSize="13.5"
              letterSpacing="-0.2"
            >
              Google
            </text>
          </svg>
        </span>
      );

    case "tripadvisor":
      return (
        <span className={`inline-flex shrink-0 items-center ${className}`} aria-label="TripAdvisor">
          <svg viewBox="0 0 108 22" className={`${heightClass} w-auto`} role="img" aria-label="TripAdvisor">
            <circle cx="10" cy="11" r="8.5" fill="#00AF87" />
            <circle cx="7" cy="11.2" r="2.6" fill="#FFFFFF" />
            <circle cx="13" cy="11.2" r="2.6" fill="#FFFFFF" />
            <circle cx="7" cy="11.2" r="1.2" fill="#171D1B" />
            <circle cx="13" cy="11.2" r="1.2" fill="#171D1B" />
            <text
              x="23"
              y="15.2"
              fill="#171D1B"
              fontFamily="Inter, Arial, sans-serif"
              fontWeight="700"
              fontSize="13"
              letterSpacing="-0.3"
            >
              TripAdvisor
            </text>
          </svg>
        </span>
      );
  }
}

export function mapSourceToLogoId(source: string | null): PlatformId | null {
  if (!source) return null;
  const s = source.trim().toLowerCase();
  if (!s) return null;

  // Normalize away any protocol/path if a provider ever sends a host or URL string
  let normalized = s;
  if (s.includes("://")) {
    try {
      normalized = new URL(s).hostname.toLowerCase();
    } catch {
      normalized = s;
    }
  }

  const parts = normalized.split(".").filter(Boolean);
  const label = parts[0] === "www" ? (parts[1] ?? "") : (parts[0] ?? normalized);

  if (label === "booking" || normalized === "booking.com" || normalized.endsWith(".booking.com")) {
    return "booking";
  }
  if (label === "agoda" || normalized === "agoda.com" || normalized.endsWith(".agoda.com")) {
    return "agoda";
  }
  if (label === "expedia" || normalized === "expedia.com" || normalized.endsWith(".expedia.com")) {
    return "expedia";
  }
  if (label === "hotels" || normalized === "hotels.com" || normalized.endsWith(".hotels.com")) {
    return "hotels";
  }
  if (label === "google" || label === "google reviews" || normalized.includes("google reviews")) {
    return "google";
  }
  if (label === "tripadvisor" || normalized === "tripadvisor.com" || normalized.endsWith(".tripadvisor.com")) {
    return "tripadvisor";
  }
  return null;
}
