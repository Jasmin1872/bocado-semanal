import { openDB } from "idb";
import { catalogImage } from "../vistas/data/catalog";
import type { CatalogProvider } from "../vistas/data/catalog";

type ImageKind = "providers" | "dishes";
type CachedImage = { key: string; version: string; blob: Blob };
let imageDb: ReturnType<typeof openDB> | undefined;
const loading = new Map<string, Promise<{ blob: Blob | null; current: boolean }>>();
const latest = new Map<string, string>();

function db() {
  if (!imageDb) imageDb = openDB("bocado-imagenes-publicas", 1, { upgrade(database) { database.createObjectStore("images", { keyPath: "key" }); } });
  return imageDb;
}

export async function getCatalogImage(kind: ImageKind, id: string, version?: string): Promise<{ blob: Blob | null; current: boolean }> {
  const key = `${kind}:${id}`;
  const currentVersion = version || "";
  if (currentVersion) latest.set(key, currentVersion);
  let cached: CachedImage | undefined;
  try { cached = await (await db()).get("images", key) as CachedImage | undefined; } catch { /* La foto podrá consultarse por red. */ }
  if (cached && (!navigator.onLine || (currentVersion && cached.version === currentVersion))) return { blob: cached.blob, current: !currentVersion || cached.version === currentVersion };
  if (!navigator.onLine) return { blob: cached?.blob || null, current: false };
  const loadingKey = `${key}:${currentVersion}`;
  const existing = loading.get(loadingKey);
  if (existing) return existing;
  const task = (async () => {
    try {
      const suffix = currentVersion ? `?v=${encodeURIComponent(currentVersion)}` : "";
      const response = await fetch(`${catalogImage(kind, id)}${suffix}`, { cache: "no-store", credentials: "omit" });
      if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) throw new Error("Imagen no disponible");
      const blob = await response.blob();
      let stored = false;
      if (!currentVersion || latest.get(key) === currentVersion) {
        try { await (await db()).put("images", { key, version: currentVersion, blob }); stored = true; } catch { /* Se muestra la foto aunque no se pueda guardar. */ }
      }
      return { blob, current: stored };
    } catch { return { blob: cached?.blob || null, current: false }; }
  })();
  loading.set(loadingKey, task);
  try { return await task; } finally { loading.delete(loadingKey); }
}

export async function prepareCatalogImages(providers: CatalogProvider[]) {
  const images = new Map<string, { kind: ImageKind; id: string; version?: string }>();
  for (const provider of providers) {
    if (provider.hasLogo) images.set(`providers:${provider.id}`, { kind: "providers", id: provider.id, version: provider.logoVersion });
    for (const menu of provider.menus) for (const dish of menu.dishes) {
      if (dish.hasPhoto) images.set(`dishes:${dish.id}`, { kind: "dishes", id: dish.id, version: dish.photoVersion });
    }
  }
  const list = [...images.values()];
  let next = 0, failed = 0;
  async function worker() {
    while (next < list.length) {
      const image = list[next++];
      const result = await getCatalogImage(image.kind, image.id, image.version);
      if (!result.current) failed += 1;
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, list.length) }, () => worker()));
  return { total: list.length, failed };
}