import { BlobServiceClient, type ContainerClient } from '@azure/storage-blob';
import { AzureCliCredential, DefaultAzureCredential, type TokenCredential } from '@azure/identity';

export interface FailedProcessingBlobResult {
  blobName: string;
  content: string;
}

let _container: ContainerClient | null = null;

function hasRealValue(value: string | undefined): boolean {
  const trimmed = value?.trim() ?? '';
  if (!trimmed) return false;

  const normalized = trimmed.toLowerCase();
  return !(
    normalized.startsWith('set_real_') ||
    normalized.startsWith('replace_with_') ||
    normalized.startsWith('actual_')
  );
}

function shouldUseDefaultCredentialByEnvironment(): boolean {
  const isCi = (process.env.CI ?? '').trim().toLowerCase() === 'true';
  const hasManagedIdentityHints = !!(
    process.env.IDENTITY_ENDPOINT ||
    process.env.MSI_ENDPOINT ||
    process.env.AZURE_CLIENT_ID
  );
  const hasServicePrincipalSecrets = !!(
    process.env.AZURE_TENANT_ID &&
    process.env.AZURE_CLIENT_ID &&
    process.env.AZURE_CLIENT_SECRET
  );

  return isCi || hasManagedIdentityHints || hasServicePrincipalSecrets;
}

function buildBlobCredential(): TokenCredential {
  const authMode = (process.env.BLOB_AUTH_MODE ?? process.env.COSMOS_AUTH_MODE ?? '').trim().toLowerCase();

  if (authMode === 'default') {
    return new DefaultAzureCredential();
  }

  if (authMode === 'azurecli') {
    return new AzureCliCredential();
  }

  return shouldUseDefaultCredentialByEnvironment()
    ? new DefaultAzureCredential()
    : new AzureCliCredential();
}

function getBlobConfig(): { endpoint: string; containerName: string } {
  const endpoint = (process.env.RAW_STORAGE_ENDPOINT ?? '').trim();
  const containerName = (process.env.FAILED_PROCESSING_CONTAINER ?? 'failed-processing').trim();

  if (!endpoint) {
    throw new Error('Missing RAW_STORAGE_ENDPOINT. Set it in env to enable Blob validation.');
  }

  return { endpoint, containerName };
}

export function isBlobConfigured(): boolean {
  const endpoint = (process.env.RAW_STORAGE_ENDPOINT ?? '').trim();
  if (!endpoint) return false;

  const authMode = (process.env.BLOB_AUTH_MODE ?? process.env.COSMOS_AUTH_MODE ?? '').trim().toLowerCase();
  const hasManagedIdentityHints = hasRealValue(process.env.IDENTITY_ENDPOINT) || hasRealValue(process.env.MSI_ENDPOINT);
  const hasServicePrincipalSecrets =
    hasRealValue(process.env.AZURE_TENANT_ID) &&
    hasRealValue(process.env.AZURE_CLIENT_ID) &&
    hasRealValue(process.env.AZURE_CLIENT_SECRET);

  if (authMode === 'azurecli') {
    return true;
  }

  if (authMode === 'default') {
    return hasManagedIdentityHints || hasServicePrincipalSecrets;
  }

  return hasManagedIdentityHints || hasServicePrincipalSecrets || !hasRealValue(process.env.AZURE_CLIENT_ID);
}

function getContainer(): ContainerClient {
  if (_container) return _container;

  const { endpoint, containerName } = getBlobConfig();
  const credential = buildBlobCredential();
  const serviceClient = new BlobServiceClient(endpoint, credential);

  _container = serviceClient.getContainerClient(containerName);
  return _container;
}

const POLL_INTERVAL_MS = 10_000;
const DEFAULT_TIMEOUT_MS = 3 * 60 * 1000;

export async function pollForFailedProcessingBlob(
  correlationId: string,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<FailedProcessingBlobResult | null> {
  const container = getContainer();
  const deadline = Date.now() + timeoutMs;
  const blobName = `${correlationId}.json`;

  while (Date.now() <= deadline) {
    const blobClient = container.getBlobClient(blobName);
    const exists = await blobClient.exists();

    if (exists) {
      const response = await blobClient.download();
      const content = await streamToString(response.readableStreamBody);
      return { blobName, content };
    }

    console.log(`[Blob Poll] Blob not found yet for correlationId=${correlationId}. Retrying in ${POLL_INTERVAL_MS / 1000}s...`);
    await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL_MS));
  }

  console.log(`[Blob Poll] Timed out waiting for failed-processing blob for correlationId=${correlationId}`);
  return null;
}

export async function deleteFailedProcessingBlob(blobName: string): Promise<boolean> {
  const container = getContainer();
  const blobClient = container.getBlobClient(blobName);

  try {
    await blobClient.deleteIfExists();
    return true;
  } catch (error) {
    const strictDelete = (process.env.BLOB_DELETE_STRICT ?? '').trim().toLowerCase() === 'true';

    if (strictDelete) {
      throw error;
    }

    return false;
  }
}

async function streamToString(stream: NodeJS.ReadableStream | undefined): Promise<string> {
  if (!stream) return '';

  const chunks: Buffer[] = [];
  return new Promise((resolve, reject) => {
    stream.on('data', chunk => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    stream.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    stream.on('error', reject);
  });
}
