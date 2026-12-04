// Keys shared with the AngularJS front use "{0}" placeholders, which i18next does not interpolate.
// A single pass leaves a "{1}" typed in a value as it is, and a replacer function never reads
// "$&" in a value as a pattern.
export const fillIndexedPlaceholders = (
  text: string,
  values: Array<string | number>,
) =>
  text.replace(/\{(\d+)\}/g, (placeholder, index: string) =>
    Number(index) < values.length ? String(values[Number(index)]) : placeholder,
  );
