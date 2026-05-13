/// <reference types="vite/client" />

type DaumPostcodeData = {
  address?: string;
  bname?: string;
  jibunAddress?: string;
  roadAddress?: string;
  sido?: string;
  sigungu?: string;
  zonecode?: string;
};

type DaumPostcodeOptions = {
  oncomplete: (data: DaumPostcodeData) => void;
};

interface Window {
  daum?: {
    Postcode: new (options: DaumPostcodeOptions) => {
      open: () => void;
    };
  };
}
