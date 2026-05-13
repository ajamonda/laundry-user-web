import { useEffect, useRef, useState } from 'react';

export function AddressSearchField({
  label,
  onChange,
  required = false,
  value,
}: {
  label: string;
  onChange: (address: string) => void;
  required?: boolean;
  value: string;
}) {
  const [baseAddress, setBaseAddress] = useState(value);
  const [detailAddress, setDetailAddress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const lastEmittedValue = useRef(value);

  useEffect(() => {
    if (value !== lastEmittedValue.current) {
      setBaseAddress(value);
      setDetailAddress('');
      setManualMode(false);
      setError(null);
      lastEmittedValue.current = value;
    }
  }, [value]);

  function emit(base: string, detail: string) {
    const nextValue = combineAddress(base, detail);
    lastEmittedValue.current = nextValue;
    onChange(nextValue);
  }

  function handleSearchClick() {
    if (!window.daum?.Postcode) {
      setManualMode(true);
      setError('주소 검색을 불러오지 못했어요. 주소를 직접 입력해 주세요.');
      return;
    }

    try {
      new window.daum.Postcode({
        oncomplete: (data) => {
          const selectedAddress = data.roadAddress || data.jibunAddress || data.address || '';
          if (!selectedAddress) {
            setError('선택한 주소를 읽지 못했어요. 다시 검색해 주세요.');
            return;
          }

          setBaseAddress(selectedAddress);
          setDetailAddress('');
          setManualMode(false);
          setError(null);
          emit(selectedAddress, '');
        },
      }).open();
    } catch {
      setManualMode(true);
      setError('주소 검색 창을 열지 못했어요. 주소를 직접 입력해 주세요.');
    }
  }

  function handleDetailChange(nextDetail: string) {
    setDetailAddress(nextDetail);
    emit(baseAddress, nextDetail);
  }

  function handleManualChange(nextAddress: string) {
    setBaseAddress(nextAddress);
    lastEmittedValue.current = nextAddress;
    onChange(nextAddress);
  }

  if (manualMode) {
    return (
      <div className="address-field">
        <label>
          {label}
          <input
            required={required}
            value={value}
            onChange={(event) => handleManualChange(event.target.value)}
            placeholder="서울시 강남구 ..."
          />
        </label>
        <button className="ghost-button address-search-button" type="button" onClick={handleSearchClick}>
          주소 검색 다시 시도
        </button>
        {error ? <p className="field-error">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="address-field">
      <div className="address-label-row">
        <span>{label}</span>
        <button className="secondary-button address-search-button" type="button" onClick={handleSearchClick}>
          주소 검색
        </button>
      </div>

      <label className="address-base-label">
        선택 주소
        <input
          readOnly
          required={required}
          value={baseAddress}
          placeholder="주소 검색으로 선택해 주세요"
        />
      </label>

      <label>
        상세주소
        <input
          value={detailAddress}
          onChange={(event) => handleDetailChange(event.target.value)}
          placeholder="동, 호수, 건물명 등"
        />
      </label>

      {error ? <p className="field-error">{error}</p> : null}
    </div>
  );
}

function combineAddress(base: string, detail: string) {
  return [base.trim(), detail.trim()].filter(Boolean).join(' ');
}
