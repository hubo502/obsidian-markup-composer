import { App, TFile, Notice, normalizePath, moment } from "obsidian";
import { PayloadApp, PayloadHelperSettings } from "../settings";
import { CacheManager } from "./cache";
import { PayloadClient } from "./payload-client";
import { computeFileHash } from "./hash";
import { PayloadMedia, DocMaps } from "src/types";

const FRONTMATTER_RESERVED_KEYS = new Set(["slug", "title", "collection", "payload_id", "last_synced", "created_at", "updated_at"]);

function getNestedValue(obj: any, path: string): any {
  return path.split(".").reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

function setNestedValue(obj: any, path: string, value: any) {
  const parts = path.split(".");
  let current = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (!current[part] || typeof current[part] !== "object") {
      current[part] = {};
    }
    current = current[part];
  }
  current[parts[parts.length - 1]] = value;
}

export class SyncEngine {
  constructor(private app: App, private settings: PayloadHelperSettings, private cacheManager: CacheManager, private clientFactory?: (app: PayloadApp) => any) {}

  private docMapsCache: Map<string, DocMaps> = new Map();

  public findAppForFile(file: TFile): PayloadApp | null {
    for (const app of this.settings.apps) {
      if (app.localPath) {
        // Normalize paths to ensure cross-platform compatibility
        // App localPath: e.g. "40_Output/MyBlog"
        // File path: e.g. "40_Output/MyBlog/Post.md"

        // Ensure localPath doesn't end with slash unless it's root (empty)
        const appPath = normalizePath(app.localPath);
        const filePath = normalizePath(file.parent?.path || "");

        // Check if file is inside appPath
        // We check if filePath starts with appPath
        if (filePath === appPath || filePath.startsWith(appPath + "/")) {
          return app;
        }
      }
    }
    return null;
  }

  private formatDate(dateStr?: string): string {
    if (!dateStr) return "";
    // Default format YYYY-MM-DD HH:mm
    // Check if moment supports timezone (it should if Obsidian includes moment-timezone, but often only base moment)
    // If no timezone support in moment, we might need to rely on toLocaleString or just UTC.
    // Obsidian's global moment usually has some plugins.
    // But let's check settings.timezone.

    // Try to use moment(dateStr).tz(settings.timezone) if available?
    // Typescript might complain if we don't have types for moment-timezone.
    // We can cast to any.

    const m = (moment as any)(dateStr);
    if (!m.isValid()) return "";

    // Check if .tz exists
    if (this.settings.timezone && typeof (m as any).tz === "function") {
      return (m as any).tz(this.settings.timezone).format("YYYY-MM-DD HH:mm");
    }

    // Fallback: Just format in local time or keep as is?
    // If user specified timezone but moment-timezone not available, warn?
    // For now, return formatted local time or UTC if we can't do timezone.
    return m.format("YYYY-MM-DD HH:mm");
  }

