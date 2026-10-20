import type { FastifyInstance } from "fastify";

import { requireAuth } from "../../middleware/requireAuth.js";

import {
  listCommentsController,
  createCommentController,
  deleteCommentController,
} from "./controller.js";

export async function commentsRoutes(fastify: FastifyInstance) {
  fastify.get("/comments", listCommentsController);

  fastify.post(
    "/comments",
    { preHandler: requireAuth },
    createCommentController,
  );

  fastify.delete(
    "/comments/:id",
    { preHandler: requireAuth },
    deleteCommentController,
  );
}
