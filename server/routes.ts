import { Router, type Express } from "express";
import { db, schema } from "./db.js";
import { eq, desc, sql, and, gte, gt, lt, lte } from "drizzle-orm";
import type { User } from "../shared/types.js";

export function setupRoutes(app: Express) {
  const router = Router();

  // Health check
  router.get("/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // User routes
  router.get("/api/user", async (req, res) => {
    try {
      if (process.env.AUTH_DISABLED === "true") {
        // Return a default user for development with UUID
        res.json({
          id: "550e8400-e29b-41d4-a716-446655440000", // Fixed UUID for development
          email: "dev@example.com",
          name: "Development User",
          avatar: null
        });
        return;
      }

      // Check authentication
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      res.json(req.user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Workspace routes
  router.get("/api/workspaces", async (req, res) => {
    try {
      const workspaces = await db.select().from(schema.workspaces).orderBy(desc(schema.workspaces.createdAt));
      res.json(workspaces);
    } catch (error) {
      console.error("Error fetching workspaces:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.post("/api/workspaces", async (req, res) => {
    try {
      const { name, description } = req.body;
      
      if (!name) {
        return res.status(400).json({ error: "Name is required" });
      }

      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const workspaces = await db.insert(schema.workspaces).values({
        name,
        description,
        ownerId: userId,
      }).returning();
      const workspace = workspaces[0];

      res.status(201).json(workspace);
    } catch (error) {
      console.error("Error creating workspace:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Page routes
  router.get("/api/workspaces/:workspaceId/pages", async (req, res) => {
    try {
      const { workspaceId } = req.params;
      const pagesResult = await db.select()
        .from(schema.pages)
        .where(eq(schema.pages.workspaceId, workspaceId))
        .orderBy(desc(schema.pages.createdAt));
      const pages = Array.isArray(pagesResult) ? pagesResult : [];
      
      res.json(pages);
    } catch (error) {
      console.error("Error fetching pages:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.post("/api/workspaces/:workspaceId/pages", async (req, res) => {
    try {
      const { workspaceId } = req.params;
      const { title, icon, parentId } = req.body;

      if (!title) {
        return res.status(400).json({ error: "Title is required" });
      }

      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const result = await db.insert(schema.pages).values({
        title,
        icon,
        workspaceId,
        parentId,
        createdById: userId,
      }).returning();
      const page = Array.isArray(result) ? result[0] : result;

      res.status(201).json(page);
    } catch (error) {
      console.error("Error creating page:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Board routes  
  router.get("/api/workspaces/:workspaceId/boards", async (req, res) => {
    try {
      const { workspaceId } = req.params;
      const boards = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.workspaceId, workspaceId))
        .orderBy(desc(schema.boards.createdAt));
      
      res.json(boards);
    } catch (error) {
      console.error("Error fetching boards:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.post("/api/workspaces/:workspaceId/boards", async (req, res) => {
    try {
      const { workspaceId } = req.params;
      const { title, description } = req.body;

      if (!title) {
        return res.status(400).json({ error: "Title is required" });
      }

      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const [board] = await db.insert(schema.boards).values({
        title,
        description,
        workspaceId,
        createdById: userId,
      }).returning();

      res.status(201).json(board);
    } catch (error) {
      console.error("Error creating board:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Database routes
  router.get("/api/workspaces/:workspaceId/databases", async (req, res) => {
    try {
      const { workspaceId } = req.params;
      const databases = await db.select()
        .from(schema.databases)
        .where(eq(schema.databases.workspaceId, workspaceId))
        .orderBy(desc(schema.databases.createdAt));
      
      res.json(databases);
    } catch (error) {
      console.error("Error fetching databases:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.post("/api/workspaces/:workspaceId/databases", async (req, res) => {
    try {
      const { workspaceId } = req.params;
      const { name, description, schema: dbSchema } = req.body;

      if (!name) {
        return res.status(400).json({ error: "Name is required" });
      }

      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const [database] = await db.insert(schema.databases).values({
        name,
        description,
        schema: dbSchema,
        workspaceId,
        createdById: userId,
      }).returning();

      res.status(201).json(database);
    } catch (error) {
      console.error("Error creating database:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Individual page routes
  router.get("/api/pages/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const [page] = await db.select()
        .from(schema.pages)
        .where(eq(schema.pages.id, id));
      
      if (!page) {
        return res.status(404).json({ error: "Page not found" });
      }
      
      res.json(page);
    } catch (error) {
      console.error("Error fetching page:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.put("/api/pages/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const { title, icon, cover } = req.body;

      const [page] = await db.update(schema.pages)
        .set({ 
          title, 
          icon, 
          updatedAt: new Date()
        })
        .where(eq(schema.pages.id, id))
        .returning();

      if (!page) {
        return res.status(404).json({ error: "Page not found" });
      }

      res.json(page);
    } catch (error) {
      console.error("Error updating page:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Page blocks routes
  router.get("/api/pages/:id/blocks", async (req, res) => {
    try {
      const { id } = req.params;
      const blocks = await db.select()
        .from(schema.blocks)
        .where(eq(schema.blocks.pageId, id))
        .orderBy(schema.blocks.position);
      
      res.json(blocks);
    } catch (error) {
      console.error("Error fetching blocks:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.post("/api/pages/:id/blocks", async (req, res) => {
    try {
      const { id } = req.params;
      const { type, content, position, parentId } = req.body;

      if (!type) {
        return res.status(400).json({ error: "Type is required" });
      }

      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const block = await db.transaction(async (tx) => {
        // Get the next position if not specified
        let insertPosition = position;
        if (insertPosition === undefined) {
          const lastBlock = await tx.select()
            .from(schema.blocks)
            .where(eq(schema.blocks.pageId, id))
            .orderBy(desc(schema.blocks.position))
            .limit(1);
          insertPosition = lastBlock.length > 0 ? lastBlock[0].position + 1 : 0;
        }

        // Shift existing blocks at the insertion position
        await tx.update(schema.blocks)
          .set({ 
            position: sql`${schema.blocks.position} + 1`,
            updatedAt: new Date()
          })
          .where(
            and(
              eq(schema.blocks.pageId, id),
              gte(schema.blocks.position, insertPosition)
            )
          );

        // Insert the new block
        const [newBlock] = await tx.insert(schema.blocks).values({
          type,
          content,
          pageId: id,
          parentId,
          position: insertPosition,
          createdById: userId,
        }).returning();

        return newBlock;
      });

      res.status(201).json(block);
    } catch (error) {
      console.error("Error creating block:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.put("/api/blocks/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const { type, content, position } = req.body;

      const block = await db.transaction(async (tx) => {
        // Get current block info
        const [currentBlock] = await tx.select()
          .from(schema.blocks)
          .where(eq(schema.blocks.id, id));

        if (!currentBlock) {
          throw new Error("Block not found");
        }

        // If position is changing, handle reordering
        if (position !== undefined && position !== currentBlock.position) {
          const oldPosition = currentBlock.position;
          const newPosition = position;

          if (newPosition > oldPosition) {
            // Moving down: shift blocks between old and new position up
            await tx.update(schema.blocks)
              .set({ 
                position: sql`${schema.blocks.position} - 1`,
                updatedAt: new Date()
              })
              .where(
                and(
                  eq(schema.blocks.pageId, currentBlock.pageId),
                  gt(schema.blocks.position, oldPosition),
                  lte(schema.blocks.position, newPosition)
                )
              );
          } else {
            // Moving up: shift blocks between new and old position down
            await tx.update(schema.blocks)
              .set({ 
                position: sql`${schema.blocks.position} + 1`,
                updatedAt: new Date()
              })
              .where(
                and(
                  eq(schema.blocks.pageId, currentBlock.pageId),
                  gte(schema.blocks.position, newPosition),
                  lt(schema.blocks.position, oldPosition)
                )
              );
          }
        }

        // Update the block
        const [updatedBlock] = await tx.update(schema.blocks)
          .set({
            type: type || currentBlock.type,
            content: content || currentBlock.content,
            position: position !== undefined ? position : currentBlock.position,
            updatedAt: new Date(),
          })
          .where(eq(schema.blocks.id, id))
          .returning();

        return updatedBlock;
      });

      if (!block) {
        return res.status(404).json({ error: "Block not found" });
      }

      res.json(block);
    } catch (error) {
      console.error("Error updating block:", error);
      if (error.message === "Block not found") {
        return res.status(404).json({ error: "Block not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.delete("/api/blocks/:id", async (req, res) => {
    try {
      const { id } = req.params;

      await db.transaction(async (tx) => {
        // Get block info before deletion
        const [blockToDelete] = await tx.select()
          .from(schema.blocks)
          .where(eq(schema.blocks.id, id));

        if (!blockToDelete) {
          throw new Error("Block not found");
        }

        // Delete the block
        await tx.delete(schema.blocks)
          .where(eq(schema.blocks.id, id));

        // Shift remaining blocks down
        await tx.update(schema.blocks)
          .set({ 
            position: sql`${schema.blocks.position} - 1`,
            updatedAt: new Date()
          })
          .where(
            and(
              eq(schema.blocks.pageId, blockToDelete.pageId),
              gt(schema.blocks.position, blockToDelete.position)
            )
          );
      });

      res.json({ message: "Block deleted successfully" });
    } catch (error) {
      console.error("Error deleting block:", error);
      if (error.message === "Block not found") {
        return res.status(404).json({ error: "Block not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Individual board routes
  router.get("/api/boards/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, id));
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }
      
      res.json(board);
    } catch (error) {
      console.error("Error fetching board:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.get("/api/boards/:id/lists", async (req, res) => {
    try {
      const { id } = req.params;
      const lists = await db.select()
        .from(schema.boardLists)
        .where(eq(schema.boardLists.boardId, id))
        .orderBy(schema.boardLists.position);
      
      res.json(lists);
    } catch (error) {
      console.error("Error fetching board lists:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.get("/api/boards/:id/cards", async (req, res) => {
    try {
      const { id } = req.params;
      const cards = await db.select()
        .from(schema.cards)
        .innerJoin(schema.boardLists, eq(schema.cards.listId, schema.boardLists.id))
        .where(eq(schema.boardLists.boardId, id))
        .orderBy(schema.cards.position);
      
      res.json(cards.map(row => row.cards));
    } catch (error) {
      console.error("Error fetching board cards:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Board lists routes
  router.post("/api/board-lists", async (req, res) => {
    try {
      const { title, position, boardId } = req.body;

      if (!title || !boardId) {
        return res.status(400).json({ error: "Title and boardId are required" });
      }

      const [list] = await db.insert(schema.boardLists).values({
        title,
        position: position || 0,
        boardId,
      }).returning();

      res.status(201).json(list);
    } catch (error) {
      console.error("Error creating board list:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Board cards routes
  router.post("/api/board-cards", async (req, res) => {
    try {
      const { title, description, position, listId, assigneeId, dueDate, labels } = req.body;

      if (!title || !listId) {
        return res.status(400).json({ error: "Title and listId are required" });
      }

      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const [card] = await db.insert(schema.cards).values({
        title,
        description,
        position: position || 0,
        listId,
        assigneeId,
        dueDate: dueDate ? new Date(dueDate) : null,
        labels,
        createdById: userId,
      }).returning();

      res.status(201).json(card);
    } catch (error) {
      console.error("Error creating board card:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Individual database routes
  router.get("/api/databases/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const [database] = await db.select()
        .from(schema.databases)
        .where(eq(schema.databases.id, id));
      
      if (!database) {
        return res.status(404).json({ error: "Database not found" });
      }
      
      res.json(database);
    } catch (error) {
      console.error("Error fetching database:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.get("/api/databases/:id/entries", async (req, res) => {
    try {
      const { id } = req.params;
      const entries = await db.select()
        .from(schema.databaseEntries)
        .where(eq(schema.databaseEntries.databaseId, id))
        .orderBy(desc(schema.databaseEntries.createdAt));
      
      res.json(entries);
    } catch (error) {
      console.error("Error fetching database entries:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.post("/api/databases/:id/entries", async (req, res) => {
    try {
      const { id } = req.params;
      const { data } = req.body;

      if (!data) {
        return res.status(400).json({ error: "Data is required" });
      }

      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const [entry] = await db.insert(schema.databaseEntries).values({
        data,
        databaseId: id,
        createdById: userId,
      }).returning();

      res.status(201).json(entry);
    } catch (error) {
      console.error("Error creating database entry:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Mount the router
  app.use(router);
}