  async pushDocument(file: TFile) {
    const payloadApp = this.findAppForFile(file);

    if (!payloadApp) {
      new Notice(`Sync failed: File is not in any configured app folder.`);
      return;
    }

    const client = this.clientFactory ? this.clientFactory(payloadApp) : new PayloadClient(payloadApp);
    const content = await this.app.vault.read(file);
    const metadata = this.app.metadataCache.getFileCache(file);
    const frontmatter = metadata?.frontmatter;

    if (!frontmatter || !frontmatter.slug) {
      new Notice("Skipping: No slug in frontmatter");
      return;
    }

    const slug = frontmatter.slug;
    const collection = frontmatter.collection;

    if (!collection) {
      new Notice("Sync failed: 'collection' is missing in frontmatter.");
      return;
    }

    new Notice(`Syncing ${file.basename} to ${payloadApp.name} (${collection})...`);

    // Remove frontmatter from content before processing
    const fmRegex = /^---\r?\n[\s\S]*?\r?\n---\r?\n/;
    const contentWithoutFm = content.replace(fmRegex, "");

    // 1. Process Images
    // We handle both ![[filename|caption]] (WikiLink) and ![caption](filename) (Markdown)
    const wikiImgRegex = /!\[\[(.*?)\]\]/g;
    const mdImgRegex = /!\[(.*?)\]\((.*?)\)/g;

    let processedContent = contentWithoutFm;

    const replacements: { original: string; new: string }[] = [];

    // Helper to process image link
    const processImageLink = async (originalLink: string, linkpath: string, caption: string) => {
      const imageFile = this.app.metadataCache.getFirstLinkpathDest(linkpath, file.path);

      if (imageFile instanceof TFile) {
        // Calculate Hash
        const arrayBuffer = await this.app.vault.readBinary(imageFile);
        const hash = await computeFileHash(arrayBuffer);

        let mediaId: string | undefined;

        // Check Cache
        const cachedMedia = this.cacheManager.getMediaCache(payloadApp.name, imageFile.name);

        if (cachedMedia && cachedMedia.hash === hash) {
          mediaId = cachedMedia.id;
        } else {
          // Check Remote by Filename
          let remoteMedia = await client.findMedia(imageFile.name);

          if (!remoteMedia) {
            // Upload
            new Notice(`Uploading image: ${imageFile.name}`);
            try {
              const mimeType = this.getMimeType(imageFile.extension);
              remoteMedia = await client.uploadMedia(arrayBuffer, imageFile.name, mimeType);
            } catch (e) {
              console.error(`Failed to upload ${imageFile.name}`, e);
              new Notice(`Failed to upload ${imageFile.name}`);
              return;
            }
          }

          if (remoteMedia) {
            mediaId = remoteMedia.id;
            // Update Cache
            await this.cacheManager.updateMediaCache(payloadApp.name, imageFile.name, {
              id: remoteMedia.id,
              hash: hash,
              filename: imageFile.name,
            });
          }
        }

        if (mediaId) {
          replacements.push({
            original: originalLink,
            // Use standard markdown format with caption if available, or just filename as alt
            new: `![${caption || imageFile.name}](/media/${mediaId})`,
          });
        }
      }
    };

    // Process WikiLinks ![[...]]
    const wikiMatches = Array.from(contentWithoutFm.matchAll(wikiImgRegex));
    for (const match of wikiMatches) {
      const originalLink = match[0];
      const inner = match[1];
      const parts = inner.split("|");
      const linkpath = parts[0];
      const caption = parts.length > 1 ? parts.slice(1).join("|") : "";
      await processImageLink(originalLink, linkpath, caption);
    }

    // Process Markdown Links ![...](...)
    const mdMatches = Array.from(contentWithoutFm.matchAll(mdImgRegex));
    for (const match of mdMatches) {
      const originalLink = match[0];
      const caption = match[1];
      const linkpath = match[2];
      // Ignore remote links (http/https)
      if (!linkpath.startsWith("http")) {
        await processImageLink(originalLink, linkpath, caption);
      }
    }

    // Apply image replacements
    for (const r of replacements) {
      // Use split/join to replace all occurrences globally
      processedContent = processedContent.split(r.original).join(r.new);
    }

    // 2. Process Internal Links [[slug]] -> [Title](/document/id)
    const linkRegex = /\[\[(.*?)\]\]/g;
    const linkMatches = Array.from(processedContent.matchAll(linkRegex));
    const linkReplacements: { original: string; new: string }[] = [];

    for (const match of linkMatches) {
      const originalLink = match[0];
      const inner = match[1];
      const parts = inner.split("|");
      const linkText = parts[0];
      const alias = parts[1] || linkText;

      const targetFile = this.app.metadataCache.getFirstLinkpathDest(linkText, file.path);

      if (targetFile instanceof TFile) {
        const targetMeta = this.app.metadataCache.getFileCache(targetFile);
        const targetSlug = targetMeta?.frontmatter?.slug;
        const targetCollection = targetMeta?.frontmatter?.collection;

        if (targetSlug) {
          let cachedDocument;
          if (targetCollection) {
            cachedDocument = this.cacheManager.getDocumentCache(payloadApp.name, targetCollection, targetSlug);
          } else {
            cachedDocument = this.cacheManager.findDocumentCacheBySlug(payloadApp.name, targetSlug);
          }

          if (cachedDocument) {
            linkReplacements.push({
              original: originalLink,
              new: `[${alias}](/${cachedDocument.collection}/${cachedDocument.id})`,
            });
          } else {
            linkReplacements.push({
              original: originalLink,
              new: `[${alias}](/${targetCollection || collection}/${targetSlug})`,
            });
          }
        }
      }
    }

    for (const r of linkReplacements) {
      processedContent = processedContent.split(r.original).join(r.new);
    }

    // 3. Push Document
    const docData: any = {
      slug: slug,
      title: file.basename,
      markdown_layout: processedContent,
    };

    if (frontmatter.meta) {
      docData.meta = frontmatter.meta;
    }

    if (payloadApp.syncFields) {
      for (const field of payloadApp.syncFields) {
        if (frontmatter[field] !== undefined) {
          docData[field] = frontmatter[field];
        }
      }
    }

    let docId: string | undefined;
    let savedDoc: any | undefined;

    try {
      const existingDoc = await client.getDocumentBySlug(slug, collection);

      if (existingDoc) {
        savedDoc = await client.updateDocument(existingDoc.id, docData, collection);
        docId = savedDoc.id;
        new Notice("Document updated successfully.");
      } else {
        savedDoc = await client.createDocument(docData, collection);
        docId = savedDoc.id;
        new Notice("Document created successfully.");
      }

      // 4. Update Cache
      if (docId && savedDoc) {
        await this.cacheManager.updateDocumentCache(payloadApp.name, collection, slug, {
          id: docId,
          last_sync_time: Date.now(),
          slug: slug,
          collection: collection,
        });

        const updatedAt = this.formatDate(new Date().toISOString());
        const lastSynced = updatedAt; // Same time, same format

        await this.app.fileManager.processFrontMatter(file, (fm) => {
          fm.payload_id = docId;
          fm.last_synced = lastSynced;
          if (updatedAt) {
            fm.updated_at = updatedAt;
          }
          delete fm.title;

          if (payloadApp.syncFields) {
            for (const field of payloadApp.syncFields) {
              if (field === "payload_id" || field === "last_synced" || field === "updated_at") continue;
              if (savedDoc[field] !== undefined) {
                fm[field] = savedDoc[field];
              }
            }
          }
        });
      }
    } catch (e) {
      console.error("Failed to push document", e);
      new Notice("Failed to push document. Check console.");
    }
  }

