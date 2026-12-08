import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

jest.mock('@expo/vector-icons', () => {
  const ReactActual = require('react');
  const { View } = require('react-native');
  return {
    MaterialCommunityIcons: (props: any) =>
      ReactActual.createElement(View, { testID: `icon-${props.name}`, ...props }),
  };
});

jest.mock('@/feature/navigation/components/navigation-map-view', () => {
  const ReactActual = require('react');
  const { View } = require('react-native');
  return {
    NavigationMapView: (props: any) =>
      ReactActual.createElement(View, { testID: 'mock-navigation-map-view', ...props }),
  };
});

jest.mock('@/hooks/use-theme', () => ({
  useTheme: () => ({
    background: '#FFFFFF',
    backgroundElement: '#F8FAFC',
    backgroundSelected: '#EFF6FF',
    border: '#E2E8F0',
    primary: '#0284C7',
    onPrimary: '#FFFFFF',
    placeholder: '#94A3B8',
    surface: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#475569',
  }),
}));

import {
  resolveReviewSignDirection,
  SignDirectionPreviewModal,
} from '@/feature/review/components/sign-direction-preview-modal';

describe('resolveReviewSignDirection', () => {
  it('resolves direction from candidateDetails.locationContext first', () => {
    expect(
      resolveReviewSignDirection({
        candidateDetails: {
          locationContext: {
            direction: 90,
            cardinalDirection: 'E',
          },
        },
        claim: { trafficDirection: 180, cardinalDirection: 'S' },
      }),
    ).toEqual({
      directionDegrees: 90,
      cardinalDirection: 'E',
    });
  });

  it('falls back to active claim, rawCandidate, or legacy note tag', () => {
    expect(
      resolveReviewSignDirection({
        claim: { trafficDirection: 225, cardinalDirection: 'SW' },
      }),
    ).toEqual({
      directionDegrees: 225,
      cardinalDirection: 'SW',
    });

    expect(
      resolveReviewSignDirection({
        rawCandidate: {
          submission: { cardinalDirection: 'NW' },
        },
      }),
    ).toEqual({
      directionDegrees: 315,
      cardinalDirection: 'NW',
    });

    expect(
      resolveReviewSignDirection({
        candidateDetails: {
          submission: { note: 'Biển cấm\n[TrafficDirection: 135°]' },
        },
      }),
    ).toEqual({
      directionDegrees: 135,
      cardinalDirection: 'SE',
    });
  });

  it('returns undefined degrees when no direction is available', () => {
    expect(resolveReviewSignDirection({})).toEqual({
      directionDegrees: undefined,
      cardinalDirection: null,
    });
  });
});

describe('SignDirectionPreviewModal', () => {
  it('returns null when visible is false', async () => {
    const screen = await render(
      <SignDirectionPreviewModal onClose={jest.fn()} visible={false} />,
    );
    expect(screen.queryByTestId('sign-direction-modal')).toBeNull();
  });

  it('renders mini map with surveyor direction arrow and badge, and handles close', async () => {
    const onClose = jest.fn();
    const screen = await render(
      <SignDirectionPreviewModal
        cardinalDirection="E"
        directionDegrees={90}
        latitude={10.7769}
        locationLabel="Đường Lê Lợi, Quận 1"
        longitude={106.7009}
        onClose={onClose}
        signTitle="Cấm đi ngược chiều (P.102)"
        visible={true}
      />,
    );

    expect(screen.getByTestId('sign-direction-modal')).toBeTruthy();
    expect(screen.getByTestId('sign-direction-summary-text').props.children).toBe(
      '90° (Đông · E)',
    );
    expect(screen.getByText('90° Đông')).toBeTruthy();
    expect(screen.getByText('Đường Lê Lợi, Quận 1')).toBeTruthy();

    const mapNode = screen.getByTestId('mock-navigation-map-view');
    expect(mapNode.props.focusCoordinate).toEqual([106.7009, 10.7769]);
    expect(mapNode.props.interactive).toBe(false);
    expect(mapNode.props.showFocusPin).toBe(false);

    const cone = screen.getByTestId('review-direction-arrow-cone');
    expect(cone.props.style).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ transform: [{ rotate: '90deg' }] }),
      ]),
    );

    await fireEvent.press(screen.getByTestId('close-sign-direction-modal-button'));
    expect(onClose).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByTestId('close-sign-direction-modal-icon'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('renders fallback notice when direction is missing but coordinates exist', async () => {
    const screen = await render(
      <SignDirectionPreviewModal
        latitude={10.7769}
        longitude={106.7009}
        onClose={jest.fn()}
        visible={true}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('sign-direction-summary-text').props.children).toBe(
        'Surveyor chưa chọn hướng biển báo',
      );
    });
    expect(screen.queryByTestId('review-direction-arrow-cone')).toBeNull();
    expect(screen.getByTestId('mock-navigation-map-view').props.showFocusPin).toBe(true);
  });

  it('renders empty GPS state when coordinates are missing', async () => {
    const screen = await render(
      <SignDirectionPreviewModal
        directionDegrees={180}
        onClose={jest.fn()}
        visible={true}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('sign-direction-no-coords')).toBeTruthy();
    });
    expect(screen.queryByTestId('mock-navigation-map-view')).toBeNull();
  });
});
