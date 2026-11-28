import { readFile } from 'node:fs/promises';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const server = new McpServer({ name: 'doit_ch16_equipment', version: '1.0.0' });

async function readJson(fileName) {
  return JSON.parse(await readFile(new URL(fileName, import.meta.url), 'utf8'));
}

server.registerTool('get_equipment_loan', {
  description: '대여 번호의 장비, 승인 상태, 다음 조치와 근거를 조회합니다.',
  inputSchema: { loan_id: z.string().min(1) },
}, async ({ loan_id }) => {
  const { loans } = await readJson('./loans.json');
  const loan = loans.find((entry) => entry.loan_id === loan_id);

  let result = {
    found: false,
    loan_id,
    message: '해당 대여 번호가 없습니다.',
    sources: ['loans.json'],
  };
  if (loan) {
    const { statuses } = await readJson('./equipment-rules.json');
    const rule = Object.hasOwn(statuses, loan.status_code) ? statuses[loan.status_code] : null;
    if (!rule) {
      return { isError: true, content: [{ type: 'text', text: '해당 승인 규칙이 없습니다.' }] };
    }
    result = {
      found: true,
      loan_id,
      equipment: loan.equipment,
      status: rule.label,
      can_loan: rule.can_loan,
      next_action: rule.next_action,
      sources: ['loans.json', 'equipment-rules.json'],
    };
  }
  return { content: [{ type: 'text', text: JSON.stringify(result) }] };
});

await server.connect(new StdioServerTransport());
