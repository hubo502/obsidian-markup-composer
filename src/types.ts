export interface PayloadMedia {
  id: string;
  filename: string;
  mimeType: string;
  filesize: number;
  url: string;
  original_hash?: string;
  [key: string]: any;
}

export interface PayloadDocument {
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

export interface DocMapDocument {
  id: number | string;
  relationTo: string;
}

export interface DocMaps {
  titleToDoc: Record<string, DocMapDocument>;
  idToMedia: Record<string, DocMapMedia>;
}

export interface MediaCacheItem {
  id: string;
  hash: string;
  filename: string;
}

export interface DocumentCacheItem {
  id: string;
  last_sync_time: number;
  slug: string;
  collection: string;
}

export interface AppCache {
  media: Record<string, MediaCacheItem>; // Key: filename
  documents: Record<string, Record<string, DocumentCacheItem>>; // Key: collection -> slug -> item
}

export interface SyncCache {
  [appName: string]: AppCache;
}
