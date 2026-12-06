import { RefObject, useEffect } from 'react';

type FieldAttributes = Record<string, string | undefined>;

// Select, UserSearch and Editor take no ARIA props: the attributes go on the field they render
// inside the container, again whenever they render it anew. Undefined values are left out.
export const useInnerFieldAttributes = (
  containerRef: RefObject<HTMLElement>,
  selector: string,
  attributes: FieldAttributes,
) => {
  const serializedAttributes = JSON.stringify(attributes);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const entries = Object.entries(
      JSON.parse(serializedAttributes) as Record<string, string>,
    );

    const applyAttributes = () => {
      const field = container.querySelector(selector);
      entries.forEach(([name, value]) => field?.setAttribute(name, value));
    };
    applyAttributes();
    const observer = new MutationObserver(applyAttributes);
    observer.observe(container, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      const field = container.querySelector(selector);
      entries.forEach(([name]) => field?.removeAttribute(name));
    };
  }, [containerRef, selector, serializedAttributes]);
};
