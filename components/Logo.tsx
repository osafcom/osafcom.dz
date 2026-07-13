import Image from "next/image";

interface LogoProps {
  variant?: "full" | "icon";
  inverted?: boolean;
  className?: string;
}

export function Logo({ variant = "full", inverted = false, className = "" }: LogoProps) {
  if (variant === "icon") {
    return (
      <Image
        src="/logo/osafcom-mark.png"
        alt="OSAFCOM"
        width={32}
        height={32}
        className={className || "h-8 w-8"}
        priority
      />
    );
  }

  return (
    <Image
      src={inverted ? "/logo/osafcom-wordmark-dark.png" : "/logo/osafcom-wordmark.png"}
      alt="OSAFCOM"
      width={485}
      height={76}
      className={`h-7 w-auto ${className}`}
      priority
    />
  );
}
