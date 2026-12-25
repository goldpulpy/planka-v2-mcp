import { z } from "zod";
import { plankaRequest } from "../common/utils.js";

const boardMembers = z.object({
  included: z.object({
    boardMemberships: z.array(z.object({ userId: z.string() })),
    users: z.array(z.object({ id: z.string(), username: z.string().nullish() })),
  }),
});

// Planka stores mentions as @[username](userId). Only board members can be tagged.
export async function resolveMentions(text: string, resource: "lists" | "cards", id: string) {
  const pattern = /(^|[^a-z0-9._])@([a-z0-9]+(?:[._][a-z0-9]+)*)/gi;
  if (!pattern.test(text)) return text;

  const response = await plankaRequest(`/api/${resource}/${id}`);
  const { item } = z.object({ item: z.object({ boardId: z.string() }) }).parse(response);
  const board = await plankaRequest(`/api/boards/${item.boardId}`);
  const { boardMemberships, users } = boardMembers.parse(board).included;
  const members = new Set(boardMemberships.map(({ userId }) => userId));
  const usernames = new Map<string, string>();
  for (const user of users) {
    if (user.username && members.has(user.id)) {
      usernames.set(user.username.toLowerCase(), `@[${user.username}](${user.id})`);
    }
  }

  return text.replace(pattern, (match, prefix, username: string) => {
    const mention = usernames.get(username.toLowerCase());
    return mention ? prefix + mention : match;
  });
}
