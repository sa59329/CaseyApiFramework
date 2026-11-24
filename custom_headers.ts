import { randomUUID } from 'node:crypto';

function firstNonEmpty(...values: Array<string | undefined>): string | undefined {
  return values.map((value) => value?.trim()).find((value) => value);
}

export function getCorrelationId(): string {
  return firstNonEmpty(process.env.CORRELATION_ID) ?? randomUUID();
}

export default function getCustomHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'x-correlation-id': getCorrelationId(),
    'content-type': 'application/xml',
    accept: 'application/json',
  };
  const organizationId = firstNonEmpty(process.env.ORGANIZATION_ID);
  const locationId = firstNonEmpty(process.env.LOCATION_ID);
  const bearerToken = firstNonEmpty(
    process.env.BEARER_TOKEN,
    process.env.AUTH_TOKEN,
    process.env.ACCESS_TOKEN
  );

  if (organizationId) {
    headers['openretailing-organization-id'] = organizationId;
  }
  if (locationId) {
    headers['openretailing-store-location-id'] = locationId;
  }
  if (bearerToken) {
    headers.authorization = `Bearer ${bearerToken.replace(/^Bearer\s+/i, '')}`;
  }

  return headers;
}
