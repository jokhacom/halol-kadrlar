"use client";
// Navigation abstraction: Next.js router in the app; swapped for a hash router in the single-file preview build.
import NextLink from "next/link";
import { usePathname as useNextPathname, useRouter as useNextRouter, useSearchParams as useNextSearchParams } from "next/navigation";
import type { AnchorHTMLAttributes, ReactNode } from "react";

export function Link({ href, children, ...rest }: { href: string; children: ReactNode } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  return <NextLink href={href} {...rest}>{children}</NextLink>;
}
export function usePathname(): string {
  const p = useNextPathname() || "/";
  return p.length > 1 ? p.replace(/\/$/, "") : p;
}
export function useNavigate() {
  const r = useNextRouter();
  return (href: string) => r.push(href);
}
export function useQuery(): URLSearchParams {
  const sp = useNextSearchParams();
  return new URLSearchParams(sp?.toString() ?? "");
}
