import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MathText } from '@/components/exams/MathText';

describe('Phase 5 MathText KaTeX Renderer', () => {
  it('renders plain text and KaTeX inline formulas cleanly', () => {
    const { container } = render(<MathText text="Solve $x^2 + 2x + 1 = 0$ for $x$." />);
    expect(container.textContent).toContain('Solve');
    expect(container.querySelector('.katex')).toBeTruthy();
  });
});
