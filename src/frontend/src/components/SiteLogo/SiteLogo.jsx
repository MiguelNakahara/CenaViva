import { useEffect, useState } from "react";
import { useSiteSettings } from "../../context/SiteSettingsContext";

export default function SiteLogo({
  imgClassName = "site-logo-img",
  imgStyle,
  fallbackClassName = "",
  fallbackTag = "span",
  fallbackText = "CenaViva",
  alt = "CenaViva",
}) {
  const { settings, resolveImage } = useSiteSettings();
  const logoUrl = resolveImage(settings?.site_logo);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [logoUrl]);

  if (logoUrl && !failed) {
    return (
      <img
        src={logoUrl}
        alt={alt}
        className={imgClassName}
        style={imgStyle}
        onError={() => setFailed(true)}
      />
    );
  }

  const Tag = fallbackTag;
  return (
    <Tag className={fallbackClassName || undefined} style={{ letterSpacing: "-0.02em", fontWeight: 800 }}>
      {fallbackText}
    </Tag>
  );
}
