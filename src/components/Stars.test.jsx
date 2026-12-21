import { describe, test, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { Stars, StarInput, formatRating } from './Stars';

afterEach(cleanup);

describe('formatRating', () => {
  test.each([
    [5, '★★★★★'],
    [3.5, '★★★½'],
    [0.5, '½'],
  ])('%s → %s', (value, text) => expect(formatRating(value)).toBe(text));
});

describe('<Stars>', () => {
  test('always draws five stars and labels the value for screen readers', () => {
    const { container } = render(<Stars value={2.5} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('2.5 out of 5 stars');
    expect(container.querySelectorAll('svg')).toHaveLength(5);
    // two full stars, one half
    expect(container.querySelectorAll('.star__full')).toHaveLength(3);
  });

  test('compact mode hides trailing empty stars', () => {
    const { container } = render(<Stars value={2.5} compact />);
    expect(container.querySelectorAll('svg')).toHaveLength(3);
  });
});

describe('<StarInput>', () => {
  test('clicking the left half of a star picks a half rating', () => {
    const onChange = vi.fn();
    render(<StarInput value={null} onChange={onChange} />);
    fireEvent.click(screen.getByLabelText('3.5 stars'));
    expect(onChange).toHaveBeenCalledWith(3.5);
  });

  test('clicking the current value again clears it', () => {
    const onChange = vi.fn();
    render(<StarInput value={4} onChange={onChange} />);
    fireEvent.click(screen.getByLabelText('4 stars'));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  test('arrow keys move in half-star steps and stop at the ends', () => {
    const onChange = vi.fn();
    const { rerender } = render(<StarInput value={5} onChange={onChange} />);
    const slider = screen.getByRole('slider');
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith(5);
    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith(4.5);

    rerender(<StarInput value={0.5} onChange={onChange} />);
    fireEvent.keyDown(slider, { key: 'ArrowDown' });
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  test('exposes the value as an accessible slider', () => {
    render(<StarInput value={3} onChange={() => {}} />);
    const slider = screen.getByRole('slider');
    expect(slider.getAttribute('aria-valuenow')).toBe('3');
    expect(slider.getAttribute('aria-valuetext')).toBe('3 stars');
  });
});
