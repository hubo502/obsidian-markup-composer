import { requestUrl } from "obsidian";
import { PayloadApp } from "../settings";
import { PayloadDocument, PayloadMedia, DocMaps } from "../types";

export class PayloadClient {
  constructor(private app: PayloadApp) {}

  private get headers() {
    return {
      Authorization: `users API-Key ${this.app.apiKey}`,
    };
  }

  private get baseUrl() {
    return this.app.url.replace(/\/$/, "");
  }

  async findMedia(filename: string, collection: string = "media"): Promise<PayloadMedia | null> {
    // Search by filename
    const url = `${this.baseUrl}/api/${collection}?where[filename][equals]=${encodeURIComponent(filename)}`;
    console.log("findMedia", url);
    try {
      const response = await requestUrl({
        url,
        headers: this.headers,
      });

      if (response.status === 200) {
        const data = response.json;
        if (data.docs && data.docs.length > 0) {
          return data.docs[0] as PayloadMedia;
        }
      }
      return null;
    } catch (e) {
      console.error("Error finding media:", e);
      return null;
    }
  }

  async uploadMedia(file: ArrayBuffer, filename: string, mimeType: string, collection: string = "media"): Promise<PayloadMedia> {
    const url = `${this.baseUrl}/api/${collection}`;

    const boundary = "----ObsidianPayloadHelperBoundary" + Math.random().toString(36).substring(2);

    const enc = new TextEncoder();
    const parts: Uint8Array[] = [];

    parts.push(enc.encode(`--${boundary}\r\n`));
    parts.push(enc.encode(`Content-Disposition: form-data; name="file"; filename="${filename}"\r\n`));
    parts.push(enc.encode(`Content-Type: ${mimeType}\r\n\r\n`));
    parts.push(new Uint8Array(file));
    parts.push(enc.encode(`\r\n--${boundary}--\r\n`));

    const totalLength = parts.reduce((acc, curr) => acc + curr.length, 0);
    const body = new Uint8Array(totalLength);
    let offset = 0;
    for (const part of parts) {
      body.set(part, offset);
      offset += part.length;
    }

    const response = await requestUrl({
      url,
      method: "POST",
      headers: {
        ...this.headers,
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
      },
      body: body.buffer as ArrayBuffer,
    });

    if (response.status >= 200 && response.status < 300) {
      return response.json as PayloadMedia;
    } else {
      throw new Error(`Upload failed: ${response.status} ${response.text}`);
    }
  }

  async getMedia(id: string, collection: string = "media"): Promise<PayloadMedia | null> {
    const url = `${this.baseUrl}/api/${collection}/${id}`;
    try {
      const response = await requestUrl({
        url,
        headers: this.headers,
      });
      if (response.status === 200) {
        return response.json;
      }
      return null;
    } catch (e) {
      console.error(`Error getting media ${id}:`);
      console.error(e);
      return null;
    }
  }

  async downloadMedia(url: string): Promise<ArrayBuffer | null> {
    // url might be relative or absolute. If relative, prepend base url.
    // But Payload 'url' field usually is relative e.g. /media/file.png
    // However, it might be an S3 url.

    let downloadUrl = url;
    if (!url.startsWith("http")) {
      downloadUrl = `${this.baseUrl}${url}`;
    }

    try {
      const response = await requestUrl({
        url: downloadUrl,
        headers: this.headers, // Some setups might require auth to download
      });

      if (response.status === 200) {
        return response.arrayBuffer;
      }
      return null;
    } catch (e) {
      console.error(`Error downloading media ${url}:`, e);
      return null;
    }
  }

  async getDocumentById(collection: string, id: string, depth: number = 0): Promise<any | null> {
    const url = `${this.baseUrl}/api/${collection}/${id}?depth=${depth}`;
    try {
      const response = await requestUrl({
        url,
        headers: this.headers,
      });
      if (response.status === 200) {
        return response.json;
      }
      return null;
    } catch (e) {
      console.error(`Error getting document ${collection}/${id}:`, e);
      return null;
    }
  }

  async getDocumentBySlug(slug: string, collection: string = "articles", depth: number = 0): Promise<PayloadDocument | null> {
    const url = `${this.baseUrl}/api/${collection}?where[slug][equals]=${encodeURIComponent(slug)}&depth=${depth}`;
    const response = await requestUrl({
      url,
      headers: this.headers,
    });

    if (response.status === 200 && response.json.docs.length > 0) {
      return response.json.docs[0];
    }
    return null;
  }

  async createDocument(data: any, collection: string = "articles"): Promise<PayloadDocument> {
    const url = `${this.baseUrl}/api/${collection}`;

    const response = await requestUrl({
      url,
      method: "POST",
      headers: {
        ...this.headers,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });

    if (response.status >= 200 && response.status < 300) {
      return response.json;
    }
    throw new Error(`Create documents failed: ${response.status} ${response.text}`);
  }

  async updateDocument(id: string, data: any, collection: string = "articles"): Promise<PayloadDocument> {
    const url = `${this.baseUrl}/api/${collection}/${id}`;

    const response = await requestUrl({
      url,
      method: "PATCH",
      headers: {
        ...this.headers,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });

    if (response.status >= 200 && response.status < 300) {
      return response.json;
    }
    throw new Error(`Update document failed: ${response.status} ${response.text}`);
  }

  async getDocuments(limit: number = 100, collection: string = "articles", depth: number = 0): Promise<PayloadDocument[]> {
    const url = `${this.baseUrl}/api/${collection}?limit=${limit}&depth=${depth}`;
    const response = await requestUrl({
      url,
      headers: this.headers,
    });

    if (response.status === 200) {
      return response.json.docs;
    }
    return [];
  }

  async getDocMaps(): Promise<DocMaps | null> {
    const url = `${this.baseUrl}/api/doc-maps`;
    try {
      const response = await requestUrl({
        url,
        headers: this.headers,
      });
      if (response.status === 200) {
        return response.json;
      }
      return null;
    } catch (e) {
      console.error("Error getting doc-maps:", e);
      return null;
    }
  }
}
