import { useMemo, useState } from 'react';
import {
  labelFor,
  optionLabel,
  priceLabel,
} from '../labels';
import type {
  CartInput,
  CartItem,
  CartOption,
  CatalogItemDetail,
  CatalogOption,
  CatalogOptionGroup,
} from '../types';

type PendingOption = CartOption & {
  inputType: string | null;
  inputUnit: string | null;
  requiresInput: boolean;
};

export function ItemConfigurator({
  detail,
  onAdd,
}: {
  detail: CatalogItemDetail;
  onAdd: (item: CartItem) => void;
}) {
  const [selected, setSelected] = useState<Record<string, PendingOption[]>>({});
  const [itemInputs, setItemInputs] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const selectedOptions = useMemo(
    () => Object.values(selected).flat().filter(Boolean),
    [selected],
  );

  function handleOptionToggle(
    group: CatalogOptionGroup,
    option: CatalogOption,
    parent?: CatalogOption,
  ) {
    const nextOption: PendingOption = {
      groupCode: group.code,
      groupLabel: labelFor(group.code, group.displayName),
      optionCode: option.code,
      optionLabel: parent
        ? `${optionLabel(parent)} - ${optionLabel(option)}`
        : optionLabel(option),
      priceLabel: priceLabel(option.prices),
      inputType: option.inputType,
      inputUnit: option.inputUnit,
      requiresInput: option.requiresInput,
      inputValue: option.requiresInput && option.inputType === 'NUMBER' ? '1' : '',
    };

    setSelected((current) => {
      const currentGroup = current[group.code] ?? [];
      const exists = currentGroup.some((item) => item.optionCode === option.code);

      if (group.selectionType === 'SINGLE') {
        return { ...current, [group.code]: exists ? [] : [nextOption] };
      }

      return {
        ...current,
        [group.code]: exists
          ? currentGroup.filter((item) => item.optionCode !== option.code)
          : [...currentGroup, nextOption],
      };
    });
  }

  function handleOptionInput(groupCode: string, optionCode: string, value: string) {
    setSelected((current) => ({
      ...current,
      [groupCode]: (current[groupCode] ?? []).map((item) =>
        item.optionCode === optionCode ? { ...item, inputValue: value } : item,
      ),
    }));
  }

  function handleAddToCart() {
    const missingGroup = detail.optionGroups.find(
      (group) => group.required && (selected[group.code] ?? []).length === 0,
    );
    if (missingGroup) {
      setFormError(`${labelFor(missingGroup.code, missingGroup.displayName)} 옵션을 선택해 주세요.`);
      return;
    }

    const missingInput = detail.inputs.find(
      (input) => input.required && !itemInputs[input.code]?.trim(),
    );
    if (missingInput) {
      setFormError(`${labelFor(missingInput.code, missingInput.displayName)} 값을 입력해 주세요.`);
      return;
    }

    const invalidQuantity = selectedOptions.find(
      (option) =>
        option.requiresInput &&
        option.inputType === 'NUMBER' &&
        (!option.inputValue || Number(option.inputValue) <= 0),
    );
    if (invalidQuantity) {
      setFormError(`${invalidQuantity.optionLabel} 수량을 입력해 주세요.`);
      return;
    }

    const inputs: CartInput[] = detail.inputs
      .map((input) => ({
        inputCode: input.code,
        inputLabel: labelFor(input.code, input.displayName),
        inputValue: itemInputs[input.code]?.trim() ?? '',
      }))
      .filter((input) => input.inputValue.length > 0);

    onAdd({
      localId: crypto.randomUUID(),
      itemCode: detail.code,
      itemLabel: labelFor(detail.code, detail.displayName),
      options: selectedOptions.map(cleanPendingOption),
      inputs,
    });

    setSelected({});
    setItemInputs({});
    setFormError(null);
  }

  return (
    <section className="configurator">
      <div className="configurator-header">
        <div>
          <span className="eyebrow">Configure</span>
          <h2>{labelFor(detail.code, detail.displayName)}</h2>
        </div>
      </div>

      {detail.optionGroups
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((group) => (
          <OptionGroup
            group={group}
            key={group.code}
            selected={selected}
            onInput={handleOptionInput}
            onToggle={handleOptionToggle}
          />
        ))}

      {detail.inputs.length > 0 ? (
        <div className="input-grid">
          {detail.inputs.map((input) => (
            <label key={input.code}>
              {labelFor(input.code, input.displayName)}
              <input
                value={itemInputs[input.code] ?? ''}
                onChange={(event) =>
                  setItemInputs((current) => ({ ...current, [input.code]: event.target.value }))
                }
              />
            </label>
          ))}
        </div>
      ) : null}

      {formError ? <p className="form-error">{formError}</p> : null}

      <button className="buy-button" type="button" onClick={handleAddToCart}>
        장바구니 담기
      </button>
    </section>
  );
}

