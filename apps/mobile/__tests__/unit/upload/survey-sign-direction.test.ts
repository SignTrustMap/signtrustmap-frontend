import {
  formatNoteWithDirection,
  getCardinalDirectionLabel,
} from '@/feature/upload/pages/survey-record-details-screen';
import {
  cardinalDirectionToDegrees,
  degreesToCardinalDirection,
  extractDirectionFromNote,
  stripDirectionTagFromNote,
} from '@/feature/upload/utils/survey-record-details.utils';
import {
  findSuggestedRoadBearing,
  flipBearing180,
  getRoadAxisOptions,
  normalizeBearingDegrees,
  normalizeCardinalDirection,
  resolveSignHeadingDegrees,
  smallestAngleDiffDegrees,
} from '@/utils/cardinal-direction';

describe('Sign Direction (Hướng biển báo) Utilities', () => {
  describe('getCardinalDirectionLabel', () => {
    it('returns correct cardinal direction labels across 360 degrees', () => {
      expect(getCardinalDirectionLabel(0)).toBe('Bắc');
      expect(getCardinalDirectionLabel(360)).toBe('Bắc');
      expect(getCardinalDirectionLabel(15)).toBe('Bắc');
      expect(getCardinalDirectionLabel(350)).toBe('Bắc');

      expect(getCardinalDirectionLabel(45)).toBe('Đông Bắc');
      expect(getCardinalDirectionLabel(90)).toBe('Đông');
      expect(getCardinalDirectionLabel(135)).toBe('Đông Nam');
      expect(getCardinalDirectionLabel(180)).toBe('Nam');
      expect(getCardinalDirectionLabel(225)).toBe('Tây Nam');
      expect(getCardinalDirectionLabel(270)).toBe('Tây');
      expect(getCardinalDirectionLabel(315)).toBe('Tây Bắc');
    });

    it('handles negative or overflow degrees gracefully', () => {
      expect(getCardinalDirectionLabel(-90)).toBe('Tây');
      expect(getCardinalDirectionLabel(450)).toBe('Đông');
    });

    it('returns "Chưa chọn" when direction is undefined or null', () => {
      expect(getCardinalDirectionLabel(undefined)).toBe('Chưa chọn');
      expect(getCardinalDirectionLabel(null as any)).toBe('Chưa chọn');
      expect(getCardinalDirectionLabel(NaN)).toBe('Chưa chọn');
    });
  });

  describe('formatNoteWithDirection', () => {
    it('returns note as-is without tag when direction is undefined or null', () => {
      expect(formatNoteWithDirection('Biển báo', undefined)).toBe('Biển báo');
      expect(formatNoteWithDirection('Biển báo', null as any)).toBe('Biển báo');
    });

    it('strips existing direction tag when direction is undefined', () => {
      expect(formatNoteWithDirection('Biển báo\n[TrafficDirection: 45°]', undefined)).toBe('Biển báo');
      expect(formatNoteWithDirection('[TrafficDirection: 45°]', undefined)).toBe('');
    });

    it('appends [TrafficDirection: <deg>°] to an empty note', () => {
      const result = formatNoteWithDirection('', 90);
      expect(result).toBe('[TrafficDirection: 90°]');
    });

    it('appends [TrafficDirection: <deg>°] to existing note with newline', () => {
      const result = formatNoteWithDirection('Biển báo cấm dừng đỗ', 180);
      expect(result).toBe('Biển báo cấm dừng đỗ\n[TrafficDirection: 180°]');
    });

    it('replaces existing direction tag if already present', () => {
      const initial = 'Biển báo\n[TrafficDirection: 45°]';
      const updated = formatNoteWithDirection(initial, 270);
      expect(updated).toBe('Biển báo\n[TrafficDirection: 270°]');
    });

    it('replaces legacy heading tags if present', () => {
      const initial = 'Biển báo\n[Heading: 100°]';
      const updated = formatNoteWithDirection(initial, 0);
      expect(updated).toBe('Biển báo\n[TrafficDirection: 0°]');
    });
  });

  describe('cardinal direction conversion & note parsing', () => {
    it('maps degrees to 8 canonical cardinal directions matching backend sectors', () => {
      expect(degreesToCardinalDirection(0)).toBe('N');
      expect(degreesToCardinalDirection(350)).toBe('N');
      expect(degreesToCardinalDirection(45)).toBe('NE');
      expect(degreesToCardinalDirection(90)).toBe('E');
      expect(degreesToCardinalDirection(135)).toBe('SE');
      expect(degreesToCardinalDirection(180)).toBe('S');
      expect(degreesToCardinalDirection(225)).toBe('SW');
      expect(degreesToCardinalDirection(-90)).toBe('W');
      expect(degreesToCardinalDirection(315)).toBe('NW');
      expect(degreesToCardinalDirection(undefined)).toBeUndefined();
    });

    it('normalizes cardinal codes and maps back to degrees', () => {
      expect(normalizeCardinalDirection(' ne ')).toBe('NE');
      expect(normalizeCardinalDirection('INVALID')).toBeNull();
      expect(cardinalDirectionToDegrees('SW')).toBe(225);
      expect(cardinalDirectionToDegrees('INVALID')).toBeUndefined();
      expect(resolveSignHeadingDegrees(null, 'E')).toBe(90);
      expect(resolveSignHeadingDegrees(275, 'N')).toBe(275);
    });

    it('extracts and strips legacy direction tags from notes', () => {
      expect(extractDirectionFromNote('Ghi chú\n[TrafficDirection: 135°]')).toBe(135);
      expect(extractDirectionFromNote('Không có tag')).toBeUndefined();
      expect(stripDirectionTagFromNote('Ghi chú\n[TrafficDirection: 135°]')).toBe('Ghi chú');
    });
  });

  describe('road axis bearing helpers', () => {
    it('normalizes bearings, computes shortest angular diff, and flips 180 degrees', () => {
      expect(normalizeBearingDegrees(360)).toBe(0);
      expect(normalizeBearingDegrees(-45)).toBe(315);
      expect(normalizeBearingDegrees(undefined)).toBeUndefined();
      expect(smallestAngleDiffDegrees(350, 10)).toBe(20);
      expect(smallestAngleDiffDegrees(42, 222)).toBe(180);
      expect(flipBearing180(42)).toBe(222);
      expect(flipBearing180(222)).toBe(42);
    });

    it('extracts nearbyRoadAxes or synthesizes from roadAxisBearings / roadBearingDegrees', () => {
      expect(
        getRoadAxisOptions({
          roadName: 'Đường Võ Văn Ngân',
          roadBearingDegrees: 42,
          roadAxisBearings: [42, 222],
          nearbyRoadAxes: [
            {
              roadName: 'Đường Võ Văn Ngân',
              highway: 'primary',
              bearingDegrees: 42,
              oppositeBearingDegrees: 222,
              distanceMeters: 4.2,
            },
            {
              roadName: 'Đường Đặng Văn Bi',
              highway: 'secondary',
              bearingDegrees: 132,
              oppositeBearingDegrees: 312,
              distanceMeters: 14.6,
            },
          ],
        }),
      ).toHaveLength(2);

      expect(
        getRoadAxisOptions({
          roadName: 'Đường Lê Lợi',
          roadBearingDegrees: 90,
          roadAxisBearings: [90, 270],
        }),
      ).toEqual([
        {
          roadName: 'Đường Lê Lợi',
          highway: null,
          bearingDegrees: 90,
          oppositeBearingDegrees: 270,
          distanceMeters: 0,
        },
      ]);

      expect(
        getRoadAxisOptions({
          roadName: 'Đường Nguyễn Huệ',
          roadBearingDegrees: 15,
        }),
      ).toEqual([
        {
          roadName: 'Đường Nguyễn Huệ',
          highway: null,
          bearingDegrees: 15,
          oppositeBearingDegrees: 195,
          distanceMeters: 0,
        },
      ]);

      expect(getRoadAxisOptions({ roadName: 'Xa lộ', roadBearingDegrees: null })).toEqual([]);
    });

    it('suggests the closest road direction for a raw EXIF heading within threshold', () => {
      const axes = getRoadAxisOptions({
        roadName: 'Đường Võ Văn Ngân',
        nearbyRoadAxes: [
          {
            roadName: 'Đường Võ Văn Ngân',
            highway: 'primary',
            bearingDegrees: 42,
            oppositeBearingDegrees: 222,
            distanceMeters: 5,
          },
        ],
      });

      expect(findSuggestedRoadBearing(55, axes)).toBe(42);
      expect(findSuggestedRoadBearing(205, axes)).toBe(222);
      expect(findSuggestedRoadBearing(132, axes, 60)).toBeUndefined();
    });
  });
});
