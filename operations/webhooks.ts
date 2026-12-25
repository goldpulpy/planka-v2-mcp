import { z } from "zod";
import { plankaRequest } from "../common/utils.js";

const scopeId = z.string().trim().min(1).nullable().optional();
export const WebhookOptionsSchema = z.object({
  name: z.string().trim().min(1).max(128).optional(),
  url: z
    .string()
    .url()
    .regex(/^https?:\/\//i)
    .max(2048)
    .optional(),
  projectId: scopeId.describe("Project scope, or null to remove it"),
  boardId: scopeId.describe("Board scope, or null to remove it"),
  userId: scopeId.describe("Acting user scope, or null to remove it"),
});

type WebhookOptions = z.infer<typeof WebhookOptionsSchema>;

// Planka includes the webhook access token in its responses. Return only public settings.
const webhook = WebhookOptionsSchema.extend({
  id: z.string(),
  events: z.array(z.string()).nullish(),
  excludedEvents: z.array(z.string()).nullish(),
});

export async function getWebhooks() {
  const response = await plankaRequest("/api/webhooks");
  return z.object({ items: z.array(webhook) }).parse(response).items;
}

// Older servers silently ignore scope fields, which would create an instance-wide webhook.
async function requireScopedWebhooks() {
  const response = await plankaRequest("/api/bootstrap", { skipAuth: true });
  const { item } = z.object({ item: z.object({ version: z.string() }) }).parse(response);
  const [major, minor = 0] = item.version.split(".").map(Number);
  if (major !== 2 || !(minor >= 3)) {
    throw new Error("Scoped webhooks require Planka 2.3 or later");
  }
}

export async function createWebhook(options: WebhookOptions) {
  if (!options.name || !options.url) throw new Error("name and url are required");
  if (!options.projectId && !options.boardId && !options.userId) {
    throw new Error("Specify a projectId, boardId or userId for the webhook");
  }
  await requireScopedWebhooks();
  const response = await plankaRequest("/api/webhooks", { method: "POST", body: options });
  return z.object({ item: webhook }).parse(response).item;
}

export async function updateWebhook(id: string, options: WebhookOptions, allowUnscoped = false) {
  if (!Object.keys(options).length) throw new Error("Provide a webhook setting to update");
  await requireScopedWebhooks();
  if (
    !allowUnscoped &&
    (options.projectId === null || options.boardId === null || options.userId === null)
  ) {
    const current = (await getWebhooks()).find((hook) => hook.id === id);
    if (!current) throw new Error("Webhook not found");
    const updated = { ...current, ...options };
    if (!updated.projectId && !updated.boardId && !updated.userId) {
      throw new Error(
        "Set allowUnscoped to true to remove the last scope and receive instance-wide events",
      );
    }
  }
  const response = await plankaRequest(`/api/webhooks/${id}`, { method: "PATCH", body: options });
  return z.object({ item: webhook }).parse(response).item;
}

export async function deleteWebhook(id: string) {
  await plankaRequest(`/api/webhooks/${id}`, { method: "DELETE" });
  return { success: true };
}
