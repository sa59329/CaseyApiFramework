import { CosmosClient, type Container } from '@azure/cosmos';
import { AzureCliCredential, DefaultAzureCredential, type TokenCredential } from '@azure/identity';

// Required for corporate proxy environments with self-signed certificates.
if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === undefined) {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
}

export interface PjrCosmosDocument {
  id?: string;
  reportId?: string;
  correlationId: string;
  storeLocationId?: string;
  posJournal?: unknown;
  _rid?: string;
  _self?: string;
  _etag?: string;
  _attachments?: string;
  _ts?: number;
}

export interface CosmosQueryResult {
  rawJson: string;
  document: PjrCosmosDocument;
}

let _container: Container | null = null;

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

function buildCosmosCredential(): TokenCredential {
  const authMode = (process.env.COSMOS_AUTH_MODE ?? '').trim().toLowerCase();

  if (authMode === 'default') {
    return new DefaultAzureCredential();
  }

  if (authMode === 'azurecli') {
    return new AzureCliCredential();
  }

  // Default behavior: local uses Azure CLI identity; CI/managed identity uses DefaultAzureCredential.
  return shouldUseDefaultCredentialByEnvironment()
    ? new DefaultAzureCredential()
    : new AzureCliCredential();
}

function getCosmosConfig(): { accountName: string; databaseName: string; containerName: string } {
  const accountName =
    process.env.COSMOS_ACCOUNT_NAME?.trim() ?? '';
  const databaseName =
    process.env.COSMOS_DATABASE_NAME?.trim() ?? '';
  const containerName =
    (process.env.COSMOS_CONTAINER_NAME ?? process.env.PROCESSED_PJR_COSMOS_CONTAINER ?? 'pjr_reports').trim();

  if (!accountName || !databaseName) {
    throw new Error(
      'Missing COSMOS_ACCOUNT_NAME or COSMOS_DATABASE_NAME. Set them in .env to enable Cosmos DB validation.'
    );
  }

  return { accountName, databaseName, containerName };
}

export function isCosmosConfigured(): boolean {
  const accountName = process.env.COSMOS_ACCOUNT_NAME?.trim() ?? '';
  const databaseName = process.env.COSMOS_DATABASE_NAME?.trim() ?? '';
  return !!(accountName && databaseName);
}

function getContainer(): Container {
  if (_container) return _container;

  const { accountName, databaseName, containerName } = getCosmosConfig();
  const connectionString = process.env.COSMOS_CONNECTION_STRING?.trim();

  // Connection string takes priority — bypasses RBAC and AAD entirely.
  const client = connectionString
    ? new CosmosClient(connectionString)
    : new CosmosClient({
        endpoint: `https://${accountName}.documents.azure.com:443/`,
        aadCredentials: buildCosmosCredential(),
      });

  _container = client.database(databaseName).container(containerName);
  return _container;
}

const POLL_INTERVAL_MS = 10_000;
const DEFAULT_TIMEOUT_MS = 3 * 60 * 1000; // 3 minutes

export async function pollForProcessedDocument(
  correlationId: string,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<CosmosQueryResult | null> {
  const container = getContainer();
  const deadline = Date.now() + timeoutMs;

  const query = {
    query: 'SELECT * FROM c WHERE c.correlationId = @correlationId',
    parameters: [{ name: '@correlationId', value: correlationId }],
  };

  while (Date.now() <= deadline) {
    const { resources } = await container.items.query<PjrCosmosDocument>(query).fetchAll();

    if (resources.length > 0) {
      const doc = resources[0];
      return { rawJson: JSON.stringify(doc), document: doc };
    }

    console.log(`[Cosmos Poll] No document yet for correlationId=${correlationId}. Retrying in ${POLL_INTERVAL_MS / 1000}s...`);
    await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL_MS));
  }

  console.log(`[Cosmos Poll] Timed out waiting for correlationId=${correlationId}`);
  return null;
}
