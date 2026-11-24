import { expect } from '@playwright/test';
import type { ApiResponse } from '../types/api.types';

/**
 * Asserts that the response status matches the expected value.
 */
export function assertStatus(response: ApiResponse, expected: number): void {
  expect(
    response.status,
    `Expected HTTP status ${expected} but got ${response.status}`
  ).toBe(expected);
}

/**
 * Asserts that the response body contains all key/value pairs in `subset`.
 * Works for objects at any nesting level using deep partial matching.
 */
export function assertBodyContains(
  response: ApiResponse,
  subset: Record<string, unknown>
): void {
  expect(response.body).toMatchObject(subset);
}

/**
 * Asserts that a specific header is present (case-insensitive) with an optional value match.
 */
export function assertHeader(
  response: ApiResponse,
  headerName: string,
  expectedValue?: string
): void {
  const key = headerName.toLowerCase();
  const actual = response.headers[key];
  expect(actual, `Header '${headerName}' not found in response`).toBeDefined();
  if (expectedValue !== undefined) {
    expect(actual).toContain(expectedValue);
  }
}

/**
 * Asserts the response body is a JSON array and checks its minimum length.
 */
export function assertArrayMinLength(response: ApiResponse, minLength: number): void {
  expect(Array.isArray(response.body), 'Response body should be an array').toBe(true);
  expect((response.body as unknown[]).length).toBeGreaterThanOrEqual(minLength);
}

/**
 * Asserts that each item in a JSON-array response contains the given keys.
 */
export function assertArrayItemsHaveKeys(
  response: ApiResponse,
  keys: string[]
): void {
  expect(Array.isArray(response.body)).toBe(true);
  for (const item of response.body as Record<string, unknown>[]) {
    for (const key of keys) {
      expect(item, `Array item missing key '${key}'`).toHaveProperty(key);
    }
  }
}

/**
 * Asserts response time is within an acceptable threshold.
 * Pass `durationMs` from the test (Date.now() delta).
 */
export function assertResponseTime(durationMs: number, maxMs: number): void {
  expect(
    durationMs,
    `Response time ${durationMs}ms exceeded limit of ${maxMs}ms`
  ).toBeLessThanOrEqual(maxMs);
}
