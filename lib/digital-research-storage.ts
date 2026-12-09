
import "server-only";

import type { DiscoveryResult } from "@/lib/discovery-intelligence";

// =====================================================
// IDEABULB.AI
// DIGITAL RESEARCH STORAGE
// Temporary search recovery
// =====================================================

export interface DigitalResearchStorageReport {
  success: boolean;
  received: number;
  stored: number;
  skipped: number;
  status: "collection_paused";
  message: string;
}

export async function storeDigitalResearch(
  candidates: DiscoveryResult[]
): Promise<DigitalResearchStorageReport> {
  const received = Array.isArray(candidates)
    ? candidates.length
    : 0;

  console.warn(
    "[IdeaBulb Digital Research] Database collection paused."
  );

  return {
    success: false,
    received,
    stored: 0,
    skipped: received,
    status: "collection_paused",
    message:
      "Automatic research collection is temporarily paused pending database schema confirmation.",
  };
}
