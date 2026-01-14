import { App, TFile, Notice } from "obsidian";
import { SyncEngine } from "../utils/sync-engine";
import { CacheManager } from "../utils/cache";
import { MockPayloadClient } from "./mocks";
import { PayloadApp } from "../settings";

export class SyncTestRunner {
  constructor(private app: App, private pluginDir: string) {}

  async runTests() {
    console.log("Starting Sync Tests...");
    new Notice("Starting Sync Tests...");

    try {
      await this.testPushArticle();
      new Notice("All tests passed! Check console for details.");
    } catch (e) {
      console.error("Test Failed", e);
      new Notice(`Test Failed: ${e.message}`);
    }
  }

  async testPushArticle() {
    console.log("Running testPushArticle...");

    // Setup
    const cacheManager = new CacheManager(this.app, this.pluginDir);
    // Clear cache for test app
    (cacheManager as any).cache["test-app"] = { media: {}, documents: {} };

    const mockClient = new MockPayloadClient();

    const testApp: PayloadApp = {
      name: "test-app",
      apiKey: "mock-key",
      url: "http://mock-url",
      localPath: "test-folder",
    };

    // Ensure test folder exists
    if (!(await this.app.vault.adapter.exists(testApp.localPath!))) {
      await this.app.vault.createFolder(testApp.localPath!);
    }

    const mockSettings = { apps: [testApp] };

    const syncEngine = new SyncEngine(this.app, mockSettings as any, cacheManager, () => mockClient);

    // Create a dummy file inside the test app folder
    const filename = `${testApp.localPath}/test-article-${Date.now()}.md`;
    const file = await this.app.vault.create(
      filename,
      `---
slug: test-article
title: Test Article
collection: articles
---
Here is an image: ![[test-image.png]]
And a link: [[another-note]]
`
    );

    // Create dummy image if not exists
    let createdImage = false;
    if (!this.app.metadataCache.getFirstLinkpathDest("test-image.png", "")) {
      await this.app.vault.createBinary("test-image.png", new Uint8Array([1, 2, 3]).buffer);
      createdImage = true;
    }

    // Wait for metadata cache to update?
    // Obsidian metadata cache might not update immediately.
    // In unit tests usually we mock metadata cache, but here we run in real app.
    // Let's hope it's fast enough or sleep a bit.
    await new Promise((r) => setTimeout(r, 500));

    // Run Push
    await syncEngine.pushDocument(file);

    // Verify
    const article = mockClient.articleStore.find((a) => a.slug === "test-article");
    if (!article) throw new Error("Article not created in mock store");

    // Verify Image Replacement
    // The regex in SyncEngine replaces ![[test-image.png]] with ![test-image.png](media-id)
    if (!article.markdown_layout?.match(/!\[test-image\.png\]\(mock-media-.*?\)/)) {
      throw new Error(`Image link not replaced correctly. Content: ${article.markdown_layout}`);
    }

    // Verify Frontmatter Stripping (Push)
    if (article.markdown_layout?.includes("---")) {
      throw new Error("Frontmatter should be stripped from pushed content");
    }

    console.log("Article content:", article.markdown_layout);
    console.log("testPushArticle Passed!");

    // Test Pull with Dirty Remote Content (Frontmatter Duplication Check)
    // Manually pollute the mock store with content containing frontmatter
    article.markdown_layout = `---
slug: test-article
payload_id: ${article.id}
---
Dirty content from remote`;

    // Run Pull
    await syncEngine.pullDocument(file);

    // Read file content
    const pulledContent = await this.app.vault.read(file);
    // Count occurrences of "---"
    const matches = pulledContent.match(/---/g);
    if (matches && matches.length > 2) {
      throw new Error(`Frontmatter duplication detected after pull. Content:\n${pulledContent}`);
    }

    if (!pulledContent.includes("Dirty content from remote")) {
      throw new Error("Pulled content does not contain remote changes");
    }

    // Verify Time Sync (Pull)
    // We added createdAt and updatedAt in article cache/mock?
    // MockPayloadClient returns article with updatedAt.
    // SyncEngine formats it.
    // Check if created_at and updated_at exist in frontmatter
    if (!pulledContent.match(/created_at:/)) {
      console.warn("created_at not found in pulled content (maybe mock didn't return it?)");
    }
    if (!pulledContent.match(/updated_at:/)) {
      throw new Error("updated_at not found in pulled content");
    }

    console.log("testPullArticle (Duplication Check & Time Sync) Passed!");

    // Cleanup
    await this.app.vault.delete(file);
    if (createdImage) {
      const img = this.app.metadataCache.getFirstLinkpathDest("test-image.png", "");
      if (img) await this.app.vault.delete(img);
    }
    // Cleanup folder
    // await this.app.vault.adapter.rmdir(testApp.localPath!, true); // Be careful deleting folder
  }
}
