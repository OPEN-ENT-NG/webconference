import { render, renderHook, screen } from '@testing-library/react';
import { useRef } from 'react';
import { useInnerFieldAttributes } from './useInnerFieldAttributes';

const Field = ({ isShown, error }: { isShown: boolean; error?: string }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  useInnerFieldAttributes(containerRef, 'input', {
    'aria-label': 'Nom',
    'aria-invalid': error ? 'true' : undefined,
  });

  return <div ref={containerRef}>{isShown && <input />}</div>;
};

describe('useInnerFieldAttributes', () => {
  test('sets the attributes on the field rendered later in the container', async () => {
    const { rerender } = render(<Field isShown={false} />);

    rerender(<Field isShown />);

    expect(await screen.findByRole('textbox', { name: 'Nom' })).toBeVisible();
  });

  test('takes away an attribute whose value is no longer defined', async () => {
    const { rerender } = render(<Field isShown error="Saisissez un nom." />);
    const field = await screen.findByRole('textbox', { name: 'Nom' });
    expect(field).toHaveAttribute('aria-invalid', 'true');

    rerender(<Field isShown />);

    expect(field).not.toHaveAttribute('aria-invalid');
    expect(field).toHaveAccessibleName('Nom');
  });

  test('does nothing without a container', () => {
    expect(() =>
      renderHook(() =>
        useInnerFieldAttributes({ current: null }, 'input', {
          'aria-label': 'Nom',
        }),
      ),
    ).not.toThrow();
  });
});
