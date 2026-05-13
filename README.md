# laundry-user-web

세탁 서비스 프로토타입의 **고객용 웹앱**입니다. 로그인 → 프로필 → 품목 선택 → 수거 요청 → 주문 완료까지 한 화면 흐름과, 결제·예외 승인 실시간 패널을 담고 있습니다.

이 문서는 **Node.js를 처음 다뤄보는 사람도** 설치부터 실행까지 따라할 수 있도록 작성됐습니다. 명령어는 모두 Windows PowerShell 기준입니다.

---

## 1. 필요한 것

| 도구 | 버전 | 확인 명령 |
|---|---|---|
| Node.js | 20.x 이상 권장 | `node --version` |
| npm | Node에 같이 설치됨 | `npm --version` |
| 백엔드 (`laundry-api`) | 이 저장소 루트의 형제 폴더 | — |

Node.js가 깔려 있지 않다면 [nodejs.org](https://nodejs.org/)에서 LTS 버전을 받아 설치하세요. 본 프로젝트는 `nvm-windows`로 관리된 Node를 가정하고 있어, 만약 `node` 명령이 인식되지 않으면 아래처럼 PATH를 잡아주세요.

```powershell
$env:PATH = 'C:\nvm4w\nodejs;' + $env:PATH
```

이 설정은 **현재 PowerShell 창에서만** 유지됩니다. 새 창을 열면 다시 실행해야 합니다.

---

## 2. 의존성 설치

이 폴더(`laundry-user-web`)로 이동해서 한 번만 실행하면 됩니다.

```powershell
cd C:\Users\admin\workspace\laundry-service-prototype\laundry-user-web
npm install
```

- `node_modules/` 폴더와 `package-lock.json`이 갱신됩니다.
- 설치는 1~3분 정도 걸립니다.

---

## 3. 백엔드 먼저 띄우기

이 앱은 단독으로 동작하지 않습니다. **반드시 `laundry-api`가 먼저 실행**되어 있어야 합니다.

새 PowerShell 창을 열고:

```powershell
cd C:\Users\admin\workspace\laundry-service-prototype\laundry-api
npm install        # 처음 한 번만
npm run seed       # 카탈로그/샘플 고객 데이터 시드 (처음 한 번)
npm run start:dev
```

- 백엔드는 `http://localhost:3000`에서 뜹니다.
- Swagger 문서는 `http://localhost:3000/docs`에서 확인할 수 있습니다.
- 시드 데이터에 `customer-1`이 포함되어 있어, 로그인 화면에서 그대로 사용할 수 있습니다.

> **자주 막히는 곳**: `npm run start:dev`를 띄운 창은 그대로 두고, 다른 창에서 user-web을 띄우세요. 두 창 모두 켜져 있어야 합니다.

---

## 4. 개발 서버 실행

원래 PowerShell 창(`laundry-user-web` 폴더)에서:

```powershell
npm run dev
```

- 브라우저에서 **http://localhost:5173** 으로 접속합니다.
- Vite가 `/api/*` 요청을 자동으로 `http://localhost:3000`로 프록시합니다.
- 파일을 저장하면 화면이 즉시 갱신됩니다 (HMR).

---

## 5. 화면 흐름 따라가 보기

1. **로그인**: Customer ID에 `customer-1`이 미리 채워져 있습니다. "계속" 클릭.
2. **프로필**: 시드 고객은 이미 채워져 있어 이 단계는 건너뜁니다. 신규 고객이라면 전화번호·주소를 입력해야 합니다.
3. **품목 선택**: 카드를 클릭하면 옵션이 펼쳐집니다. 옵션을 고르고 "장바구니 담기".
4. **수거 요청**: 주소·연락처·수거 시간 등을 확인하고 "주문 생성".
5. **완료**: Order ID와 예상 금액이 표시됩니다. 이 시점부터 우측 **실시간 요청** 패널에 결제·승인 요청이 푸시될 수 있습니다.

---

## 6. 기타 명령어

| 명령 | 설명 |
|---|---|
| `npm run dev` | 개발 서버 시작 (포트 5173) |
| `npm run build` | 타입 체크 + 프로덕션 빌드 (`dist/`) |
| `npm run preview` | 빌드 결과물 미리보기 |
| `npm run typecheck` | TypeScript 타입만 검사 |
| `npm test` | 단위·통합 테스트 1회 실행 |
| `npm run test:watch` | 파일 변경 시 테스트 자동 재실행 |
| `npm run generate:api` | 백엔드 OpenAPI에서 타입 재생성 (백엔드가 떠 있어야 함) |

---

## 7. 자주 만나는 문제

**`node`가 인식되지 않습니다.**
→ 1번의 PATH 설정 다시 실행 또는 Node.js 재설치.

**`npm install`이 권한 오류로 실패합니다.**
→ PowerShell을 관리자 권한으로 실행하거나, 안티바이러스/실시간 검사가 `node_modules`를 잠그고 있지 않은지 확인하세요.

**브라우저에서 로그인 클릭 시 네트워크 오류.**
→ 백엔드가 떠 있지 않습니다. 3번 단계를 확인하세요. PowerShell 창에서 백엔드 로그가 흘러야 정상입니다.

**카탈로그가 비어 있습니다.**
→ 백엔드에서 `npm run seed`를 실행하지 않았습니다. 백엔드 폴더에서 한 번 돌려주세요.

**포트 5173 또는 3000이 이미 사용 중입니다.**
→ 다른 프로세스가 점유 중입니다. 해당 프로세스를 종료하거나 PC를 재부팅하세요.

**한국어가 깨져 보입니다.**
→ 브라우저 인코딩 문제일 수 있습니다. 시크릿/InPrivate 창에서 다시 접속해 보세요.

---

## 8. 기술 스택

- **React 19** + **Vite** + **TypeScript**
- **TanStack Query** — 서버 상태 (카탈로그, 가격 견적, 주문 생성)
- **Zustand** + `persist` — 세션과 장바구니 (localStorage 저장)
- **socket.io-client** — 결제(`/billing`), 예외(`/exception`) 실시간 푸시
- **openapi-typescript** — 백엔드 스펙 기반 타입 생성 도구

---

## 9. 더 알아보기

엔지니어링/AI 작업자용 상세 문서는 `docs/` 폴더에 있습니다.

- [docs/README.md](./docs/README.md) — 인덱스
- [docs/auth.md](./docs/auth.md), [docs/catalog-order.md](./docs/catalog-order.md), [docs/billing.md](./docs/billing.md), [docs/exception.md](./docs/exception.md) — 각 API 영역 설명
- [docs/testing.md](./docs/testing.md) — 테스트 규약
- [docs/enums.md](./docs/enums.md) — 코드/라벨 매핑
