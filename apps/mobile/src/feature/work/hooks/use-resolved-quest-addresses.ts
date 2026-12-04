import { useEffect, useMemo, useRef, useState } from 'react';

import {
  formatResolvedLocationTitle,
  resolveLocation,
  type ResolvedLocation,
} from '@/api/spatial/spatial';
import { isValidCoordinate } from '@/feature/navigation/utils/geo';
import type { BountyQuestItem } from '@/types/bountyBoardType';

type CachedAddress = {
  roadName: string | null;
  displayAddress: string;
};

const MAX_CONCURRENT_RESOLVES = 4;

const resolvedAddressCache = new Map<string, CachedAddress>();
const inflightAddressRequests = new Map<string, Promise<CachedAddress | null>>();

export function clearResolvedQuestAddressCache() {
  resolvedAddressCache.clear();
  inflightAddressRequests.clear();
}

function getQuestCoordKey(latitude?: number | null, longitude?: number | null): string | null {
  if (
    latitude == null ||
    longitude == null ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    !isValidCoordinate([longitude, latitude])
  ) {
    return null;
  }
  // Round to 4 decimals (~11m) so closely clustered signs share one spatial lookup
  return `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
}

function hasSpecificQuestAddress(quest: BountyQuestItem): boolean {
  return Boolean(
    quest.nearestLocation?.trim() ||
      quest.displayAddress?.trim() ||
      quest.roadName?.trim(),
  );
}

function extractSpecificAddress(result: ResolvedLocation | null | undefined): CachedAddress | null {
  if (!result) return null;
  const rawDisplay = result.displayAddress?.trim() ?? '';
  const isGenericDisplay =
    !rawDisplay ||
    rawDisplay === 'Không xác định, Việt Nam' ||
    rawDisplay === 'Việt Nam' ||
    rawDisplay === 'Không xác định';

  const fallbackTitle = formatResolvedLocationTitle(result);
  const displayAddress = !isGenericDisplay ? rawDisplay : fallbackTitle ?? '';
  if (!displayAddress) return null;

  return {
    roadName: result.roadName?.trim() || fallbackTitle || null,
    displayAddress,
  };
}

async function fetchAndCacheQuestAddress(
  coordKey: string,
  latitude: number,
  longitude: number,
): Promise<CachedAddress | null> {
  const cached = resolvedAddressCache.get(coordKey);
  if (cached) return cached;

  const existingPromise = inflightAddressRequests.get(coordKey);
  if (existingPromise) return existingPromise;

  const requestPromise = (async () => {
    try {
      const result = await resolveLocation(latitude, longitude);
      const extracted = extractSpecificAddress(result);
      if (extracted) {
        resolvedAddressCache.set(coordKey, extracted);
      }
      return extracted;
    } catch {
      return null;
    } finally {
      inflightAddressRequests.delete(coordKey);
    }
  })();

  inflightAddressRequests.set(coordKey, requestPromise);
  return requestPromise;
}

/**
 * Resolves coordinates into human-readable road/address strings for quest items
 * that lack backend address fields, caching and deduplicating lookups by coordinate cluster.
 */
export function useResolvedQuestAddresses(quests: BountyQuestItem[]): BountyQuestItem[] {
  const [cacheRevision, setCacheRevision] = useState(0);
  const attemptedKeysRef = useRef<Set<string>>(new Set());

  const missingCoords = useMemo(() => {
    const unique = new Map<string, { latitude: number; longitude: number }>();

    for (const quest of quests) {
      if (hasSpecificQuestAddress(quest)) continue;
      const coordKey = getQuestCoordKey(quest.latitude, quest.longitude);
      if (!coordKey) continue;
      if (resolvedAddressCache.has(coordKey) || attemptedKeysRef.current.has(coordKey)) continue;
      if (!unique.has(coordKey)) {
        unique.set(coordKey, {
          latitude: quest.latitude!,
          longitude: quest.longitude!,
        });
      }
    }

    return Array.from(unique.entries());
  }, [quests, cacheRevision]);

  useEffect(() => {
    if (missingCoords.length === 0) return;
    let isActive = true;
    const entries = [...missingCoords];
    let nextIndex = 0;

    const runWorker = async () => {
      while (isActive && nextIndex < entries.length) {
        const currentIndex = nextIndex;
        nextIndex += 1;
        const [coordKey, { latitude, longitude }] = entries[currentIndex];
        attemptedKeysRef.current.add(coordKey);
        const resolved = await fetchAndCacheQuestAddress(coordKey, latitude, longitude);
        if (isActive && resolved) {
          setCacheRevision((prev) => prev + 1);
        }
      }
    };

    const workerCount = Math.min(MAX_CONCURRENT_RESOLVES, entries.length);
    for (let i = 0; i < workerCount; i += 1) {
      void runWorker();
    }

    return () => {
      isActive = false;
    };
  }, [missingCoords]);

  return useMemo(() => {
    return quests.map((quest) => {
      if (hasSpecificQuestAddress(quest)) {
        return quest;
      }
      const coordKey = getQuestCoordKey(quest.latitude, quest.longitude);
      const resolved = coordKey ? resolvedAddressCache.get(coordKey) : undefined;
      if (!resolved) {
        return quest;
      }
      return {
        ...quest,
        roadName: quest.roadName ?? resolved.roadName,
        displayAddress: quest.displayAddress ?? resolved.displayAddress,
      };
    });
  }, [quests, cacheRevision]);
}
