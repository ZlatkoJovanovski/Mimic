import { act, renderHook } from '@testing-library/react-native';

import { useVoiceQuestion } from './hooks/use-voice';

type Handler = (e: unknown) => void;
const handlers: Record<string, Handler> = {};
const remove = jest.fn();
const fake = {
  addListener: (name: string, fn: Handler) => {
    handlers[name] = fn;
    return { remove };
  },
  requestPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  supportsOnDeviceRecognition: jest.fn().mockReturnValue(true),
  start: jest.fn(),
  stop: jest.fn(),
};
let mockSpeech: typeof fake | null = fake;
jest.mock('./speech', () => ({
  loadSpeech: () => mockSpeech,
  RULES_VOCABULARY: ['grappled'],
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockSpeech = fake;
  fake.requestPermissionsAsync.mockResolvedValue({ granted: true });
});

describe('useVoiceQuestion', () => {
  it('is not available without the speech module', async () => {
    mockSpeech = null;
    const { result } = await renderHook(() => useVoiceQuestion(jest.fn()));
    expect(result.current.available).toBe(false);
    await act(async () => result.current.start());
    expect(fake.start).not.toHaveBeenCalled();
  });

  it('listens on the device when it can, with the rules words as hints', async () => {
    const { result } = await renderHook(() => useVoiceQuestion(jest.fn()));
    await act(async () => result.current.start());
    expect(fake.start).toHaveBeenCalledWith(
      expect.objectContaining({
        lang: 'en-US',
        interimResults: true,
        requiresOnDeviceRecognition: true,
        contextualStrings: ['grappled'],
      }),
    );
  });

  it('shows the words as they are heard and gives the final question once', async () => {
    const onQuestion = jest.fn();
    const { result } = await renderHook(() => useVoiceQuestion(onQuestion));
    await act(async () => handlers.start!({}));
    expect(result.current.listening).toBe(true);
    await act(async () =>
      handlers.result!({ isFinal: false, results: [{ transcript: 'how does' }] }),
    );
    expect(result.current.heard).toBe('how does');
    expect(onQuestion).not.toHaveBeenCalled();
    await act(async () =>
      handlers.result!({ isFinal: true, results: [{ transcript: ' how does cover work ' }] }),
    );
    expect(onQuestion).toHaveBeenCalledTimes(1);
    expect(onQuestion).toHaveBeenCalledWith('how does cover work');
    await act(async () => handlers.end!({}));
    expect(result.current.listening).toBe(false);
  });

  it('reports a refused microphone permission without starting', async () => {
    fake.requestPermissionsAsync.mockResolvedValue({ granted: false });
    const { result } = await renderHook(() => useVoiceQuestion(jest.fn()));
    await act(async () => result.current.start());
    expect(result.current.problem).toBe('denied');
    expect(fake.start).not.toHaveBeenCalled();
  });

  it('names the problem when recognition fails', async () => {
    const { result } = await renderHook(() => useVoiceQuestion(jest.fn()));
    await act(async () => handlers.error!({ error: 'no-speech' }));
    expect(result.current.problem).toBe('no-speech');
    await act(async () => handlers.error!({ error: 'network' }));
    expect(result.current.problem).toBe('failed');
  });

  it('lets go of the listeners when it goes away', async () => {
    const { unmount } = await renderHook(() => useVoiceQuestion(jest.fn()));
    await unmount();
    expect(remove).toHaveBeenCalledTimes(4);
  });
});
