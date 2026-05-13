import { describe, expect, it } from 'vitest';
import { toSelectedOption } from './orderUtils';
import type { CartOption } from './types';

function option(partial: Partial<CartOption>): CartOption {
  return {
    groupCode: 'g',
    optionCode: 'o',
    groupLabel: 'G',
    optionLabel: 'O',
    ...partial,
  };
}

describe('toSelectedOption', () => {
  it('converts numeric inputValue to quantity (NUMBER input path)', () => {
    expect(toSelectedOption(option({ inputValue: '2.5' }))).toEqual({
      groupCode: 'g',
      optionCode: 'o',
      inputValue: undefined,
      quantity: 2.5,
    });
  });

  it('keeps non-numeric inputValue as inputValue (TEXT input path)', () => {
    expect(toSelectedOption(option({ inputValue: '얼룩 부위' }))).toEqual({
      groupCode: 'g',
      optionCode: 'o',
      inputValue: '얼룩 부위',
      quantity: undefined,
    });
  });

  it('drops empty/whitespace inputValue entirely', () => {
    expect(toSelectedOption(option({ inputValue: '   ' }))).toEqual({
      groupCode: 'g',
      optionCode: 'o',
      inputValue: undefined,
      quantity: undefined,
    });
  });

  it('omits both when inputValue is undefined', () => {
    expect(toSelectedOption(option({}))).toEqual({
      groupCode: 'g',
      optionCode: 'o',
      inputValue: undefined,
      quantity: undefined,
    });
  });
});
