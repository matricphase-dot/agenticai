import { Router } from "express";
import { NodeService } from "../services/node.service";
import { authMiddleware } from "../middleware/auth.middleware";
import { auditMiddleware } from "../middleware/audit.middleware";
import { sanitizeNode } from "../lib/sanitize";

const router = Router();

router.get("/", authMiddleware, async (req: any, res, next) => {
  try {
    const nodes = await NodeService.listNodes({ userId: req.user.id });
    res.json({ success: true, data: nodes.map(sanitizeNode) });
  } catch (err) {
    next(err);
  }
});

const handleRegister = async (req: any, res: any, next: any) => {
  try {
    const result = await NodeService.registerNode(req.user.id, req.body);
    res.status(201).json({ success: true, data: sanitizeNode(result) });
  } catch (err) {
    next(err);
  }
};

router.post("/", authMiddleware, auditMiddleware, handleRegister);
router.post("/register", authMiddleware, auditMiddleware, handleRegister);

router.post("/heartbeat", async (req, res, next) => {
  try {
    await NodeService.heartbeat(req.body.nodeApiKey);
    res.json({ success: true, message: "Heartbeat recorded" });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", authMiddleware, async (req: any, res, next) => {
  try {
    const node = await NodeService.getNode(req.params.id, req.user.id);
    res.json({ success: true, data: sanitizeNode(node) });
  } catch (err) {
    next(err);
  }
});

router.put("/:id", authMiddleware, auditMiddleware, async (req: any, res, next) => {
  try {
    const node = await NodeService.updateNode(req.params.id, req.user.id, req.body);
    res.json({ success: true, data: sanitizeNode(node) });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", authMiddleware, auditMiddleware, async (req: any, res, next) => {
  try {
    await NodeService.deregisterNode(req.params.id, req.user.id);
    res.json({ success: true, message: "Node deleted" });
  } catch (err) {
    next(err);
  }
});

router.get("/:id/tasks", authMiddleware, async (req: any, res, next) => {
  try {
    const tasks = await NodeService.getNodeTasks(req.params.id, req.user.id);
    res.json({ success: true, data: tasks });
  } catch (err) {
    next(err);
  }
});

export default router;
