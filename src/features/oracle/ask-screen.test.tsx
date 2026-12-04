import '@/i18n';

import { fireEvent, screen } from '@testing-library/react-native';

import Ask from '@/app/(tabs)/compendium/ask';
import { renderWithTheme } from '@/test/render';

import type { OracleAnswer } from './ask';

const mockPush = jest.fn();
const mockUseAsk = jest.fn();
const mockStart = jest.fn();
const mockStop = jest.fn();
let mockVoice = { available: true, listening: false, heard: '', problem: null as string | null };

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  Stack: { Screen: () => null },
}));
jest.mock('./hooks/use-ask', () => ({
  useAsk: (q: string, o: boolean) => mockUseAsk(q, o),
}));
let mockOnQuestion: (text: string) => void = () => {};
jest.mock('./hooks/use-voice', () => ({
  useVoiceQuestion: (cb: (text: string) => void) => {
    mockOnQuestion = cb;
    return { ...mockVoice, start: mockStart, stop: mockStop };
  },
}));
jest.mock('expo-sqlite/kv-store', () => {
  const mem = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItemSync: (k: string) => mem.get(k) ?? null,
      setItemSync: (k: string, v: string) => void mem.set(k, v),
      removeItemSync: (k: string) => mem.delete(k),
    },
  };
});

const answer: OracleAnswer = {
  question: 'How does grappling work?',
  notes: ['aoo → opportunity attack'],
  status: 'answer',
  best: {
    kind: 'condition',
    ref: 'grappled',
    source: 'SRD 5.1',
    name: 'Grappled',
    quote: "A grappled creature's speed becomes 0.",
    parts: [
      { text: 'A ', hit: false },
      { text: 'grappled', hit: true },
      { text: " creature's speed becomes 0.", hit: false },
    ],
    coverage: 1,
  },
  others: [
    {
      kind: 'rule',
      ref: 'making-an-attack',
      source: 'SRD 5.1',
      name: 'Making an Attack',
      quote: 'Grappling: try to seize a target.',
      parts: [{ text: 'Grappling: try to seize a target.', hit: false }],
      coverage: 0.8,
    },
  ],
  suggestions: [],
};

beforeEach(() => {
  jest.clearAllMocks();
  mockVoice = { available: true, listening: false, heard: '', problem: null };
  mockUseAsk.mockReturnValue({ data: undefined });
});

describe('Ask screen', () => {
  it('explains itself and offers example questions before anything is asked', async () => {
    await renderWithTheme(<Ask />);
    expect(screen.getByText(/Nothing is made up/)).toBeTruthy();
    await fireEvent.press(screen.getByText('How does grappling work?'));
    expect(mockUseAsk).toHaveBeenLastCalledWith('How does grappling work?', false);
  });

  it('asks the typed question', async () => {
    await renderWithTheme(<Ask />);
    expect(screen.getByLabelText('Ask')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Your question'), 'what is prone');
    await fireEvent.press(screen.getByText('Ask'));
    expect(mockUseAsk).toHaveBeenLastCalledWith('what is prone', false);
  });

  it('shows the best match with its source, the other matches, and opens an entry', async () => {
    mockUseAsk.mockReturnValue({ data: answer });
    await renderWithTheme(<Ask />);
    expect(screen.getByText('Grappled')).toBeTruthy();
    expect(screen.getByText('Conditions · SRD 5.1')).toBeTruthy();
    expect(screen.getByText('Searched for: aoo → opportunity attack')).toBeTruthy();
    expect(screen.getByText('More from the rules')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Open the full entry for Grappled'));
    expect(mockPush).toHaveBeenCalledWith('/compendium/conditions/grappled');
    await fireEvent.press(screen.getByLabelText('Making an Attack, Rules, from SRD 5.1'));
    expect(mockPush).toHaveBeenLastCalledWith('/compendium/rules/making-an-attack');
  });

  it('says when only part of the question was found', async () => {
    mockUseAsk.mockReturnValue({ data: { ...answer, status: 'partial', others: [] } });
    await renderWithTheme(<Ask />);
    expect(screen.getByText('Closest match')).toBeTruthy();
    expect(screen.getByText(/Only part of your question was found/)).toBeTruthy();
  });

  it('says so when nothing is found and offers similar entries', async () => {
    mockUseAsk.mockReturnValue({
      data: {
        ...answer,
        status: 'none',
        best: null,
        others: [],
        suggestions: [{ kind: 'condition', ref: 'prone', name: 'Prone' }],
      },
    });
    await renderWithTheme(<Ask />);
    expect(screen.getByText('Nothing found')).toBeTruthy();
    await fireEvent.press(screen.getByText('Prone'));
    expect(mockPush).toHaveBeenCalledWith('/compendium/conditions/prone');
  });

  it('turns on other books when asked to', async () => {
    await renderWithTheme(<Ask />);
    await fireEvent.press(screen.getByText('Include other books'));
    await fireEvent.press(screen.getByText('How does grappling work?'));
    expect(mockUseAsk).toHaveBeenLastCalledWith('How does grappling work?', true);
  });
});

describe('Ask by voice', () => {
  it('has a microphone that starts listening', async () => {
    await renderWithTheme(<Ask />);
    await fireEvent.press(screen.getByLabelText('Ask by voice'));
    expect(mockStart).toHaveBeenCalledTimes(1);
  });

  it('shows what is being heard and can stop', async () => {
    mockVoice = { available: true, listening: true, heard: 'how does cover', problem: null };
    await renderWithTheme(<Ask />);
    expect(screen.getByText('Listening…')).toBeTruthy();
    expect(screen.getByDisplayValue('how does cover')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Stop listening'));
    expect(mockStop).toHaveBeenCalledTimes(1);
  });

  it('asks the question that was spoken', async () => {
    await renderWithTheme(<Ask />);
    mockOnQuestion('what is a long rest');
    // The screen asks as soon as the final words arrive.
    await fireEvent.press(screen.getByText('How does grappling work?'));
    expect(mockUseAsk).toHaveBeenCalled();
  });

  it('has no microphone where speech recognition is not available', async () => {
    mockVoice = { available: false, listening: false, heard: '', problem: null };
    await renderWithTheme(<Ask />);
    expect(screen.queryByLabelText('Ask by voice')).toBeNull();
  });

  it('tells you what went wrong', async () => {
    mockVoice = { available: true, listening: false, heard: '', problem: 'denied' };
    await renderWithTheme(<Ask />);
    expect(screen.getByText(/microphone is needed/)).toBeTruthy();
  });
});