function OptionGroup({
  group,
  selected,
  onInput,
  onToggle,
}: {
  group: CatalogOptionGroup;
  selected: Record<string, PendingOption[]>;
  onInput: (groupCode: string, optionCode: string, value: string) => void;
  onToggle: (group: CatalogOptionGroup, option: CatalogOption, parent?: CatalogOption) => void;
}) {
  return (
    <div className="option-group">
      <div className="group-heading">
        <h3>{labelFor(group.code, group.displayName)}</h3>
        <span>{group.selectionType === 'SINGLE' ? '하나 선택' : '복수 선택'}</span>
      </div>
      <div className="option-grid">
        {group.options
          .slice()
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((option) =>
            option.children.length > 0 ? (
              <div className="nested-options" key={option.code}>
                <strong>{optionLabel(option)}</strong>
                <div className="option-grid compact">
                  {option.children
                    .slice()
                    .sort((a, b) => a.sortOrder - b.sortOrder)
                    .map((child) => (
                      <OptionButton
                        key={child.code}
                        group={group}
                        option={child}
                        parent={option}
                        selected={isOptionSelected(selected, group.code, child.code)}
                        selectedOption={findSelected(selected, group.code, child.code)}
                        onToggle={onToggle}
                        onInput={onInput}
                      />
                    ))}
                </div>
              </div>
            ) : (
              <OptionButton
                key={option.code}
                group={group}
                option={option}
                selected={isOptionSelected(selected, group.code, option.code)}
                selectedOption={findSelected(selected, group.code, option.code)}
                onToggle={onToggle}
                onInput={onInput}
              />
            ),
          )}
      </div>
    </div>
  );
}

function OptionButton({
  group,
  option,
  parent,
  selected,
  selectedOption,
  onInput,
  onToggle,
}: {
  group: CatalogOptionGroup;
  option: CatalogOption;
  parent?: CatalogOption;
  selected: boolean;
  selectedOption?: PendingOption;
  onInput: (groupCode: string, optionCode: string, value: string) => void;
  onToggle: (group: CatalogOptionGroup, option: CatalogOption, parent?: CatalogOption) => void;
}) {
  const label = parent ? `${optionLabel(parent)} - ${optionLabel(option)}` : optionLabel(option);
  const optionPrice = priceLabel(option.prices);

  return (
    <div className={`option-button ${selected ? 'selected' : ''}`}>
      <button type="button" onClick={() => onToggle(group, option, parent)}>
        <span>{label}</span>
        {optionPrice ? <strong>{optionPrice}</strong> : null}
      </button>
      {selected && option.requiresInput ? (
        <input
          type={option.inputType === 'NUMBER' ? 'number' : 'text'}
          min={option.inputType === 'NUMBER' ? 0 : undefined}
          step={option.inputType === 'NUMBER' ? 0.5 : undefined}
          value={selectedOption?.inputValue ?? ''}
          onChange={(event) => onInput(group.code, option.code, event.target.value)}
          placeholder={option.inputUnit ?? '값 입력'}
        />
      ) : null}
    </div>
  );
}

function isOptionSelected(
  selected: Record<string, PendingOption[]>,
  groupCode: string,
  optionCode: string,
) {
  return (selected[groupCode] ?? []).some((option) => option.optionCode === optionCode);
}

function findSelected(
  selected: Record<string, PendingOption[]>,
  groupCode: string,
  optionCode: string,
) {
  return (selected[groupCode] ?? []).find((option) => option.optionCode === optionCode);
}

function cleanPendingOption(option: PendingOption): CartOption {
  const { inputType, inputUnit, requiresInput, ...clean } = option;
  void inputType;
  void inputUnit;
  void requiresInput;
  return clean;
}
