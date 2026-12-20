/**
 * 100% local IndexedDB storage for Before/After Voice Milestone Recordings
 * (Day 1 baseline vs Day 14 vs Day 30 vs Day 60 vs Day 90).
 * Audio stays strictly on the user's device and is never uploaded to any server.
 */

export interface VoiceMilestone {
  id: string;
  label: string;
  dayNumber: number;
  createdAt: string;
  durationSec: number;
  pitchMedianHz: number | null;
  kharajFloorHz: number | null;
  longestSustainSec: number;
  mimeType: string;
  blob: Blob;
}

const DB_NAME = "vss-voice-journal-v1";
const STORE_NAME = "milestones";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open voice journal DB"));
  });
}

export async function listMilestones(): Promise<VoiceMilestone[]> {
  try {
    const db = await openDb();
    return await new Promise<VoiceMilestone[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (req.result as VoiceMilestone[]) ?? [];
        items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveMilestone(item: VoiceMilestone): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteMilestone(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
