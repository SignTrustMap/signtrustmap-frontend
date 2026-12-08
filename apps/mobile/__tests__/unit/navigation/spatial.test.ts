import { formatResolvedLocationTitle, resolveLocation } from '@/api/spatial/spatial';
import * as apiClient from '@/api/api-client';

jest.mock('@/api/api-client', () => ({
  apiRequest: jest.fn(),
  apiBaseUrl: jest.fn(() => 'https://api.signmap.site'),
}));

describe('Spatial API & Location Resolution Helper', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('formatResolvedLocationTitle', () => {
    it('returns null for null or undefined input', () => {
      expect(formatResolvedLocationTitle(null)).toBeNull();
      expect(formatResolvedLocationTitle(undefined)).toBeNull();
    });

    it('prioritizes roadName when present', () => {
      const resolved = {
        latitude: 10.7285,
        longitude: 106.7187,
        roadName: 'Đường Tôn Dật Tiên',
        displayAddress: '101 Tôn Dật Tiên, Phường Tân Phú, Quận 7',
      };
      expect(formatResolvedLocationTitle(resolved)).toBe('Đường Tôn Dật Tiên');
    });

    it('extracts leading address part when roadName is missing', () => {
      const resolved = {
        latitude: 10.7285,
        longitude: 106.7187,
        roadName: null,
        displayAddress: 'Crescent Mall, Phường Tân Phú, Quận 7',
      };
      expect(formatResolvedLocationTitle(resolved)).toBe('Crescent Mall');
    });

    it('falls back to commune and province if displayAddress is generic', () => {
      const resolved = {
        latitude: 10.7285,
        longitude: 106.7187,
        roadName: null,
        communeName: 'Phường Tân Phú',
        provinceName: 'Quận 7',
        displayAddress: 'Không xác định, Việt Nam',
      };
      expect(formatResolvedLocationTitle(resolved)).toBe('Phường Tân Phú, Quận 7');
    });

    it('returns commune alone when province is missing', () => {
      const resolved = {
        latitude: 10.7285,
        longitude: 106.7187,
        roadName: null,
        communeName: 'Phường Bến Nghé',
        displayAddress: 'Việt Nam',
      };
      expect(formatResolvedLocationTitle(resolved)).toBe('Phường Bến Nghé');
    });
  });

  describe('resolveLocation', () => {
    it('returns null for invalid coordinates', async () => {
      expect(await resolveLocation(NaN, 106)).toBeNull();
      expect(await resolveLocation(10, Infinity)).toBeNull();
    });

    it('returns backend spatial result when available', async () => {
      const mockResult = {
        latitude: 10.7731,
        longitude: 106.7005,
        roadName: 'Đường Lê Lợi',
        roadBearingDegrees: 42,
        roadAxisBearings: [42, 222] as [number, number],
        nearbyRoadAxes: [
          {
            roadName: 'Đường Lê Lợi',
            highway: 'primary',
            bearingDegrees: 42,
            oppositeBearingDegrees: 222,
            distanceMeters: 4.5,
          },
        ],
        displayAddress: 'Takashimaya, Đường Lê Lợi, Quận 1',
        source: 'INTERNAL_SPATIAL' as const,
      };

      (apiClient.apiRequest as jest.Mock).mockResolvedValueOnce(mockResult);

      const result = await resolveLocation(10.7731, 106.7005, 'token-xyz');

      expect(apiClient.apiRequest).toHaveBeenCalledWith(
        '/spatial/resolve?lat=10.7731&lon=106.7005',
        { method: 'GET', signal: undefined },
        'token-xyz'
      );
      expect(result).toEqual(mockResult);
    });

    it('returns backend response in a single request even when displayAddress is generic', async () => {
      const backendGenericResult = {
        latitude: 10.7731,
        longitude: 106.7005,
        roadName: null,
        roadBearingDegrees: 90,
        roadAxisBearings: [90, 270] as [number, number],
        nearbyRoadAxes: [
          {
            roadName: null,
            highway: 'service',
            bearingDegrees: 90,
            oppositeBearingDegrees: 270,
            distanceMeters: 6.2,
          },
        ],
        displayAddress: 'Việt Nam',
        source: 'INTERNAL_SPATIAL' as const,
      };

      (apiClient.apiRequest as jest.Mock).mockResolvedValueOnce(backendGenericResult);

      const result = await resolveLocation(10.7731, 106.7005, 'token-xyz');

      expect(apiClient.apiRequest).toHaveBeenCalledTimes(1);
      expect(result).toEqual(backendGenericResult);
      expect(result?.nearbyRoadAxes).toHaveLength(1);
    });

    it('returns null when backend fails and rethrows when aborted', async () => {
      (apiClient.apiRequest as jest.Mock).mockRejectedValueOnce(new Error('Network down'));
      expect(await resolveLocation(10.7731, 106.7005, 'token-xyz')).toBeNull();
      expect(apiClient.apiRequest).toHaveBeenCalledTimes(1);

      const controller = new AbortController();
      controller.abort();
      (apiClient.apiRequest as jest.Mock).mockRejectedValueOnce(new Error('Aborted'));
      await expect(
        resolveLocation(10.7731, 106.7005, 'token-xyz', controller.signal),
      ).rejects.toThrow('Aborted');
    });
  });
});
