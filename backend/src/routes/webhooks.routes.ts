import { Router } from "express";
import { WebhookService } from "../services/webhook.service";
import { authMiddleware } from "../middleware/auth.middleware";
import { auditMiddleware } from "../middleware/audit.middleware";
import { prisma } from "../lib/prisma";


const router = Router();

router.use(authMiddleware);

router.get("/", async (req: any, res, next) => {
  try {
    const webhooks = await prisma.webhook.findMany({ where: { userId: req.user.id } });
    res.json({ success: true, data: webhooks });
  } catch (err) {
    next(err);
  }
});

router.post("/", auditMiddleware, async (req: any, res, next) => {
  try {
    const webhook = await WebhookService.createWebhook(req.user.id, req.body);
    res.status(201).json({ success: true, data: webhook });
  } catch (err) {
    next(err);
  }
});

router.put("/:id", auditMiddleware, async (req: any, res, next) => {
  try {
    const existing = await prisma.webhook.findFirst({
      where: { id: req.params.id, userId: req.user.id }
    });
    if (!existing) {
      return res.status(404).json({ success: false, message: "Webhook not found" });
    }
    const updateData: any = {};
    if (req.body.name !== undefined) updateData.name = req.body.name;
    if (req.body.url !== undefined) updateData.url = req.body.url;
    if (req.body.isActive !== undefined) updateData.isActive = Boolean(req.body.isActive);
    if (req.body.events !== undefined) {
      updateData.events = Array.isArray(req.body.events)
        ? JSON.stringify(req.body.events)
        : req.body.events;
    }
    const updated = await prisma.webhook.update({
      where: { id: req.params.id },
      data: updateData
    });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", auditMiddleware, async (req: any, res, next) => {
  try {
    const existing = await prisma.webhook.findFirst({
      where: { id: req.params.id, userId: req.user.id }
    });
    if (!existing) {
      return res.status(404).json({ success: false, message: "Webhook not found" });
    }
    await prisma.webhook.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: "Webhook deleted" });
  } catch (err) {
    next(err);
  }
});

router.get("/:id/deliveries", async (req: any, res, next) => {
  try {
    const existing = await prisma.webhook.findFirst({
      where: { id: req.params.id, userId: req.user.id }
    });
    if (!existing) {
      return res.status(404).json({ success: false, message: "Webhook not found" });
    }
    const deliveries = await prisma.webhookDelivery.findMany({
      where: { webhookId: req.params.id },
      orderBy: { deliveredAt: 'desc' },
      take: 50
    });
    res.json({ success: true, data: deliveries });
  } catch (err) {
    next(err);
  }
});

export default router;
