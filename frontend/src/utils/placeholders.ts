// Keys shared with the AngularJS front use "{0}" placeholders, which i18next does not interpolate.
export const fillIndexedPlaceholders = (
  text: string,
  values: Array<string | number>,
) =>
  values.reduce<string>(
    (result, value, index) => result.replace(`{${index}}`, String(value)),
    text,
  );
