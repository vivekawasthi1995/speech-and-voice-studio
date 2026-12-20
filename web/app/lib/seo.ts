import { SITE, seo } from "./site";

export const buildMeta = seo;

export function canonical(path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${SITE.url.replace(/\/$/, "")}${clean}`;
}

export function jsonLd(data: unknown): string {
  return JSON.stringify(data);
}
