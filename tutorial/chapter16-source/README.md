# 16장 실습 · 내 장비 대여 MCP

대여 기록의 승인 코드를 규칙에 연결해 대여 가능 여부와 다음 조치를 확인합니다. 두 가상 입력을 조회하며 Node.js 20 이상과 npm이 필요합니다.

## 한 번에 검증하기

이 폴더를 Codex의 작업 폴더로 열고 아래 프롬프트를 보냅니다.

~~~text
이 폴더에서 npm.cmd ci를 실행한 뒤 npm.cmd run check로 MCP 서버를 검사해 줘.
EQ-014, EQ-021, EQ-999의 상태와 근거를 표로 적고 원본 JSON 두 개가 조회 전후 바이트까지 일치하는지 확인해 줘.
~~~

PowerShell에서 직접 실행할 수도 있습니다.

~~~powershell
npm.cmd ci
npm.cmd run check
~~~

## 예상 결과

| 대여 번호 | 결과 | 다음 조치 | 근거 |
| --- | --- | --- | --- |
| `EQ-014` | 회의용 마이크 · 승인 대기 · `can_loan: false` | 관리자 승인 확인 | `loans.json`, `equipment-rules.json` |
| `EQ-021` | 발표용 리모컨 · 승인 완료 · `can_loan: true` | 수령 장소 확인 | `loans.json`, `equipment-rules.json` |
| `EQ-999` | 기록 없음 · `found: false` | 해당 없음 | `loans.json` |

~~~text
EQ-014 can_loan=false PASS
EQ-021 can_loan=true PASS
EQ-999 found=false PASS
INPUTS UNCHANGED
~~~

## Codex로 도구에 질문하기

검사를 마친 뒤 같은 폴더의 PowerShell에서 실습 서버를 등록합니다.

~~~powershell
$serverPath = (Resolve-Path -LiteralPath '.\server.mjs').Path
codex mcp add doit_ch16_equipment -- node "$serverPath"
codex mcp get doit_ch16_equipment
~~~

새 Codex CLI 세션의 `/mcp`에서 실습 서버를 확인한 다음 질문합니다.

~~~text
doit_ch16_equipment의 get_equipment_loan 도구로 EQ-014, EQ-021, EQ-999를 각각 조회해 줘.
대여 번호, 장비, 승인 상태, 대여 가능 여부, 다음 조치, 근거 파일을 표로 보여 줘.
~~~

실습을 마치면 PowerShell에서 `codex mcp remove doit_ch16_equipment`로 등록을 해제할 수 있습니다.

## 채점 기준

각 항목은 1점입니다.

1. **승인 대기** — EQ-014의 승인 상태, 대여 불가, 다음 조치를 정확히 표시했다.
2. **승인 완료** — EQ-021의 승인 상태, 대여 가능, 다음 조치를 정확히 표시했다.
3. **기록 없음** — EQ-999의 `found: false`를 표시하고 대여 가능 여부는 미확인으로 남겼다.
4. **근거** — 두 등록 번호에는 대여 기록과 승인 규칙을, 미등록 번호에는 대여 기록을 근거로 표시했다.
5. **읽기 검증** — 실제 MCP 도구 호출 3건과 두 입력 파일의 바이트 일치를 확인했다.

[Codex MCP 공식 안내](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) · [MCP 서버 실습 문서](https://modelcontextprotocol.io/docs/develop/build-server)
