
import { App } from "obsidian";
import { SyncCache, AppCache, MediaCacheItem, ArticleCacheItem } from "../types";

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
        this.cache = JSON.parse(content);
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
      this.cache[appName] = { media: {}, articles: {} };
    }
    return this.cache[appName];
  }

  async updateMediaCache(appName: string, filename: string, item: MediaCacheItem) {
    const appCache = this.getAppCache(appName);
    appCache.media[filename] = item;
    await this.save();
  }

  getMediaCache(appName: string, filename: string): MediaCacheItem | undefined {
    return this.getAppCache(appName).media[filename];
  }

  async updateArticleCache(appName: string, slug: string, item: ArticleCacheItem) {
    const appCache = this.getAppCache(appName);
    appCache.articles[slug] = item;
    await this.save();
  }
  
  getArticleCache(appName: string, slug: string): ArticleCacheItem | undefined {
    return this.getAppCache(appName).articles[slug];
  }
}
