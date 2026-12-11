import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import Results from '../components/Results';

beforeEach(() => {
  localStorage.clear();
});

describe('Results component', () => {
  it('renders score and percentage', () => {
    const errors = [
      { wrong: 'Газовая улица', correct: 'Кронверкский проспект', isCorrect: false },
      { wrong: 'Петрозаводская улица', correct: 'улица Мира', isCorrect: false },
    ];
    const { container } = render(<Results score={3} total={5} errors={errors} onRestart={vi.fn()} />);

    expect(container.textContent).toContain('3');
    expect(container.textContent).toContain('правильных ответов из');
    expect(container.textContent).toContain('60%');
  });

  it('renders error list with wrong → correct arrows', () => {
    const errors = [
      { wrong: 'Газовая улица', correct: 'Кронверкский проспект', isCorrect: false },
      { wrong: 'Петрозаводская улица', correct: 'улица Мира', isCorrect: false },
    ];
    render(<Results score={3} total={5} errors={errors} onRestart={vi.fn()} />);

    expect(screen.getByText('ОШИБКИ')).toBeVisible();

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);

    // First item: wrong → correct
    expect(items[0].textContent).toContain('Газовая улица');
    expect(items[0].textContent).toContain('→');
    expect(items[0].textContent).toContain('Кронверкский проспект');

    // Second item
    expect(items[1].textContent).toContain('Петрозаводская улица');
    expect(items[1].textContent).toContain('→');
    expect(items[1].textContent).toContain('улица Мира');
  });

  it('renders "Все правильно!" when no errors', () => {
    render(<Results score={5} total={5} errors={[]} onRestart={vi.fn()} />);

    expect(screen.getByText('Все правильно!')).toBeVisible();
    // Errors section should NOT appear
    expect(screen.queryByText('ОШИБКИ')).not.toBeInTheDocument();
  });
});
