import { App } from "obsidian";
import { SyncCache, AppCache, MediaCacheItem, DocumentCacheItem } from "../types";

export class CacheManager {
  private app: App;
  private cachePath: string;
  private cache: SyncCache = {};

  constructor(app: App, pluginDir: string) {
    this.app = app;
    this.cachePath = `${pluginDir}/sync-cache.json`;
  }

  async load(): Promise<void> {
    const adapter = this.app.vault.adapter;
    if (await adapter.exists(this.cachePath)) {
      const content = await adapter.read(this.cachePath);
      try {
        const loaded = JSON.parse(content);
        // Basic validation/migration
        for (const appName in loaded) {
          const appCache = loaded[appName];
          if (appCache.documents) {
            let isValid = true;
            // Iterate over potential collections
            for (const key in appCache.documents) {
              const val = appCache.documents[key];

              // Check 1: Is it the old flat structure? (val has 'id' and 'slug')
              if (val && typeof val === "object" && "id" in val && "slug" in val) {
                console.log("Old flat cache format detected. Clearing documents cache.");
                appCache.documents = {};
                isValid = false;
                break;
              }

              // Check 2: Is it the new nested structure but missing 'collection' field in items?
              // In new structure, val is a Record<slug, DocumentCacheItem>
              if (val && typeof val === "object") {
                for (const slug in val) {
                  const item = val[slug];
                  // If item is missing 'collection' field, it's invalid/outdated
                  if (item && typeof item === "object" && !("collection" in item)) {
                    console.log("Cache item missing 'collection' field. Clearing documents cache to force rebuild.");
                    appCache.documents = {};
                    isValid = false;
                    break;
                  }

                  // Check 3: Does the item's collection match the key?
                  // If key is "articles" but item.collection is "pages", it's the specific bug user reported.
                  if (item && typeof item === "object" && "collection" in item && item.collection !== key) {
                    console.log(`Cache mismatch detected: Item ${slug} claims collection '${item.collection}' but is under '${key}'. Clearing cache.`);
                    appCache.documents = {};
                    isValid = false;
                    break;
                  }
                }
              }
              if (!isValid) break;
            }
          }
        }
        this.cache = loaded;
      } catch (e) {
        console.error("Failed to parse sync cache", e);
        this.cache = {};
      }
    } else {
      this.cache = {};
    }
  }

  async save(): Promise<void> {
    const adapter = this.app.vault.adapter;
    await adapter.write(this.cachePath, JSON.stringify(this.cache, null, 2));
  }

  getAppCache(appName: string): AppCache {
    if (!this.cache[appName]) {
      this.cache[appName] = { media: {}, documents: {} };
    }
    return this.cache[appName];
  }

  async updateMediaCache(appName: string, filename: string, item: MediaCacheItem) {
    const appCache = this.getAppCache(appName);
    item.id = String(item.id);
    appCache.media[filename] = item;
    await this.save();
  }

  getMediaCache(appName: string, filename: string): MediaCacheItem | undefined {
    return this.getAppCache(appName).media[filename];
  }

  async updateDocumentCache(appName: string, collection: string, slug: string, item: DocumentCacheItem) {
    const appCache = this.getAppCache(appName);
    if (!appCache.documents[collection]) {
      appCache.documents[collection] = {};
    }
    item.id = String(item.id);
    item.collection = collection;
    appCache.documents[collection][slug] = item;
    await this.save();
  }

  getDocumentCache(appName: string, collection: string, slug: string): DocumentCacheItem | undefined {
    const appCache = this.getAppCache(appName);
    return appCache.documents[collection]?.[slug];
  }

  findDocumentCacheBySlug(appName: string, slug: string): DocumentCacheItem | undefined {
    const appCache = this.getAppCache(appName);
    for (const collection in appCache.documents) {
      if (appCache.documents[collection]?.[slug]) {
        return appCache.documents[collection][slug];
      }
    }
    return undefined;
  }
}
