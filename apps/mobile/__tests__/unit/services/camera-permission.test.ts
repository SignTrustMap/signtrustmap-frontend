import { Alert, PermissionsAndroid, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

import { ensureCameraPermission } from '@/services/camera-permission';

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
}));

describe('ensureCameraPermission', () => {
  const originalOS = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
  });

  it('returns false on Android DENIED without double-prompting ImagePicker or showing a custom Alert so retry prompts directly', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    const checkSpy = jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
    const requestSpy = jest
      .spyOn(PermissionsAndroid, 'request')
      .mockResolvedValueOnce(PermissionsAndroid.RESULTS.DENIED)
      .mockResolvedValueOnce(PermissionsAndroid.RESULTS.GRANTED);
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

    const firstAttempt = await ensureCameraPermission();
    expect(firstAttempt).toBe(false);
    expect(ImagePicker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
    expect(alertSpy).not.toHaveBeenCalled();

    const secondAttempt = await ensureCameraPermission();
    expect(secondAttempt).toBe(true);
    expect(requestSpy).toHaveBeenCalledTimes(2);
    expect(alertSpy).not.toHaveBeenCalled();

    checkSpy.mockRestore();
    requestSpy.mockRestore();
    alertSpy.mockRestore();
  });

  it('prompts directly via PermissionsAndroid without custom Alert even after NEVER_ASK_AGAIN', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    const checkSpy = jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
    const requestSpy = jest
      .spyOn(PermissionsAndroid, 'request')
      .mockResolvedValue(PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN);
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

    const granted = await ensureCameraPermission();
    expect(granted).toBe(false);
    expect(requestSpy).toHaveBeenCalledWith(PermissionsAndroid.PERMISSIONS.CAMERA);
    expect(alertSpy).not.toHaveBeenCalled();

    checkSpy.mockRestore();
    requestSpy.mockRestore();
    alertSpy.mockRestore();
  });

  it('prompts directly via ImagePicker on iOS without custom Alert', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

    (ImagePicker.requestCameraPermissionsAsync as jest.Mock)
      .mockResolvedValueOnce({ granted: false, status: 'denied' })
      .mockResolvedValueOnce({ granted: true, status: 'granted' });

    expect(await ensureCameraPermission()).toBe(false);
    expect(await ensureCameraPermission()).toBe(true);
    expect(ImagePicker.requestCameraPermissionsAsync).toHaveBeenCalledTimes(2);
    expect(alertSpy).not.toHaveBeenCalled();

    alertSpy.mockRestore();
  });
});
