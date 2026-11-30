import { describe, test, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { TagInput } from './TagInput';

// Suggestions come from the API; keep the network out of component tests.
vi.mock('../api', () => ({ api: vi.fn(async () => ({ tags: [] })) }));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const setup = (value = []) => {
  const onChange = vi.fn();
  render(<TagInput value={value} onChange={onChange} />);
  return { onChange, input: screen.getByLabelText('Tags') };
};

describe('<TagInput>', () => {
  test('Enter adds a normalised tag (trimmed, lower-case, single spaces)', () => {
    const { onChange, input } = setup();
    fireEvent.change(input, { target: { value: '  Sci   FI ' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith(['sci fi']);
  });

  test('comma also commits the tag', () => {
    const { onChange, input } = setup(['classic']);
    fireEvent.change(input, { target: { value: 'Russian' } });
    fireEvent.keyDown(input, { key: ',' });
    expect(onChange).toHaveBeenCalledWith(['classic', 'russian']);
  });

  test('duplicates and over-long tags are ignored', () => {
    const { onChange, input } = setup(['classic']);
    fireEvent.change(input, { target: { value: 'CLASSIC' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.change(input, { target: { value: 'x'.repeat(41) } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).not.toHaveBeenCalled();
  });

  test('Backspace on an empty draft removes the last tag', () => {
    const { onChange, input } = setup(['a', 'b']);
    fireEvent.keyDown(input, { key: 'Backspace' });
    expect(onChange).toHaveBeenCalledWith(['a']);
  });

  test('each tag has an accessible remove button', () => {
    const { onChange } = setup(['a', 'b']);
    fireEvent.click(screen.getByLabelText('Remove tag a'));
    expect(onChange).toHaveBeenCalledWith(['b']);
  });
});