  private getMimeType(extension: string): string {
    const map: Record<string, string> = {
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      gif: "image/gif",
      svg: "image/svg+xml",
      webp: "image/webp",
    };
    return map[extension.toLowerCase()] || "application/octet-stream";
  }

  async pullDocument(fileOrSlug: TFile | string, payloadApp?: PayloadApp, collectionName?: string) {
    let slug: string;
    let collection: string | undefined = collectionName;
    let targetFile: TFile | null = null;
    let app = payloadApp;

    if (fileOrSlug instanceof TFile) {
      targetFile = fileOrSlug;
      // Auto detect app if not provided
      if (!app) {
        app = this.findAppForFile(targetFile);
      }

      if (!app) {
        new Notice("Sync failed: File is not in any configured app folder.");
        return;
      }

      const metadata = this.app.metadataCache.getFileCache(targetFile);
      if (!metadata?.frontmatter?.slug) {
        new Notice("No slug found in frontmatter");
        return;
      }
      slug = metadata.frontmatter.slug;

      if (!collection) {
        collection = metadata.frontmatter.collection;
      }
    } else {
      // If string passed, app MUST be provided
      if (!app) {
        throw new Error("PayloadApp must be provided when pulling by slug string");
      }
      slug = fileOrSlug;
    }

    if (!collection) {
      new Notice("Sync failed: 'collection' is not specified.");
      return;
    }

    new Notice(`Pulling ${slug} from ${app.name} (${collection})...`);

    const client = this.clientFactory ? this.clientFactory(app) : new PayloadClient(app);

    // Ensure doc-maps is loaded
    await this.ensureDocMaps(app, client);

    try {
      const document = await client.getDocumentBySlug(slug, collection);
      if (!document) {
        new Notice(`Document ${slug} not found on remote.`);
        return;
      }

      let content: string = document.markdown_layout || "";
      if (!content) {
        new Notice("Remote document has no markdown content.");
        return;
      }

      // Remove frontmatter if exists in remote content
      const fmRegex = /^---\r?\n[\s\S]*?\r?\n---\r?\n/;
      content = content.replace(fmRegex, "");

      // 1. Process Images: ![alt](media-id) -> ![[filename]]
      const imgRegex = /!\[(.*?)\]\((.*?)\)/g;
      const imgMatches = Array.from(content.matchAll(imgRegex));
      const imgReplacements: { original: string; new: string }[] = [];

      for (const match of imgMatches) {
        const original = match[0];
        const alt = match[1];
        const idOrUrl = match[2];

        let media: PayloadMedia | null = null;

        if (!idOrUrl.includes("/")) {
          // It might be a filename or ID.
          // Check docMaps for filename mapping
          const docMaps = this.docMapsCache.get(app!.name);
          let mediaId = idOrUrl;

          if (docMaps && docMaps.idToMedia) {
            // Reverse lookup: Find ID where filename matches idOrUrl
            for (const [id, m] of Object.entries(docMaps.idToMedia)) {
              if (m.filename === idOrUrl) {
                mediaId = id;
                break;
              }
            }
          }

          // Try to get media by ID (which might be the original string or resolved ID)
          try {
            media = await client.getMedia(mediaId);
          } catch (e) {
            console.log(`Failed to get media by ID ${mediaId}, trying original ${idOrUrl} as filename search...`);
          }

          if (!media) {
            // Fallback: try find by filename directly if ID lookup failed and we didn't resolve it from map
            // (Or maybe we resolved it but getMedia failed?)
            // Let's stick to findMedia if getMedia failed.
            media = await client.findMedia(idOrUrl);
          }
        }

        if (media) {
          // Download if needed
          await this.ensureLocalMedia(media, app!, client);
          imgReplacements.push({
            original: original,
            new: `![[${media.filename}]]`,
          });
        }
      }

      for (const r of imgReplacements) {
        content = content.split(r.original).join(r.new);
      }

      // 2. Process Internal Links: [Title](/collection/id) -> [[slug]]
      const linkRegex = /\[(.*?)\]\(\/([^/]+)\/(.*?)\)/g;
      const linkMatches = Array.from(content.matchAll(linkRegex));
      const linkReplacements: { original: string; new: string }[] = [];

      for (const match of linkMatches) {
        const original = match[0];
        const title = match[1];
        // const collection = match[2];
        const id = match[3];

        let foundSlug: string | undefined;
        const appCache = this.cacheManager.getAppCache(app!.name);
        for (const [colName, docs] of Object.entries(appCache.documents)) {
          for (const [s, item] of Object.entries(docs)) {
            if (item.id === id) {
              foundSlug = s;
              break;
            }
          }
          if (foundSlug) break;
        }

        if (foundSlug) {
          linkReplacements.push({
            original: original,
            new: `[[${foundSlug}${title !== foundSlug ? "|" + title : ""}]]`,
          });
        }
      }

      for (const r of linkReplacements) {
        content = content.split(r.original).join(r.new);
      }

      // 3. Update or Create File
      const createdAt = this.formatDate(document.createdAt);
      const updatedAt = this.formatDate(document.updatedAt);
      const lastSynced = this.formatDate(new Date().toISOString());

      let extraFieldsStr = "";
      if (app!.syncFields) {
        for (const field of app!.syncFields) {
          if (FRONTMATTER_RESERVED_KEYS.has(field)) continue;
          const val = getNestedValue(document, field);
          if (val !== undefined) {
            extraFieldsStr += `${field}: ${JSON.stringify(val)}\n`;
          }
        }
      }

      const fileContent = `---
slug: ${slug}
collection: ${collection}
payload_id: ${document.id}
last_synced: ${lastSynced}
${createdAt ? `created_at: ${createdAt}` : ""}
${updatedAt ? `updated_at: ${updatedAt}` : ""}
${extraFieldsStr}---
${content}`;

      if (targetFile) {
        await this.app.vault.modify(targetFile, fileContent);
        new Notice(`Updated ${targetFile.basename}`);
      } else {
        // Create new file
        // Use configured local path
        let folderPath = app!.localPath || "";
        if (folderPath && !(await this.app.vault.adapter.exists(folderPath))) {
          await this.app.vault.createFolder(folderPath);
        }
        // Use title as filename (sanitized)
        const rawTitle = document.title || slug;
        // Remove \n as requested, and also remove illegal characters for filenames
        const sanitizedTitle = rawTitle.replace(/\n/g, "").replace(/[\\/:*?"<>|]/g, "");
        const fileName = `${sanitizedTitle}.md`;

        const filePath = folderPath ? `${folderPath}/${fileName}` : fileName;

        if (await this.app.vault.adapter.exists(filePath)) {
          const existing = this.app.vault.getAbstractFileByPath(filePath);
          if (existing instanceof TFile) {
            await this.app.vault.modify(existing, fileContent);
            console.log("update file at", filePath);
            new Notice(`Updated ${existing.basename}`);
          }
        } else {
          console.log("create file at", filePath);
          await this.app.vault.create(filePath, fileContent);
          new Notice(`Created ${fileName}`);
        }
      }

      // Update Cache
      await this.cacheManager.updateDocumentCache(app!.name, collection!, slug, {
        id: document.id,
        last_sync_time: Date.now(),
        slug: slug,
        collection: collection!,
      });
    } catch (e) {
      console.error("Pull failed", e);
      new Notice("Pull failed. Check console.");
    }
  }

  async handleRename(file: TFile, oldPath: string) {
    if (!(file instanceof TFile) || file.extension !== "md") return;
    console.log("[Payload Helper] handleRename", oldPath, "->", file.path);
    const metadata = this.app.metadataCache.getFileCache(file);
    const frontmatter = metadata?.frontmatter;

    if (!frontmatter || !frontmatter.payload_id || !frontmatter.collection) {
      return;
    }

    const payloadApp = this.findAppForFile(file);
    if (!payloadApp) return;

    const client = this.clientFactory ? this.clientFactory(payloadApp) : new PayloadClient(payloadApp);
    const newTitle = file.basename;

    new Notice(`Renaming remote document to "${newTitle}"...`);

    try {
      await client.updateDocument(frontmatter.payload_id, { title: newTitle }, frontmatter.collection);
      new Notice(`Remote document renamed successfully.`);
    } catch (e) {
      console.error("Failed to rename remote document", e);
      new Notice("Failed to rename remote document. Check console.");
    }
  }

  async pullDocuments(payloadApp: PayloadApp) {
    const client = this.clientFactory ? this.clientFactory(payloadApp) : new PayloadClient(payloadApp);
    try {
      // 1. Get Doc Maps
      const docMaps = await this.ensureDocMaps(payloadApp, client);
      if (!docMaps) {
        new Notice("Failed to fetch doc maps.");
        return;
      }

      // 2. Sync Media
      if (docMaps.idToMedia) {
        const mediaCount = Object.keys(docMaps.idToMedia).length;
        new Notice(`Syncing ${mediaCount} media files...`);
        for (const [id, media] of Object.entries(docMaps.idToMedia)) {
          const payloadMedia: PayloadMedia = {
            id: id,
            filename: media.filename,
            url: media.url,
            alt: media.alt,
            mimeType: "application/octet-stream",
            createdAt: "",
            updatedAt: "",
            filesize: 0,
          };
          await this.ensureLocalMedia(payloadMedia, payloadApp, client);
        }
      }

      // 3. Sync Docs
      if (docMaps.titleToDoc) {
        const docCount = Object.keys(docMaps.titleToDoc).length;
        new Notice(`Syncing ${docCount} documents...`);

        for (const [title, info] of Object.entries(docMaps.titleToDoc)) {
          const doc = await client.getDocumentById(info.relationTo, String(info.id));
          if (doc) {
            const slug = doc.slug || title.toLowerCase().replace(/ /g, "-");
            const existingFile = this.findFileBySlug(slug);
            await this.processRemoteDocument(doc, payloadApp, client, existingFile, info.relationTo);
          }
        }
      }

      new Notice("Sync complete.");
    } catch (e) {
      console.error("Sync failed", e);
      new Notice("Sync failed.");
      throw e;
    }
  }

  private async processRemoteDocument(doc: any, payloadApp: PayloadApp, client: PayloadClient, targetFile: TFile | null, collection: string) {
    let slug = doc.slug || (targetFile ? this.app.metadataCache.getFileCache(targetFile)?.frontmatter?.slug : null);
    if (!slug) slug = doc.title ? doc.title.toLowerCase().replace(/ /g, "-") : "untitled";

    let content: string = doc.markdown_layout || "";

    // Remove frontmatter
    const fmRegex = /^---\r?\n[\s\S]*?\r?\n---\r?\n/;
    content = content.replace(fmRegex, "");

    // 1. Process Images
    const imgRegex = /!\[(.*?)\]\((.*?)\)/g;
    const imgMatches = Array.from(content.matchAll(imgRegex));
    const imgReplacements: { original: string; new: string }[] = [];

    for (const match of imgMatches) {
      const original = match[0];
      const alt = match[1];
      const idOrUrl = match[2];

      let media: PayloadMedia | null = null;

      if (!idOrUrl.includes("/")) {
        const docMaps = this.docMapsCache.get(payloadApp.name);
        let mediaId = idOrUrl;

        if (docMaps && docMaps.idToMedia) {
          for (const [id, m] of Object.entries(docMaps.idToMedia)) {
            if (m.filename === idOrUrl) {
              mediaId = id;
              break;
            }
          }
        }

        try {
          media = await client.getMedia(mediaId);
        } catch (e) {
          console.log(`Failed to get media by ID ${mediaId}, trying original ${idOrUrl} as filename search...`);
        }

        if (!media) {
          media = await client.findMedia(idOrUrl);
        }
      }

      if (media) {
        await this.ensureLocalMedia(media, payloadApp, client);
        imgReplacements.push({
          original: original,
          new: `![[${media.filename}]]`,
        });
      }
    }

    for (const r of imgReplacements) {
      content = content.split(r.original).join(r.new);
    }

    // 2. Process Internal Links
    const linkRegex = /\[(.*?)\]\(\/([^/]+)\/(.*?)\)/g;
    const linkMatches = Array.from(content.matchAll(linkRegex));
    const linkReplacements: { original: string; new: string }[] = [];

    for (const match of linkMatches) {
      const original = match[0];
      const title = match[1];
      // const collection = match[2];
      const id = match[3];

      let foundSlug: string | undefined;
      const appCache = this.cacheManager.getAppCache(payloadApp.name);
      for (const [colName, docs] of Object.entries(appCache.documents)) {
        for (const [s, item] of Object.entries(docs)) {
          if (item.id === id) {
            foundSlug = s;
            break;
          }
        }
        if (foundSlug) break;
      }

      if (foundSlug) {
        linkReplacements.push({
          original: original,
          new: `[[${foundSlug}${title !== foundSlug ? "|" + title : ""}]]`,
        });
      }
    }

    for (const r of linkReplacements) {
      content = content.split(r.original).join(r.new);
    }

    // 3. Update or Create File
    const createdAt = this.formatDate(doc.createdAt);
    const updatedAt = this.formatDate(doc.updatedAt);
    const lastSynced = this.formatDate(new Date().toISOString());

    let extraFieldsStr = "";
    if (payloadApp.syncFields) {
      for (const field of payloadApp.syncFields) {
        if (FRONTMATTER_RESERVED_KEYS.has(field)) continue;
        const val = getNestedValue(doc, field);
        if (val !== undefined) {
          extraFieldsStr += `${field}: ${JSON.stringify(val)}\n`;
        }
      }
    }

    const fileContent = `---
slug: ${slug}
title: ${doc.title ? doc.title.replace(/\n/g, "") : slug}
collection: ${collection}
payload_id: ${doc.id}
last_synced: ${lastSynced}
${createdAt ? `created_at: ${createdAt}` : ""}
${updatedAt ? `updated_at: ${updatedAt}` : ""}
${extraFieldsStr}---
${content}`;

    if (targetFile) {
      await this.app.vault.modify(targetFile, fileContent);
      new Notice(`Updated ${targetFile.basename}`);
    } else {
      // Create new file
      let folderPath = payloadApp.localPath || "";

      // Add collection subfolder if relationTo (collection) is provided
      if (collection) {
        folderPath = folderPath ? `${folderPath}/${collection}` : collection;
      }

      if (folderPath && !(await this.app.vault.adapter.exists(folderPath))) {
        await this.app.vault.createFolder(folderPath);
      }

      const rawTitle = doc.title || slug;
      const sanitizedTitle = rawTitle.replace(/\n/g, "").replace(/[\\/:*?"<>|]/g, "");
      const fileName = `${sanitizedTitle}.md`;
      const filePath = folderPath ? `${folderPath}/${fileName}` : fileName;

      if (await this.app.vault.adapter.exists(filePath)) {
        const existing = this.app.vault.getAbstractFileByPath(filePath);
        if (existing instanceof TFile) {
          await this.app.vault.modify(existing, fileContent);
          new Notice(`Updated ${existing.basename}`);
        }
      } else {
        await this.app.vault.create(filePath, fileContent);
        new Notice(`Created ${fileName}`);
      }
    }

    // Update Cache
    await this.cacheManager.updateDocumentCache(payloadApp.name, collection, slug, {
      id: doc.id,
      last_sync_time: Date.now(),
      slug: slug,
      collection: collection,
    });
  }

  private findFileBySlug(slug: string): TFile | null {
    // Inefficient scan, but Obsidian API doesn't allow O(1) lookup by frontmatter
    for (const file of this.app.vault.getMarkdownFiles()) {
      const meta = this.app.metadataCache.getFileCache(file);
      if (meta?.frontmatter?.slug === slug) {
        return file;
      }
    }
    return null;
  }

  private async ensureDocMaps(app: PayloadApp, client: PayloadClient): Promise<DocMaps | null> {
    if (this.docMapsCache.has(app.name)) {
      return this.docMapsCache.get(app.name)!;
    }
    const maps = await client.getDocMaps();
    if (maps) {
      this.docMapsCache.set(app.name, maps);
    }
    return maps;
  }

  private async ensureLocalMedia(media: PayloadMedia, app: PayloadApp, client: PayloadClient) {
    // Determine save path
    // Design doc says: YourVault/80_Assets/SiteA/
    const assetsDir = `80_Assets/${app.name}`;
    if (!(await this.app.vault.adapter.exists(assetsDir))) {
      // Recursive create?
      // Vault.createFolder is not recursive.
      // Simple split check
      const parts = assetsDir.split("/");
      let current = "";
      for (const part of parts) {
        current = current ? `${current}/${part}` : part;
        if (!(await this.app.vault.adapter.exists(current))) {
          await this.app.vault.createFolder(current);
        }
      }
    }

    const filePath = `${assetsDir}/${media.filename}`;

    // Check existence and hash
    let needDownload = true;
    if (await this.app.vault.adapter.exists(filePath)) {
      const file = this.app.vault.getAbstractFileByPath(filePath);
      if (file instanceof TFile) {
        // Check hash
        const content = await this.app.vault.readBinary(file);
        const localHash = await computeFileHash(content);

        // Remote hash?
        // media.original_hash might be MD5 from payload, but we use SHA-256 for local.
        // Wait, design doc says "original_hash: 存储图片 MD5".
        // Our computeFileHash uses SHA-256.
        // If Payload uses MD5, we can't compare SHA-256 with MD5.
        // We should probably rely on the cache: filename -> {id, hash}
        // If cache says we have this ID with this hash, we are good.

        const cached = this.cacheManager.getMediaCache(app.name, media.filename);
        if (cached && cached.id === media.id) {
          needDownload = false;
        }
        // If no cache, we might want to overwrite or check if filename matches.
        // For safety, if file exists but not in cache, we might download to a new name?
        // Design doc: "以 Payload 的 filename 为准...若 Payload 文件名为 cover_1.png 而本地为 cover.png..."
        // If local exists with same name:
        // We can overwrite it if we are sure it's the right place.
      }
    }

    if (needDownload) {
      const buffer = await client.downloadMedia(media.url);
      if (buffer) {
        if (await this.app.vault.adapter.exists(filePath)) {
          // Overwrite
          const file = this.app.vault.getAbstractFileByPath(filePath);
          if (file instanceof TFile) {
            await this.app.vault.modifyBinary(file, buffer);
          }
        } else {
          await this.app.vault.createBinary(filePath, buffer);
        }

        // Update Cache
        const hash = await computeFileHash(buffer);
        await this.cacheManager.updateMediaCache(app.name, media.filename, {
          id: media.id,
          hash: hash,
          filename: media.filename,
        });
      }
    }
  }
}
