import type { CatalogOption, CatalogPrice, PriceType } from './types';

const labelMap: Record<string, string> = {
  accessory_shirt: '장식 셔츠',
  additional_care: '추가 케어',
  bag_characteristics_text: '생활 빨래 가방 특징',
  characteristic_text: '특징',
  characteristics_text: '세탁물 특징',
  cleaning_method: '세탁 방식',
  cotton: '면',
  cotton_from_5m_to_under_6m: '면 5m 이상 6m 미만',
  cotton_under_5m: '면 5m 미만',
  custom_place_text: '직접 입력',
  delivery: '배송',
  deodorize_wrinkle_care: '탈취/구김 케어',
  economy_delivery: '이코노미 배송',
  fast_delivery: '빠른 배송',
  fragile_material: '약한 소재라 손상 가능성이 있어요',
  front_door: '문 앞',
  full_sole_bonding: '전체 밑창 접착',
  hand_ironing: '손 다림질',
  heel_fabric_replacement: '뒤꿈치 원단 교체',
  heel_outsole_repair: '뒤꿈치/아웃솔 수선',
  length_extension: '기장 늘림',
  length_repair: '기장 수선',
  length_shortening: '기장 줄임',
  lint_care: '보풀 케어',
  material: '소재와 크기',
  mold_removal: '곰팡이 제거',
  natural_detergent: '천연 세제',
  outsole_discoloration_restore: '아웃솔 변색 복원',
  pants: '바지',
  partial_sole_bonding: '부분 밑창 접착',
  polyester: '폴리에스터',
  polyester_from_5m_to_under_6m: '폴리에스터 5m 이상 6m 미만',
  polyester_under_5m: '폴리에스터 5m 미만',
  premium_wash: '프리미엄 세탁',
  pulled_thread_extra_per_0_5cm: '올 풀림 추가 0.5cm',
  pulled_thread_repair: '올 풀림 수선',
  pulled_thread_under_1cm: '올 풀림 1cm 이하',
  quick_laundry: '생활 빨래',
  regular_delivery: '일반 배송',
  regular_wash: '일반 세탁',
  repair: '수선',
  security_office: '경비실',
  second_hand_pickup_requested: '헌옷 수거 요청',
  shirt: '셔츠',
  sleeve_arm_repair: '소매/팔 수선',
  sleeve_length_shortening: '소매 기장 줄임',
  sleeve_width_narrowing: '소매 폭 줄임',
  sneakers: '운동화',
  sole_repair: '밑창 수선',
  stain_care: '얼룩 케어',
  storage: '보관',
  storage_3_months: '3개월 보관',
  storage_6_months: '6개월 보관',
  tent: '텐트',
  ugg_boots: '어그 부츠',
  underwear_separate_wash: '속옷 분리 세탁',
  water_repellent_coating: '발수 코팅',
  water_wash_high_temperature_dry: '물세탁 + 고온 건조',
  washing_notice: '세탁 유의사항',
  accessory_detachment: '부착물이 떨어질 수 있어요',
};

const fallbackDescriptions: Record<string, string> = {
  accessory_shirt: '단추, 장식, 프린트가 있는 셔츠를 접수해요.',
  pants: '기본 세탁부터 기장 수선, 올 풀림 수선까지 선택할 수 있어요.',
  quick_laundry: '생활 빨래 가방 단위로 접수하고 천연 세제 사용량을 지정해요.',
  shirt: '셔츠 세탁, 얼룩 케어, 다림질, 소매 수선을 한 번에 요청해요.',
  sneakers: '운동화 세탁, 밑창/뒤꿈치 수선, 세탁 유의사항을 함께 선택해요.',
  tent: '소재와 크기 기준으로 텐트 세탁 견적을 확인해요.',
  ugg_boots: '어그 부츠 특징, 발수 코팅, 신발 수선, 세탁 유의사항을 함께 기록해요.',
};

const itemVisualMap: Record<string, string> = {
  accessory_shirt: '👕',
  pants: '👖',
  quick_laundry: '🧺',
  shirt: '👔',
  sneakers: '👟',
  tent: '⛺',
  ugg_boots: '🥾',
};

export function visualFor(code: string, displayName?: string | null): string {
  return itemVisualMap[code] ?? labelFor(code, displayName).slice(0, 1);
}

export function labelFor(code: string, displayName?: string | null): string {
  return labelMap[code] ?? sanitizeDisplay(displayName) ?? codeToLabel(code);
}

export function descriptionFor(code: string, description?: string | null): string {
  return sanitizeDisplay(description) ?? fallbackDescriptions[code] ?? '옵션을 선택하고 예상 금액을 확인해요.';
}

export function priceLabel(prices: CatalogPrice[]): string | undefined {
  const price = prices[0];
  if (!price) return undefined;
  if (price.priceType === 'FIXED' || price.priceType === 'MATRIX') {
    return formatMoney(price.amount ?? 0);
  }
  if (price.priceType === 'RANGE') {
    return `${formatMoney(price.minAmount ?? 0)} - ${formatMoney(price.maxAmount ?? 0)}`;
  }
  if (price.priceType === 'UNIT') {
    const base = formatMoney(price.baseAmount ?? 0);
    const baseQuantity = [price.baseQuantity, price.baseUnit].filter(Boolean).join('');
    const extraQuantity = [price.extraUnitQuantity, price.baseUnit].filter(Boolean).join('');
    return `${base} / ${baseQuantity} + ${formatMoney(price.extraUnitAmount ?? 0)} / ${extraQuantity}`;
  }
  return undefined;
}

export function estimateLabel(min: number, max: number): string {
  return min === max ? formatMoney(min) : `${formatMoney(min)} - ${formatMoney(max)}`;
}

export function formatMoney(value: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(value);
}

export function priceTypeLabel(priceType: PriceType): string {
  const labels: Record<PriceType, string> = {
    FIXED: '고정가',
    MATRIX: '구간가',
    NONE: '추가금 없음',
    RANGE: '범위 견적',
    UNIT: '수량 계산',
  };
  return labels[priceType];
}

export function optionLabel(option: CatalogOption): string {
  return labelFor(option.code, option.displayName);
}

function sanitizeDisplay(value?: string | null): string | undefined {
  if (!value) return undefined;
  const suspicious = (value.match(/[?�]/g) ?? []).length;
  if (suspicious >= 2) return undefined;
  return value;
}

function codeToLabel(code: string): string {
  return code
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}
