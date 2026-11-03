import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import logger from '../../config/logger.js';

const DEFAULT_MCP_URL = 'https://mcp.6figr.com/mcp';
const DEFAULT_TIMEOUT_MS = 25000;

/**
 * Checks if JobGPT MCP integration is configured and enabled in environment.
 */
export function isJobGPTConfigured() {
  const url = process.env.JOBGPT_MCP_URL || DEFAULT_MCP_URL;
  const apiKey = (process.env.JOBGPT_API_KEY || '').trim();
  const enabled = process.env.JOBGPT_ENABLED !== 'false';
  return {
    configured: Boolean(apiKey),
    enabled,
    url,
    hasKey: Boolean(apiKey),
    keyPrefix: apiKey ? apiKey.substring(0, 4) + '...' : null,
  };
}

/**
 * Resolves the Authorization header value securely.
 * Prefers JOBGPT_AUTH_HEADER if provided, otherwise wraps JOBGPT_API_KEY with Bearer if missing.
 */
export function getAuthorizationHeader() {
  if (process.env.JOBGPT_AUTH_HEADER && process.env.JOBGPT_AUTH_HEADER.trim()) {
    return process.env.JOBGPT_AUTH_HEADER.trim();
  }
  const apiKey = (process.env.JOBGPT_API_KEY || '').trim();
  if (!apiKey) return '';
  if (apiKey.toLowerCase().startsWith('bearer ')) {
    return apiKey;
  }
  return `Bearer ${apiKey}`;
}

/**
 * Creates and connects an authenticated MCP Client to the remote JobGPT server.
 *
 * @param {Object} [options]
 * @param {number} [options.timeoutMs]
 * @returns {Promise<Client>} Connected MCP Client instance
 */
export async function createJobGPTClient(options = {}) {
  const { configured, enabled, url } = isJobGPTConfigured();

  if (!enabled) {
    throw new Error('JobGPT MCP integration is currently disabled (JOBGPT_ENABLED=false).');
  }

  if (!configured) {
    throw new Error(
      'JobGPT API key is missing. Please set JOBGPT_API_KEY in your environment or settings.'
    );
  }

  const authHeader = getAuthorizationHeader();
  const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;

  logger.debug({ endpoint: url }, '[JobGPT MCP] Connecting to remote MCP server...');

  const client = new Client({
    name: 'cold-mailing-jobgpt',
    version: '1.0.0',
  });

  const transport = new StreamableHTTPClientTransport(new URL(url), {
    requestInit: {
      headers: {
        Authorization: authHeader,
        Accept: 'application/json, text/event-stream',
      },
    },
  });

  // Connect with a strict timeout guard
  const connectPromise = client.connect(transport);
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(
      () => reject(new Error(`Connection to JobGPT MCP server at ${url} timed out after ${timeoutMs}ms`)),
      timeoutMs
    )
  );

  try {
    await Promise.race([connectPromise, timeoutPromise]);
    logger.info('[JobGPT MCP] Connected successfully to JobGPT server.');
    return client;
  } catch (err) {
    // Ensure transport is cleaned up if connect failed
    try {
      await transport.close?.();
    } catch (_) {}
    logger.error({ err: err.message }, '[JobGPT MCP] Connection failed');
    throw err;
  }
}

/**
 * Discovers and lists all tools exposed by the JobGPT MCP server.
 *
 * @returns {Promise<Array<{ name: string, description?: string, inputSchema?: Object }>>}
 */
export async function listJobGPTTools() {
  let client;
  try {
    client = await createJobGPTClient();
    const result = await client.listTools();
    return result.tools || [];
  } catch (err) {
    logger.warn({ err: err.message }, '[JobGPT MCP] Could not list tools');
    throw err;
  } finally {
    if (client) {
      try {
        await client.close();
      } catch (_) {}
    }
  }
}

/**
 * Invokes a specific tool on the JobGPT MCP server with runtime parameter validation.
 *
 * @param {string} toolName - Name of the MCP tool (e.g. search_jobs, match_jobs)
 * @param {Object} [args={}] - Arguments for the tool
 * @returns {Promise<any>} Structured parsed result
 */
export async function callJobGPTTool(toolName, args = {}) {
  let client;
  try {
    client = await createJobGPTClient();

    logger.info({ tool: toolName, argsKeys: Object.keys(args) }, '[JobGPT MCP] Calling tool');

    const response = await client.callTool({
      name: toolName,
      arguments: args,
    });

    return parseToolResult(response);
  } catch (err) {
    logger.error({ tool: toolName, err: err.message }, '[JobGPT MCP] Tool invocation failed');
    throw err;
  } finally {
    if (client) {
      try {
        await client.close();
      } catch (_) {}
    }
  }
}

/**
 * Helper to normalize MCP tool call results (content array with text or json)
 */
function parseToolResult(response) {
  if (!response) return null;

  // Standard MCP return format: { content: [ { type: 'text', text: '...' } ], isError: boolean }
  if (response.isError) {
    const errorText = response.content?.map((c) => c.text).join('\n') || 'Unknown tool error';
    throw new Error(`JobGPT Tool Error: ${errorText}`);
  }

  if (Array.isArray(response.content)) {
    // If multiple blocks or single block
    for (const item of response.content) {
      if (item.type === 'text' && typeof item.text === 'string') {
        const trimmed = item.text.trim();
        // Check if JSON
        if (
          (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
          (trimmed.startsWith('[') && trimmed.endsWith(']'))
        ) {
          try {
            return JSON.parse(trimmed);
          } catch (_) {
            // Return raw string if JSON parsing fails
            return trimmed;
          }
        }
        return trimmed;
      }
      if (item.type === 'json' && item.json) {
        return item.json;
      }
    }
  }

  return response;
}
