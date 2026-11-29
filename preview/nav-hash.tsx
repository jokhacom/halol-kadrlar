import { useEffect, useState, type AnchorHTMLAttributes, type ReactNode } from "react";

function current() {
  const h = window.location.hash.replace(/^#/, "") || "/";
  const [path, q = ""] = h.split("?");
  return { path: path.length > 1 ? path.replace(/\/$/, "") : path, q };
}
function useHash() {
  const [s, set] = useState(current());
  useEffect(() => {
    const f = () => set(current());
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  return s;
}
export function Link({ href, children, onClick, ...rest }: { href: string; children: ReactNode } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  return <a href={`#${href}`} onClick={(e) => { onClick?.(e); window.scrollTo(0, 0); }} {...rest}>{children}</a>;
}
export const usePathname = () => useHash().path;
export const useQuery = () => new URLSearchParams(useHash().q);
export function useNavigate() {
  return (href: string) => { window.location.hash = href; window.scrollTo(0, 0); };
}
