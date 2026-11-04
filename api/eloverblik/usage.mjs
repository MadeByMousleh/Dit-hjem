import { thirdPartyConnectionResponse } from '../../src/services/eloverblik-third-party-server.mjs';
import {dailyUsageResponse, dailyUsageCronResponse} from '../../src/services/daily-usage-server.mjs';

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  const url = new URL(request.url ?? '/api/eloverblik/usage', 'https://localhost');
  if (url.searchParams.get('job') === 'daily-usage') {
    const result = await dailyUsageCronResponse(new Request(url, {method: request.method, headers: {authorization: request.headers.authorization ?? ''}}));
    return response.status(result.status).json(result.body);
  }
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return response.status(405).json({ error: 'Method not allowed' });
  }
  let body;
  try { body = typeof request.body === 'string' ? JSON.parse(request.body) : request.body; }
  catch { return response.status(400).json({ error: 'Invalid JSON' }); }
  const req = new Request('https://localhost/api/eloverblik/usage', { method: 'POST', headers: { authorization: request.headers.authorization ?? '' } });
  const result = await (body?.operation === 'daily-usage' ? dailyUsageResponse : thirdPartyConnectionResponse)(req, body);
  return response.status(result.status).json(result.body);
}
