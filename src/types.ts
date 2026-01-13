export interface PayloadMedia {
  id: string;
  filename: string;
  mimeType: string;
  filesize: number;
  url: string;
  original_hash?: string;
  [key: string]: any;
}

export interface PayloadArticle {
  id: string;
  slug: string;
  title?: string;
  markdown_layout?: string;
  content?: any; // Lexical JSON
  updatedAt?: string;
  createdAt?: string;
  [key: string]: any;
}

export interface DocMapMedia {
  url: string;
  alt: string;
  filename: string;
  caption?: string;
  relationTo: string;
}

export interface DocMapArticle {
  id: number | string;
  relationTo: string;
}

export interface DocMaps {
  titleToDoc: Record<string, DocMapArticle>;
  idToMedia: Record<string, DocMapMedia>;
}

export interface MediaCacheItem {
  id: string;
  hash: string;
  filename: string;
}

export interface ArticleCacheItem {
  id: string;
  last_sync_time: number;
  slug: string;
}

export interface AppCache {
  media: Record<string, MediaCacheItem>; // Key: filename
  articles: Record<string, ArticleCacheItem>; // Key: slug
}

export interface SyncCache {
  [appName: string]: AppCache;
}
