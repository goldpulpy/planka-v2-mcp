/**
 * @fileoverview Comment operations for the MCP Kanban server
 *
 * This module provides functions for interacting with comments in the Planka Kanban board,
 * including creating, retrieving, updating, and deleting comments on cards.
 * Updated for Planka v2.0.
 */

import { z } from "zod";
import { PlankaCommentSchema } from "../common/types.js";
import { plankaRequest } from "../common/utils.js";
import { resolveMentions } from "./mentions.js";

// Schema definitions
/**
 * Schema for creating a new comment
 * @property {string} cardId - The ID of the card to create the comment on
 * @property {string} text - The text content of the comment
 */
export const CreateCommentSchema = z.object({
  cardId: z.string().describe("Card ID"),
  text: z.string().describe("Comment text"),
  replyToId: z.string().optional().describe("Comment to reply to on the same card"),
});

/**
 * Schema for retrieving comments from a card
 * @property {string} cardId - The ID of the card to get comments from
 */
export const GetCommentsSchema = z.object({
  cardId: z.string().describe("Card ID"),
});

/**
 * Schema for retrieving a specific comment
 * @property {string} id - The ID of the comment to retrieve
 */
export const GetCommentSchema = z.object({
  cardId: z.string().describe("Card ID"),
  id: z.string().describe("Comment ID"),
});

/**
 * Schema for updating a comment
 * @property {string} id - The ID of the comment to update
 * @property {string} text - The new text content for the comment
 */
export const UpdateCommentSchema = z.object({
  id: z.string().describe("Comment ID"),
  cardId: z.string().optional().describe("Card ID for resolving mentions"),
  text: z.string().describe("Comment text"),
});

/**
 * Schema for deleting a comment
 * @property {string} id - The ID of the comment to delete
 */
export const DeleteCommentSchema = z.object({
  id: z.string().describe("Comment ID"),
});

// Type exports
export type CreateCommentOptions = z.infer<typeof CreateCommentSchema>;
export type UpdateCommentOptions = z.infer<typeof UpdateCommentSchema>;

// Response schemas
const CommentsResponseSchema = z.object({
  items: z.array(PlankaCommentSchema),
  included: z
    .object({
      users: z.array(z.object({ id: z.string(), username: z.string().nullish() })).optional(),
    })
    .optional(),
});

const CommentResponseSchema = z.object({
  item: PlankaCommentSchema,
  included: z.record(z.string(), z.any()).optional(),
});

// Function implementations
/**
 * Creates a new comment on a card
 *
 * @param {CreateCommentOptions} options - Options for creating the comment
 * @returns {Promise<object>} The created comment
 */
export async function createComment(options: CreateCommentOptions) {
  try {
    let text = await resolveMentions(options.text, "cards", options.cardId);
    if (options.replyToId) {
      const { comment, author } = await findComment(options.cardId, options.replyToId);
      if (!author?.username)
        throw new Error("Cannot reply to a comment whose author has no username");
      const mention = `@[${author.username}](${comment.userId})`;
      if (!text.startsWith(mention)) text = `${mention} ${text}`;
    }
    const response = await plankaRequest(`/api/cards/${options.cardId}/comments`, {
      method: "POST",
      body: {
        text,
      },
    });
    const parsedResponse = CommentResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to create comment: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * Retrieves all comments for a specific card
 *
 * @param {string} cardId - The ID of the card
 * @returns {Promise<Array<object>>} Array of comments
 */
export async function getComments(cardId: string) {
  const comments: z.infer<typeof PlankaCommentSchema>[] = [];
  try {
    for await (const { items } of commentPages(cardId)) {
      comments.push(...items);
      if (items.length < 50) break;
    }
    return comments;
  } catch (error) {
    if (comments.length) throw error;
    console.error(`Error getting comments for card ${cardId}:`, error);
    return [];
  }
}

/**
 * Retrieves a specific comment by ID
 *
 * Planka API: There is no dedicated GET /api/comments/:id endpoint.
 * Comments are fetched via GET /api/cards/:cardId/comments and filtered by ID.
 *
 * @param {string} cardId - The ID of the card the comment belongs to
 * @param {string} id - The ID of the comment
 * @returns {Promise<object>} The requested comment
 */
export async function getComment(cardId: string, id: string) {
  const { comment } = await findComment(cardId, id);
  return comment;
}

async function* commentPages(cardId: string) {
  let beforeId: string | undefined;
  const path = `/api/cards/${cardId}/comments`;
  while (true) {
    const response = await plankaRequest(
      beforeId ? `${path}?beforeId=${encodeURIComponent(beforeId)}` : path,
    );
    const page = CommentsResponseSchema.parse(response);
    const lastId = page.items.at(-1)?.id;
    if (!lastId) return;
    if (beforeId === lastId) throw new Error("Planka repeated the same comment page");
    yield page;
    beforeId = lastId;
  }
}

async function findComment(cardId: string, id: string) {
  for await (const { items, included } of commentPages(cardId)) {
    const comment = items.find((item) => item.id === id);
    if (comment) {
      const author = included?.users?.find((user) => user.id === comment.userId);
      return { comment, author };
    }
  }
  throw new Error(`Comment ${id} not found on card ${cardId}`);
}

/**
 * Updates a comment's text content
 *
 * @param {string} id - The ID of the comment to update
 * @param {Partial<Omit<UpdateCommentOptions, "id">>} options - The properties to update
 * @returns {Promise<object>} The updated comment
 */
export async function updateComment(
  id: string,
  options: Partial<Omit<UpdateCommentOptions, "id">>,
) {
  try {
    let text = options.text;
    if (text && options.cardId && text.includes("@")) {
      await getComment(options.cardId, id);
      text = await resolveMentions(text, "cards", options.cardId);
    }
    const response = await plankaRequest(`/api/comments/${id}`, {
      method: "PATCH",
      body: { text },
    });
    const parsedResponse = CommentResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to update comment: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * Deletes a comment by ID
 *
 * @param {string} id - The ID of the comment to delete
 * @returns {Promise<{success: boolean}>} Success indicator
 */
export async function deleteComment(id: string) {
  try {
    await plankaRequest(`/api/comments/${id}`, {
      method: "DELETE",
    });
    return { success: true };
  } catch (error) {
    throw new Error(
      `Failed to delete comment: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
