import { PayloadMedia, PayloadDocument } from "../types";

export class MockPayloadClient {
  mediaStore: PayloadMedia[] = [];
  articleStore: PayloadDocument[] = [];

  async findMedia(filename: string): Promise<PayloadMedia | null> {
    console.log(`[Mock] findMedia: ${filename}`);
    return this.mediaStore.find((m) => m.filename === filename) || null;
  }

  async uploadMedia(file: ArrayBuffer, filename: string, mimeType: string): Promise<PayloadMedia> {
    console.log(`[Mock] uploadMedia: ${filename}`);
    const media: PayloadMedia = {
      id: "mock-media-" + Math.random().toString(36).substring(7),
      filename,
      mimeType,
      filesize: file.byteLength,
      url: `/media/${filename}`,
    };
    this.mediaStore.push(media);
    return media;
  }

  async getDocumentBySlug(slug: string): Promise<PayloadDocument | null> {
    console.log(`[Mock] getDocumentBySlug: ${slug}`);
    return this.articleStore.find((a) => a.slug === slug) || null;
  }

  async createDocument(data: any): Promise<PayloadDocument> {
    console.log(`[Mock] createDocument:`, data);
    const article: PayloadDocument = {
      id: "mock-article-" + Math.random().toString(36).substring(7),
      slug: data.slug,
      updatedAt: new Date().toISOString(),
      ...data,
    };
    this.articleStore.push(article);
    return article;
  }

  async updateDocument(id: string, data: any): Promise<PayloadDocument> {
    console.log(`[Mock] updateDocument: ${id}`, data);
    const index = this.articleStore.findIndex((a) => a.id === id);
    if (index > -1) {
      this.articleStore[index] = { ...this.articleStore[index], ...data, updatedAt: new Date().toISOString() };
      return this.articleStore[index];
    }
    throw new Error("Document not found");
  }

  async getDocuments(limit: number = 100): Promise<PayloadDocument[]> {
    return this.articleStore;
  }
}
