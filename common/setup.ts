// Global variables to store user IDs
let adminUserId: string | null = null;

import { getUser } from "../operations/users.js";
import { getUserIdByEmail } from "./utils.js";

/**
 * Resolves the user to add to newly created boards.
 *
 * This function will try the following methods in order:
 * 1. Use the cached admin user ID if available
 * 2. Use the PLANKA_ADMIN_ID environment variable if set (for backwards compatibility)
 * 3. Look up the admin user ID by email using PLANKA_ADMIN_EMAIL
 * 4. Use the API key owner or look up the agent by PLANKA_AGENT_EMAIL
 */
export async function getAdminUserId(): Promise<string | null> {
  if (adminUserId) {
    return adminUserId;
  }

  try {
    // Check for direct admin ID (for backwards compatibility)
    const directAdminId = process.env.PLANKA_ADMIN_ID;
    if (directAdminId) {
      adminUserId = directAdminId;
      return adminUserId;
    }

    // Try to get the admin ID by email
    const adminEmail = process.env.PLANKA_ADMIN_EMAIL;
    if (adminEmail) {
      const id = await getUserIdByEmail(adminEmail);
      if (id) {
        adminUserId = id;
        return adminUserId;
      }
    }

    if (process.env.PLANKA_API_KEY?.trim()) {
      const current = await getUser("me");
      adminUserId = current.id;
      return adminUserId;
    }

    // Fallback to agent email
    const agentEmail = process.env.PLANKA_AGENT_EMAIL;
    if (agentEmail) {
      const id = await getUserIdByEmail(agentEmail);
      if (id) {
        adminUserId = id;
        return adminUserId;
      }
    }

    console.error(
      "Could not determine admin user ID. Please set PLANKA_ADMIN_ID, PLANKA_ADMIN_EMAIL, PLANKA_API_KEY, or PLANKA_AGENT_EMAIL.",
    );
    return null;
  } catch (error) {
    console.error("Failed to get admin user ID:", error);
    return null;
  }
}
