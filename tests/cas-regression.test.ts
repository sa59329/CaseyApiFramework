import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { regressionCases, type RegressionCase } from './cas_regression_dynamic_test_data';
import { pollForProcessedDocument, isCosmosConfigured } from '../src/utils/cosmosClient';
import { pollForFailedProcessingBlob, isBlobConfigured, deleteFailedProcessingBlob } from '../src/utils/blobClient';

const REPO_ROOT = path.resolve(__dirname, '..');
const REGRESSION_PROJECT_NAMES = ['CAS.EndToEndTests', 'CAS.RegressionTests'];
const REGRESSION_PROJECT_DIRS = ['CAS-API-remote', 'CAS-API'].flatMap((apiDir) =>
  REGRESSION_PROJECT_NAMES.map((name) => path.join(REPO_ROOT, apiDir, 'test', name))
);
const REGRESSION_PROJECT_DIR = REGRESSION_PROJECT_DIRS.find((dir) =>
  fs.existsSync(path.join(dir, `${path.basename(dir)}.csproj`)) &&
  fs.existsSync(path.join(dir, 'Pjr', 'UseCases'))
) || REGRESSION_PROJECT_DIRS[0];
const PJR_ROOT = path.join(REGRESSION_PROJECT_DIR, 'Pjr');
const USE_CASE_ROOT = path.join(PJR_ROOT, 'UseCases');
const LOCAL_SETTINGS_PATH = [
  path.join(REGRESSION_PROJECT_DIR, 'local.settings.json'),
  ...REGRESSION_PROJECT_DIRS.map((dir) => path.join(dir, 'local.settings.json')),
].find((file) => fs.existsSync(file)) || path.join(REGRESSION_PROJECT_DIR, 'local.settings.json');
const SNAPSHOT_ROOT = PJR_ROOT;
const COSMOS_EXPORT_ROOT = path.join(REPO_ROOT, 'reports', 'cosmos-live-json');
const LEGACY_FAILED_PROCESSING_EXPORT_ROOT = path.join(COSMOS_EXPORT_ROOT, 'failed-processing');

let cachedSnapshotPathByUseCase: Map<string, string> | null = null;

let cachedLocalSettings: Record<string, string> | null = null;
let cleanedLegacyCosmosExportRoot = false;

function getLocalSettings(): Record<string, string> {
  if (cachedLocalSettings) return cachedLocalSettings;
  if (!fs.existsSync(LOCAL_SETTINGS_PATH)) {
    cachedLocalSettings = {};
    return cachedLocalSettings;
  }

  try {
    const raw = fs.readFileSync(LOCAL_SETTINGS_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const normalized: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string') normalized[key] = value;
    }
    cachedLocalSettings = normalized;
    return normalized;
  } catch {
    cachedLocalSettings = {};
    return cachedLocalSettings;
  }
}

function firstNonEmpty(...values: Array<string | undefined>): string {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return '';
}

function collectSnapshotPaths(root: string): Map<string, string> {
  const index = new Map<string, string>();

  const stack = [root];
  while (stack.length > 0) {
    const dir = stack.pop()!;
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
        continue;
      }

      if (!entry.isFile() || path.extname(entry.name).toLowerCase() !== '.snap') {
        continue;
      }

      const key = path.basename(entry.name, '.snap').toLowerCase();
      if (!index.has(key)) {
        index.set(key, fullPath);
      }
    }
  }

  return index;
}

function findSnapshotPathForUseCase(useCaseName: string): string | undefined {
  if (!cachedSnapshotPathByUseCase) {
    cachedSnapshotPathByUseCase = collectSnapshotPaths(SNAPSHOT_ROOT);
  }

  return cachedSnapshotPathByUseCase.get(useCaseName.toLowerCase());
}

function getSnapshotPathForUseCase(useCaseName: string): string {
  const snapshotPath = findSnapshotPathForUseCase(useCaseName);
  if (!snapshotPath) {
    throw new Error(`Missing snapshot file for ${useCaseName}`);
  }

  return snapshotPath;
}

