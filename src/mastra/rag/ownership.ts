import { MASTRA_RESOURCE_ID_KEY, RequestContext } from '@mastra/core/request-context';

type RequestContextLike = {
  requestContext?: RequestContext<Record<string, unknown>> | Record<string, unknown>;
};

const USER_ID_KEYS = ['userId', 'id', 'createdBy'] as const;

function isRequestContextInstance(
  requestContext: RequestContext<Record<string, unknown>> | Record<string, unknown>,
): requestContext is RequestContext<Record<string, unknown>> {
  return typeof (requestContext as RequestContext<Record<string, unknown>>).get === 'function';
}

function extractOwnerFromUser(value: unknown): string | undefined {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const user = value as Record<string, unknown>;
  for (const key of USER_ID_KEYS) {
    const candidate = user[key];
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate;
    }
  }

  return undefined;
}

function extractFromPlainObject(obj: Record<string, unknown>): string | undefined {
  for (const key of USER_ID_KEYS) {
    const value = obj[key];
    if (typeof value === 'string' && value.trim().length > 0) {
      return value;
    }
  }

  const fallback = obj[MASTRA_RESOURCE_ID_KEY];
  if (typeof fallback === 'string' && fallback.trim().length > 0) {
    return fallback;
  }

  if ('user' in obj) {
    return extractOwnerFromUser(obj['user']);
  }

  return undefined;
}

function extractFromRequestContext(requestContext?: RequestContext<Record<string, unknown>> | Record<string, unknown>) {
  if (!requestContext) return undefined;

  if (isRequestContextInstance(requestContext)) {
    const ctx = requestContext as RequestContext<Record<string, unknown>>;
    const explicitUserId = ctx.get('userId') as string | undefined;
    if (explicitUserId?.trim()) {
      return explicitUserId;
    }

    const embeddedUser = ctx.get('user');
    const fromUser = extractOwnerFromUser(embeddedUser);
    if (fromUser) {
      return fromUser;
    }

    const resourceId = ctx.get(MASTRA_RESOURCE_ID_KEY) as string | undefined;
    if (resourceId?.trim()) {
      return resourceId;
    }
  } else {
    const owner = extractFromPlainObject(requestContext as Record<string, unknown>);
    if (owner) {
      return owner;
    }
  }

  return undefined;
}

export function getRequestOwnerId(context?: RequestContextLike): string | undefined {
  return extractFromRequestContext(context?.requestContext);
}

export function mergeFilterWithOwner(filter: unknown, ownerId: string): Record<string, unknown> {
  const baseFilter = parseFilter(filter);
  baseFilter.createdBy = ownerId;
  return baseFilter;
}

function parseFilter(filter: unknown): Record<string, unknown> {
  if (!filter) {
    return {};
  }

  if (typeof filter === 'string') {
    try {
      const parsed = JSON.parse(filter);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error('Filter JSON must represent an object');
      }
      return { ...parsed };
    } catch (err) {
      throw new Error(`Invalid filter JSON: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (typeof filter === 'object' && !Array.isArray(filter)) {
    return { ...filter };
  }

  throw new Error('Invalid filter format: must be an object or JSON string');
}
