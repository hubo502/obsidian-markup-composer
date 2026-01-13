
import { arrayBufferToHex } from "obsidian";

/**
 * Compute SHA-256 hash of an ArrayBuffer.
 * We use SHA-256 because it is natively supported by the Web Crypto API.
 * Although the design doc mentions MD5, SHA-256 is better for collision resistance.
 */
export async function computeFileHash(arrayBuffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await window.crypto.subtle.digest("SHA-256", arrayBuffer);
  return arrayBufferToHex(hashBuffer);
}
