// Keys shared with the AngularJS front use "{0}" placeholders, which i18next does not interpolate.
export const fillIndexedPlaceholders = (
  text: string,
  values: Array<string | number>,
) =>
  values.reduce<string>(
    // split/join replaces every occurrence and never reads "$&" in a value as a pattern.
    (result, value, index) => result.split(`{${index}}`).join(String(value)),
    text,
  );
