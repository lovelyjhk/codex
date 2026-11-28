import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const files = ['loans.json', 'equipment-rules.json'].map((name) => new URL(name, import.meta.url));
const original = await Promise.all(files.map((file) => readFile(file)));
const cases = [
  {
    found: true,
    loan_id: 'EQ-014',
    equipment: '회의용 마이크',
    status: '승인 대기',
    can_loan: false,
    next_action: '관리자 승인 확인',
    sources: ['loans.json', 'equipment-rules.json'],
  },
  {
    found: true,
    loan_id: 'EQ-021',
    equipment: '발표용 리모컨',
    status: '승인 완료',
    can_loan: true,
    next_action: '수령 장소 확인',
    sources: ['loans.json', 'equipment-rules.json'],
  },
  {
    found: false,
    loan_id: 'EQ-999',
    message: '해당 대여 번호가 없습니다.',
    sources: ['loans.json'],
  },
];

const client = new Client({ name: 'doit-ch16-check', version: '1.0.0' });
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [fileURLToPath(new URL('./server.mjs', import.meta.url))],
});

try {
  await client.connect(transport);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name), ['get_equipment_loan']);

  for (const expected of cases) {
    const response = await client.callTool({
      name: 'get_equipment_loan',
      arguments: { loan_id: expected.loan_id },
    });
    assert.ok(!response.isError);
    assert.equal(response.content[0].type, 'text');
    assert.deepEqual(JSON.parse(response.content[0].text), expected);
    const label = expected.found ? `can_loan=${expected.can_loan}` : 'found=false';
    console.log(`${expected.loan_id} ${label} PASS`);
  }

  const after = await Promise.all(files.map((file) => readFile(file)));
  assert.deepEqual(after, original);
  console.log('INPUTS UNCHANGED');
} finally {
  await client.close();
}
