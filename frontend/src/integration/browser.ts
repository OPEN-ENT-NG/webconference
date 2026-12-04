import { onTestFinished, vi } from 'vitest';

export type FakeJoinWindow = {
  opener: unknown;
  location: { href: string };
  close: () => void;
};

// The double only implements what the join flow uses of a window.
export const stubJoinWindow = () => {
  const joinWindow: FakeJoinWindow = {
    opener: window,
    location: { href: '' },
    close: vi.fn(),
  };
  const open = vi
    .spyOn(window, 'open')
    .mockReturnValue(joinWindow as unknown as Window);
  onTestFinished(() => open.mockRestore());
  return { open, joinWindow };
};

// jsdom cannot navigate: the location is replaced by a copy that records where it goes.
export const stubLocationReplace = () => {
  const replace = vi.fn<(url: string) => void>();
  vi.stubGlobal('location', { ...window.location, replace });
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  return replace;
};

// The matchMedia polyfill of the test setup answers the width queries from innerWidth.
export const stubSmallScreen = () => {
  vi.stubGlobal('innerWidth', 375);
  // jsdom does not implement scrolling.
  const scrollIntoView = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView;
  onTestFinished(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  });
  return { scrollIntoView };
};
