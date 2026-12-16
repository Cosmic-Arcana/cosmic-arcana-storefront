import type { AgentActivityFeedV1 } from "@cosmic-arcana/sdk";

import { identitySession } from "./identity-session";

const MCP_SERVICE_URL = process.env.MCP_SERVICE_URL ?? "http://127.0.0.1:3003";

/**
 * The dashboard forwards the Identity access token; the MCP service validates it and derives the
 * viewer from `sub` instead of trusting an id supplied by the BFF.
 */
export const resolveViewer = identitySession;

export const agentActivityUrl = (path: string): string =>
  `${MCP_SERVICE_URL}/agent-activity${path}`;

export const fetchFeed = async (accessToken: string): Promise<AgentActivityFeedV1> => {
  const response = await fetch(agentActivityUrl(""), {
    headers: { authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`mcp-service-api answered ${response.status}`);
  }
  return (await response.json()) as AgentActivityFeedV1;
};