function isBlobAuthCertificateError(error: unknown): boolean {
  const message = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    message.includes('credentialunavailableerror') ||
    message.includes('certificate verify failed') ||
    message.includes('self-signed certificate') ||
    message.includes('login.microsoftonline.com')
  );
}

function ensureDirectory(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function ensureCosmosExportLayout(): void {
  if (cleanedLegacyCosmosExportRoot) return;

  ensureDirectory(COSMOS_EXPORT_ROOT);

  if (fs.existsSync(LEGACY_FAILED_PROCESSING_EXPORT_ROOT)) {
    fs.rmSync(LEGACY_FAILED_PROCESSING_EXPORT_ROOT, { recursive: true, force: true });
  }

  cleanedLegacyCosmosExportRoot = true;
}

function removeIfExists(filePath: string): void {
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

function cleanupLegacyCosmosArtifacts(caseOutputDir: string): void {
  removeIfExists(path.join(caseOutputDir, 'actual.cosmos.normalized.json'));
  removeIfExists(path.join(caseOutputDir, 'expected.snapshot.normalized.json'));
  removeIfExists(path.join(caseOutputDir, 'metadata.json'));
}

function getArtifactRoot(expected: RegressionCase['expected']): string {
  const artifactGroup = expected === 'failed-processing' ? 'processed' : expected;
  return path.join(COSMOS_EXPORT_ROOT, artifactGroup);
}

function getCaseOutputDir(expected: RegressionCase['expected'], testKey: string): string {
  ensureCosmosExportLayout();
  return path.join(getArtifactRoot(expected), testKey);
}

function writeCaseVerdict(options: {
  testKey: string;
  useCaseName: string;
  expected: RegressionCase['expected'];
  status: 'pass' | 'fail';
  correlationId: string;
  cosmosDocumentId: string | undefined;
  snapshotPath?: string;
  failureMessage?: string;
}): void {
  const caseOutputDir = getCaseOutputDir(options.expected, options.testKey);
  ensureDirectory(caseOutputDir);
  cleanupLegacyCosmosArtifacts(caseOutputDir);

  fs.writeFileSync(
    path.join(caseOutputDir, 'comparison.result.json'),
    `${JSON.stringify(
      {
        testKey: options.testKey,
        useCaseName: options.useCaseName,
        expected: options.expected,
        status: options.status,
        correlationId: options.correlationId,
        cosmosDocumentId: options.cosmosDocumentId ?? null,
        snapshotPath: options.snapshotPath ?? null,
        failureMessage: options.failureMessage ?? null,
        writtenAtUtc: new Date().toISOString(),
      },
      null,
      2
    )}\n`,
    'utf8'
  );
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function deletePath(obj: unknown, pathParts: string[]): void {
  if (!obj || typeof obj !== 'object' || pathParts.length === 0) return;

  let current: unknown = obj;
  for (let i = 0; i < pathParts.length - 1; i += 1) {
    if (!current || typeof current !== 'object') return;
    current = (current as Record<string, unknown>)[pathParts[i]];
  }

  if (current && typeof current === 'object') {
    delete (current as Record<string, unknown>)[pathParts[pathParts.length - 1]];
  }
}

function normalizeForSnapshotCompare(doc: unknown): unknown {
  const normalized = deepClone(doc);

  const topLevelIgnoredFields = [
    'reportId',
    'correlationId',
    'id',
    '_rid',
    '_self',
    '_etag',
    '_attachments',
    '_ts',
  ];

  if (normalized && typeof normalized === 'object') {
    for (const field of topLevelIgnoredFields) {
      delete (normalized as Record<string, unknown>)[field];
    }
  }

  deletePath(normalized, ['posJournal', 'transmissionHeader', 'vendorModelVersion']);
  return normalized;
}

function exportLiveCosmosDocument(
  expected: RegressionCase['expected'],
  testKey: string,
  rawJson: string
): void {
  const caseOutputDir = getCaseOutputDir(expected, testKey);
  ensureDirectory(caseOutputDir);
  cleanupLegacyCosmosArtifacts(caseOutputDir);

  fs.writeFileSync(path.join(caseOutputDir, 'actual.cosmos.raw.json'), `${rawJson}\n`, 'utf8');
}

function writeExpectedSnapshotArtifact(
  expected: RegressionCase['expected'],
  testKey: string,
  snapshotPath: string
): string {
  const snapshotRaw = fs.readFileSync(snapshotPath, 'utf8').trim();
  const caseOutputDir = getCaseOutputDir(expected, testKey);
  ensureDirectory(caseOutputDir);
  cleanupLegacyCosmosArtifacts(caseOutputDir);
  fs.writeFileSync(path.join(caseOutputDir, 'expected.snapshot.raw.json'), `${snapshotRaw}\n`, 'utf8');
  return snapshotRaw;
}

function assertProcessedSnapshotMatch(
  expected: RegressionCase['expected'],
  testKey: string,
  useCaseName: string,
  rawJson: string,
  correlationId: string,
  cosmosDocumentId: string | undefined,
  snapshotPath: string
): void {
  const snapshotRaw = writeExpectedSnapshotArtifact(expected, testKey, snapshotPath);

  const actualDoc = JSON.parse(rawJson) as unknown;
  const expectedDoc = JSON.parse(snapshotRaw) as unknown;

  const normalizedActual = normalizeForSnapshotCompare(actualDoc);
  const normalizedExpected = normalizeForSnapshotCompare(expectedDoc);

  expect(
    normalizedActual,
    `Verifying Cosmos snapshot match for ${useCaseName}. Snapshot: ${snapshotPath}`
  ).toEqual(normalizedExpected);
}

function buildBaseUrl(): string {
  const localSettings = getLocalSettings();
  const base = firstNonEmpty(
    process.env.REGRESSION_BASE_URL,
    process.env.BASE_URL,
    process.env.api_baseUri,
    localSettings.BASE_URL
  );
  if (!base) {
    throw new Error('Missing REGRESSION_BASE_URL or BASE_URL for converted CAS regression tests');
  }

  const apiRevision = (process.env.API_REVISION || '').trim();
  const withRevision = apiRevision ? `${base};rev=${apiRevision}` : base;
  return withRevision.endsWith('/') ? withRevision.slice(0, -1) : withRevision;
}

function buildTokenUrl(): string {
  const localSettings = getLocalSettings();
  const tokenUrl = firstNonEmpty(
    process.env.TOKEN_URL,
    process.env.cas_api_token_endpoint,
    localSettings.TOKEN_URL
  );
  if (!tokenUrl) {
    throw new Error('Missing TOKEN_URL for converted CAS regression tests');
  }
  return tokenUrl;
}

function getClientCredentials(): { clientId: string; clientSecret: string; scopes: string } {
  const localSettings = getLocalSettings();
  const clientId = firstNonEmpty(
    process.env.CLIENT_ID,
    process.env.cas_api_client_id,
    localSettings.CLIENT_ID
  );
  const clientSecret = firstNonEmpty(
    process.env.CLIENT_SECRET,
    process.env.cas_api_client_secret,
    localSettings.CLIENT_SECRET
  );
  const scopes = firstNonEmpty(
    process.env.SCOPES,
    process.env.cas_api_auth_scope,
    localSettings.SCOPES
  );

  if (!clientId || !clientSecret || !scopes) {
    throw new Error('Missing CLIENT_ID, CLIENT_SECRET, or SCOPES for converted CAS regression tests');
  }

  return { clientId, clientSecret, scopes };
}

function injectVendorModelVersion(xml: string, correlationId: string, useCaseName: string): string {
  const updated = xml.replace(
    /(<(?:\w+:)?VendorModelVersion>)([^<]*)(<\/(?:\w+:)?VendorModelVersion>)/i,
    `$1${correlationId}$3`
  );

  if (updated === xml) {
    throw new Error(
      `Unable to inject uniqueness token for ${useCaseName} (missing VendorModelVersion). ` +
      'CAS duplicate-detection may suppress processing for repeated static payloads.'
    );
  }

  return updated;
}

function appendUniquenessComment(xml: string, correlationId: string): string {
  // Keep payload bytes unique for CAS hash-based duplicate detection.
  return `${xml}\n<!-- cas-regression-nonce:${correlationId} -->`;
}

function extractStoreLocationId(xml: string, useCaseName: string): string {
  const match = xml.match(/<(?:\w+:)?StoreLocationID>([^<]+)<\/(?:\w+:)?StoreLocationID>/i);
  const value = match?.[1]?.trim();
  if (!value) {
    throw new Error(`Unable to parse StoreLocationID for ${useCaseName}`);
  }
  return value;
}

const tokenCache: { accessToken?: string } = {};

async function getAccessToken(): Promise<string> {
  if (tokenCache.accessToken) return tokenCache.accessToken;

  const tokenUrl = buildTokenUrl();
  const { clientId, clientSecret, scopes } = getClientCredentials();

  const form = new URLSearchParams({
    grant_type: 'client_credentials',
    scope: scopes,
    client_id: clientId,
    client_secret: clientSecret,
  });

  const response = await fetch(tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form,
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Token request failed (${response.status}): ${body}`);
  }

  const payload = (await response.json()) as { access_token?: string };
  if (!payload.access_token) {
    throw new Error('Token response does not contain access_token');
  }

  tokenCache.accessToken = payload.access_token;
  return payload.access_token;
}

if (!regressionCases.length) {
  test.describe('CAS Regression (C# converted to TS)', () => {
    test('No regression cases discovered', () => {
      test.skip(true, 'No C# regression wrappers discovered to convert');
    });
  });
} else {
  test.describe('CAS Regression (C# converted to TS)', () => {
    test.describe.configure({ mode: 'parallel' });

    regressionCases.forEach((c, index) => {
      test(`Pjr E2E - ${c.useCaseName} (${c.expected}) [${index + 1}]`, async ({ request }) => {
        const environment = (process.env.ENVIRONMENT || '').toUpperCase();
        test.skip(environment === 'PROD' || environment === 'UAT', 'Skipped in PROD/UAT to match C# TheoryWithConfigBasedSkip');

        const xmlPath = path.join(USE_CASE_ROOT, `${c.useCaseName}.xml`);
        expect(fs.existsSync(xmlPath), `Missing use case XML at ${xmlPath}`).toBeTruthy();

        const rawXml = fs.readFileSync(xmlPath, 'utf8');
        const testKey = `${String(index + 1).padStart(3, '0')}-${c.useCaseName}`;
        const caseOutputDir = getCaseOutputDir(c.expected, testKey);
        ensureDirectory(caseOutputDir);
        const correlationId = crypto.randomUUID();
        const xmlWithUniqueVendorModelVersion = injectVendorModelVersion(rawXml, correlationId, c.useCaseName);
        const xml = appendUniquenessComment(xmlWithUniqueVendorModelVersion, correlationId);
        const storeLocationId = extractStoreLocationId(xml, c.useCaseName);
        const bearerToken = await getAccessToken();
        const baseUrl = buildBaseUrl();
        let cosmosDocumentId: string | undefined;
        let snapshotPath: string | undefined;
        let blobName: string | undefined;
        let caseStatus: 'pass' | 'fail' = 'fail';
        let failureMessage: string | undefined;

        try {
          const response = await request.post(`${baseUrl}/journal`, {
            headers: {
              Authorization: `Bearer ${bearerToken}`,
              'x-correlation-id': correlationId,
              'openretailing-organization-id': 'regression-test-org',
              'openretailing-store-location-id': storeLocationId,
              'Content-Type': 'application/xml',
            },
            data: xml,
          });

          const responseBody = await response.text();
          console.log(`CORRELATION|${c.useCaseName}|${c.expected}|${correlationId}|${response.status()}|${baseUrl}/journal`);

          // This matches the first-hop C# expectation: API accepts the payload (HTTP 200).
          expect(response.status(), `Unexpected status for ${c.useCaseName}. Use case: ${c.useCaseUri}. Body: ${responseBody}`).toBe(200);

          if (c.expected === 'failed-processing' && isBlobConfigured()) {
            try {
              const blobResult = await pollForFailedProcessingBlob(correlationId);

              expect(blobResult, `No failed-processing blob found for correlationId ${correlationId} within 3 minutes`).not.toBeNull();
              expect(blobResult!.content, `Failed-processing blob should contain correlationId ${correlationId}`).toContain(correlationId);

              blobName = blobResult!.blobName;
              console.log(`BLOB|${c.useCaseName}|${c.expected}|${correlationId}|name=${blobResult!.blobName}`);
            } catch (blobError) {
              if (!isBlobAuthCertificateError(blobError)) {
                throw blobError;
              }

              // In corp-proxy environments, Azure CLI cert trust can fail; continue with Cosmos/API assertions.
              const blobErrorMessage = blobError instanceof Error ? blobError.message : String(blobError);
              console.log(`BLOB-SKIPPED|${c.useCaseName}|${c.expected}|${correlationId}|reason=auth_cert|detail=${blobErrorMessage}`);
            }
          }

          if (isCosmosConfigured()) {
            // Cosmos validation — when configured, both processed and failed-processing should produce a document.
            const cosmosResult = await pollForProcessedDocument(correlationId);

            expect(
              cosmosResult,
              `Verifying Cosmos document exists for correlationId ${correlationId} within 3 minutes. ` +
                'If CAS returns 200 but no document is created, duplicate-detection likely suppressed processing.'
            ).not.toBeNull();

            const doc = cosmosResult!.document;
            expect(doc.correlationId).toBe(correlationId);
            expect(doc.reportId).toBeTruthy();
            expect(doc.storeLocationId).toBe(storeLocationId);

            cosmosDocumentId = doc.id;
            exportLiveCosmosDocument(c.expected, testKey, cosmosResult!.rawJson);

            if (c.expected === 'processed') {
              snapshotPath = getSnapshotPathForUseCase(c.useCaseName);
              expect(doc.posJournal, `Verifying posJournal exists in Cosmos document for ${c.useCaseName}`).not.toBeNull();
              assertProcessedSnapshotMatch(c.expected, testKey, c.useCaseName, cosmosResult!.rawJson, correlationId, cosmosDocumentId, snapshotPath);
            } else {
              snapshotPath = findSnapshotPathForUseCase(c.useCaseName);
              if (snapshotPath) {
                writeExpectedSnapshotArtifact(c.expected, testKey, snapshotPath);
              }
            }

            console.log(`COSMOS|${c.useCaseName}|${c.expected}|${correlationId}|id=${doc.id}`);
          }

          if (blobName) {
            const deleted = await deleteFailedProcessingBlob(blobName);
            if (deleted) {
              console.log(`BLOB-DELETED|${c.useCaseName}|${c.expected}|${correlationId}|name=${blobName}`);
            } else {
              console.log(`BLOB-DELETE-SKIPPED|${c.useCaseName}|${c.expected}|${correlationId}|name=${blobName}|reason=permission_or_policy`);
            }
          }

          caseStatus = 'pass';
        } catch (error) {
          failureMessage = error instanceof Error ? error.message : String(error);
          throw error;
        } finally {
          if (isCosmosConfigured()) {
            writeCaseVerdict({
              testKey,
              useCaseName: c.useCaseName,
              expected: c.expected,
              status: caseStatus,
              correlationId,
              cosmosDocumentId,
              snapshotPath,
              failureMessage,
            });
          }
        }
      });
    });
  });
}
