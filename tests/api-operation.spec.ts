import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { assertStatus } from '../src/utils/assertions';
import getCustomHeaders from '../custom_headers';
import type { ApiResponse } from '../src/types/api.types';

/**
 * API Operation Test - Journal Reconciliation
 * Sends XML body to OpenRetailing API
 * Expected response:
 * {
 *   "Timestamp": "2026-07-26T05:24:18.2333677+00:00",
 *   "Result": 1,
 *   "Message": "Operation completed successfully"
 * }
 */
test.describe('Journal Reconciliation', () => {
  test('POST journal reconciliation with XML body - returns 200 with success message', async ({ request }) => {
    const bearerToken =
      process.env.BEARER_TOKEN || process.env.AUTH_TOKEN || process.env.ACCESS_TOKEN;
    const hasRealToken =
      !!bearerToken && !/^\*+$/.test(bearerToken.trim()) && bearerToken.trim() !== '******';
    test.skip(!hasRealToken, 'Journal reconciliation requires a real bearer token in .env');

    // Get base URL and endpoint from environment
    const baseUrl = process.env['base url'] || 'https://dev.esl.caseys.io/casgatewayapi';
    const endpoint = process.env.endpoint || '/journal/reconciliation';
    const url = `${baseUrl}${endpoint}`;

    // Read XML body from file
    const bodyPath = path.resolve('./body.xml');
    const xmlBody = fs.readFileSync(bodyPath, 'utf-8');
    const headers = getCustomHeaders();

    const start = Date.now();
    const raw = await request.post(url, {
      headers,
      data: xmlBody,
    });

    const duration = Date.now() - start;
    const text = await raw.text();
    
    console.log(`Correlation ID: ${headers['x-correlation-id']}`);
    console.log(`\n=== Response Details ===`);
    console.log(`Status: ${raw.status()}`);
    console.log(`Response Body: ${text}`);
    console.log(`Duration: ${duration}ms\n`);
    
    let body: unknown = text;
    try {
      body = JSON.parse(text);
    } catch {
      // leave as plain text if not JSON
    }

    const res: ApiResponse = {
      status: raw.status(),
      headers: raw.headers(),
      body,
      text,
    };

    // Validate status code
    assertStatus(res, 200);

    // Validate response structure
    expect(res.body).toHaveProperty('Timestamp');
    expect(res.body).toHaveProperty('Result');
    expect(res.body).toHaveProperty('Message');

    // Validate Result value
    expect(res.body).toMatchObject({
      Result: 1,
    });

    // Validate success message
    expect((res.body as Record<string, unknown>)['Message']).toContain(
      'Operation completed successfully'
    );

    // Validate timestamp format
    const timestamp = (res.body as Record<string, unknown>)['Timestamp'];
    expect(typeof timestamp).toBe('string');
    expect(timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    console.log(`✓ Response received in ${duration}ms`);
    console.log(`✓ Message: ${(res.body as Record<string, unknown>)['Message']}`);
  });
});
