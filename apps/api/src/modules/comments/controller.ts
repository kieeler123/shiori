import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";

import {
  listCommentsService,
  createCommentService,
  deleteCommentService,
} from "./service.js";

const listQuerySchema = z.object({
  itemId: z.string().uuid(),
});

const createBodySchema = z.object({
  item_id: z.string().uuid(),
  body: z.string().min(1),
});

const deleteParamsSchema = z.object({
  id: z.string().uuid(),
});

export async function listCommentsController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  const parsed = listQuerySchema.safeParse(request.query);

  if (!parsed.success) {
    return reply.code(400).send({
      error: "INVALID_QUERY",
    });
  }

  try {
    const rows = await listCommentsService(
      request.accessToken,
      parsed.data.itemId,
    );

    return reply.code(200).send(rows);
  } catch (error) {
    request.log.error({ err: error }, "Failed to list comments");

    return reply.code(500).send({
      error: "COMMENTS_LIST_FAILED",
    });
  }
}

export async function createCommentController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (!request.accessToken || !request.userId) {
    return reply.code(401).send({
      error: "UNAUTHORIZED",
    });
  }

  const parsed = createBodySchema.safeParse(request.body);

  if (!parsed.success) {
    return reply.code(400).send({
      error: "INVALID_COMMENT",
    });
  }

  try {
    const row = await createCommentService(request.accessToken, parsed.data);

    return reply.code(201).send(row);
  } catch (error) {
    request.log.error({ err: error }, "Failed to create comment");

    return reply.code(500).send({
      error: "COMMENT_CREATE_FAILED",
    });
  }
}

export async function deleteCommentController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (!request.accessToken || !request.userId) {
    return reply.code(401).send({
      error: "UNAUTHORIZED",
    });
  }

  const parsed = deleteParamsSchema.safeParse(request.params);

  if (!parsed.success) {
    return reply.code(400).send({
      error: "INVALID_COMMENT_ID",
    });
  }

  try {
    await deleteCommentService(request.accessToken, parsed.data.id);

    return reply.code(204).send();
  } catch (error) {
    request.log.error({ err: error }, "Failed to delete comment");

    return reply.code(500).send({
      error: "COMMENT_DELETE_FAILED",
    });
  }
}
