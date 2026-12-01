import * as Speech from 'expo-speech';
import { speechService } from '@/services/speech';

// Mock expo-speech
jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(),
  isSpeakingAsync: jest.fn(),
}));

describe('SpeechService', () => {
  beforeEach(() => {
    speechService.stop();
    jest.clearAllMocks();
    // Reset to default enabled state before each test
    speechService.setEnabled(true);
  });

  describe('isEnabled and setEnabled', () => {
    it('returns true by default', () => {
      expect(speechService.isEnabled()).toBe(true);
    });

    it('disables speech service and stops any ongoing speech', () => {
      speechService.setEnabled(false);
      expect(speechService.isEnabled()).toBe(false);
      expect(Speech.stop).toHaveBeenCalled();
    });

    it('enables speech service without calling stop', () => {
      speechService.setEnabled(false);
      jest.clearAllMocks();

      speechService.setEnabled(true);
      expect(speechService.isEnabled()).toBe(true);
      expect(Speech.stop).not.toHaveBeenCalled();
    });

    it('safely catches error when Speech.stop throws in setEnabled(false)', () => {
      (Speech.stop as jest.Mock).mockImplementationOnce(() => {
        throw new Error('Stop failure');
      });

      expect(() => speechService.setEnabled(false)).not.toThrow();
      expect(speechService.isEnabled()).toBe(false);
    });
  });

  describe('speak', () => {
    it('does nothing when speech service is disabled', () => {
      speechService.setEnabled(false);
      jest.clearAllMocks();

      speechService.speak('Biển báo nguy hiểm phía trước');
      expect(Speech.stop).not.toHaveBeenCalled();
      expect(Speech.speak).not.toHaveBeenCalled();
    });

    it('speaks text with default options when enabled', () => {
      speechService.speak('Đi thẳng 500 mét');

      expect(Speech.stop).not.toHaveBeenCalled();
      expect(Speech.speak).toHaveBeenCalledWith(
        'Đi thẳng 500 mét',
        expect.objectContaining({
          pitch: 1.0,
          rate: 0.95,
          language: undefined,
        })
      );
    });

    it('speaks text with custom options (language, pitch, rate, onDone)', () => {
      const mockOnDone = jest.fn();
      speechService.speak('Rẽ phải vào đường Lê Lợi', {
        language: 'vi-VN',
        pitch: 1.2,
        rate: 0.85,
        onDone: mockOnDone,
      });

      expect(Speech.speak).toHaveBeenCalledWith(
        'Rẽ phải vào đường Lê Lợi',
        expect.objectContaining({
          language: 'vi-VN',
          pitch: 1.2,
          rate: 0.85,
          onDone: expect.any(Function),
        })
      );

      const firstCallArgs = (Speech.speak as jest.Mock).mock.calls[0];
      firstCallArgs[1].onDone();
      expect(mockOnDone).toHaveBeenCalledTimes(1);
    });

    it('queues subsequent utterances and plays them sequentially after previous finishes', () => {
      const onDoneFirst = jest.fn();
      const onDoneSecond = jest.fn();

      speechService.speak('Phía trước có Biển cấm rẽ trái', {
        language: 'vi-VN',
        onDone: onDoneFirst,
      });
      speechService.speak('Phía trước có Biển giới hạn tốc độ', {
        language: 'vi-VN',
        onDone: onDoneSecond,
      });

      // Second utterance must wait in queue without stopping the first
      expect(Speech.stop).not.toHaveBeenCalled();
      expect(Speech.speak).toHaveBeenCalledTimes(1);
      expect(Speech.speak).toHaveBeenCalledWith(
        'Phía trước có Biển cấm rẽ trái',
        expect.any(Object),
      );

      // Complete first utterance -> triggers second automatically
      (Speech.speak as jest.Mock).mock.calls[0][1].onDone();
      expect(onDoneFirst).toHaveBeenCalledTimes(1);
      expect(Speech.speak).toHaveBeenCalledTimes(2);
      expect(Speech.speak).toHaveBeenLastCalledWith(
        'Phía trước có Biển giới hạn tốc độ',
        expect.any(Object),
      );

      // Complete second utterance
      (Speech.speak as jest.Mock).mock.calls[1][1].onDone();
      expect(onDoneSecond).toHaveBeenCalledTimes(1);
    });

    it('ignores duplicate utterances while the same text is currently speaking or queued', () => {
      speechService.speak('Phía trước có Biển cấm dừng');
      speechService.speak('Phía trước có Biển cấm dừng');
      speechService.speak('Phía trước có Biển cấm rẽ phải');
      speechService.speak('Phía trước có Biển cấm rẽ phải');

      expect(Speech.speak).toHaveBeenCalledTimes(1);

      // Finish first -> plays second, ignores duplicate of second, queue now empty
      (Speech.speak as jest.Mock).mock.calls[0][1].onDone();
      expect(Speech.speak).toHaveBeenCalledTimes(2);
      expect(Speech.speak).toHaveBeenLastCalledWith(
        'Phía trước có Biển cấm rẽ phải',
        expect.any(Object),
      );

      (Speech.speak as jest.Mock).mock.calls[1][1].onDone();
      expect(Speech.speak).toHaveBeenCalledTimes(2);
    });

    it('clears queued utterances on stop and ignores stale callbacks', () => {
      speechService.speak('Biển 1');
      speechService.speak('Biển 2');

      const firstOnDone = (Speech.speak as jest.Mock).mock.calls[0][1].onDone;
      speechService.stop();

      // Stale onDone from stopped utterance must not start Biển 2
      firstOnDone();
      expect(Speech.speak).toHaveBeenCalledTimes(1);
    });

    it('handles speech error and triggers fallback voice when language was provided', () => {
      const mockOnError = jest.fn();
      const mockOnDone = jest.fn();

      speechService.speak('Chú ý đường cong nguy hiểm', {
        language: 'vi-VN',
        pitch: 1.1,
        rate: 0.9,
        onDone: mockOnDone,
        onError: mockOnError,
      });

      // Extract the onError handler passed to the first Speech.speak call
      const firstCallArgs = (Speech.speak as jest.Mock).mock.calls[0];
      const internalOnError = firstCallArgs[1].onError;

      // Simulate first speak error
      const speechError = new Error('Language not supported on device');
      internalOnError(speechError);

      // Fallback assertion verifies second call avoids doomed language retry
      expect(Speech.speak).toHaveBeenCalledTimes(2);
      expect(Speech.speak).toHaveBeenLastCalledWith(
        'Chú ý đường cong nguy hiểm',
        expect.objectContaining({
          pitch: 1.1,
          rate: 0.9,
          onDone: expect.any(Function),
          onError: expect.any(Function),
        })
      );

      // Simulate fallback completion so queue advances
      const fallbackArgs = (Speech.speak as jest.Mock).mock.calls[1];
      fallbackArgs[1].onDone();
      expect(mockOnDone).toHaveBeenCalledTimes(1);

      // Subsequent call with the previously failed language immediately skips to default voice
      speechService.speak('Phía trước có Biển cấm rẽ', { language: 'vi-VN' });
      expect(Speech.speak).toHaveBeenLastCalledWith(
        'Phía trước có Biển cấm rẽ',
        expect.objectContaining({
          language: undefined,
        }),
      );
    });

    it('uses default pitch and rate in fallback when not provided', () => {
      speechService.speak('Thông báo mặc định', {
        language: 'en-US',
      });

      const firstCallArgs = (Speech.speak as jest.Mock).mock.calls[0];
      const internalOnError = firstCallArgs[1].onError;

      internalOnError(new Error('TTS failure'));

      expect(Speech.speak).toHaveBeenCalledTimes(2);
      expect(Speech.speak).toHaveBeenLastCalledWith(
        'Thông báo mặc định',
        expect.objectContaining({
          pitch: 1.0,
          rate: 0.95,
        })
      );
    });

    it('calls onError callback directly when error occurs without specific language', () => {
      const mockOnError = jest.fn();

      speechService.speak('Cảnh báo tốc độ', {
        onError: mockOnError,
      });

      const firstCallArgs = (Speech.speak as jest.Mock).mock.calls[0];
      const internalOnError = firstCallArgs[1].onError;

      const speechError = new Error('Generic TTS failure');
      internalOnError(speechError);

      expect(mockOnError).toHaveBeenCalledWith(speechError);
      // No fallback attempted when no language was set
      expect(Speech.speak).toHaveBeenCalledTimes(1);
    });

    it('does not throw when error occurs and no onError callback provided', () => {
      speechService.speak('Không có callback lỗi');

      const firstCallArgs = (Speech.speak as jest.Mock).mock.calls[0];
      const internalOnError = firstCallArgs[1].onError;

      expect(() => internalOnError(new Error('TTS failure'))).not.toThrow();
    });

    it('safely catches synchronous exception thrown by Speech.speak', () => {
      (Speech.speak as jest.Mock).mockImplementationOnce(() => {
        throw new Error('Immediate TTS crash');
      });

      expect(() => speechService.speak('Thông báo kiểm tra')).not.toThrow();
    });
  });

  describe('stop', () => {
    it('stops speech when called', () => {
      speechService.stop();
      expect(Speech.stop).toHaveBeenCalledTimes(1);
    });

    it('safely ignores exceptions thrown by Speech.stop', () => {
      (Speech.stop as jest.Mock).mockImplementationOnce(() => {
        throw new Error('Stop failed');
      });

      expect(() => speechService.stop()).not.toThrow();
    });
  });

  describe('isSpeaking', () => {
    it('returns true when engine is speaking', async () => {
      (Speech.isSpeakingAsync as jest.Mock).mockResolvedValueOnce(true);

      const result = await speechService.isSpeaking();
      expect(result).toBe(true);
      expect(Speech.isSpeakingAsync).toHaveBeenCalled();
    });

    it('returns false when engine is not speaking', async () => {
      (Speech.isSpeakingAsync as jest.Mock).mockResolvedValueOnce(false);

      const result = await speechService.isSpeaking();
      expect(result).toBe(false);
    });

    it('returns false safely when Speech.isSpeakingAsync rejects', async () => {
      (Speech.isSpeakingAsync as jest.Mock).mockRejectedValueOnce(
        new Error('TTS engine query error')
      );

      const result = await speechService.isSpeaking();
      expect(result).toBe(false);
    });
  });
});
