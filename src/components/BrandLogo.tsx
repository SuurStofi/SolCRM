import Image from "next/image";

/** Official third-party marks, served from public/brands. */
const LOGOS = {
  solana: "/brands/solana.svg",
  phantom: "/brands/phantom.svg",
  binance: "/brands/binance.svg",
  bestchange: "/brands/bestchange.png",
  paypal: "/brands/paypal.svg",
} as const;

export type Brand = keyof typeof LOGOS;

/** Decorative: the brand name always appears next to it as text. */
export function BrandLogo({
  brand,
  size = 16,
  className = "",
}: {
  brand: Brand;
  size?: number;
  className?: string;
}) {
  return (
    <Image
      src={LOGOS[brand]}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className={`brand-logo ${className}`}
    />
  );
}
