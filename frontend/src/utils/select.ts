import { OptionsType } from '@edifice.io/react';

// Select types its callback value as an option or a string, though it passes the option's value.
export const getSelectValue = (option: OptionsType | string) =>
  typeof option === 'string' ? option : option.value;
