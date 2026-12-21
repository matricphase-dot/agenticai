import { prisma } from "../lib/prisma";
import { encryptionService } from "./encryption.service";
import logger from "../lib/logger";

const RESERVED_PROVIDER_KEYS = [
  'GROQ_API_KEY', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY',
  'GEMINI_API_KEY', 'HF_API_KEY', 'HF_TOKEN'
];

const PROVIDER_DEFAULT_LIMITS: Record<string, number> = {
  groq: 25,
  google: 12,
  huggingface: 10,
  openai: 60,
  anthropic: 50,
  custom: 20,
};

function serializeTags(tags: unknown): string {
  if (Array.isArray(tags)) return JSON.stringify(tags);
  if (typeof tags === "string") return tags;
  return "[]";
}

function validatePromptForReservedSecrets(systemPrompt?: string) {
  if (!systemPrompt) return;
  for (const key of RESERVED_PROVIDER_KEYS) {
    if (systemPrompt.includes(`{{secret.${key}}}`)) {
      const error: any = new Error(`{{secret.${key}}} cannot be used in system prompts — this key is automatically injected for authentication and referencing it directly would leak it to the LLM provider as conversation content.`);
      error.status = 422;
      throw error;
    }
  }
}

export class AgentService {
  static async listAgents(filters: { userId?: string; category?: string; status?: string; isPublic?: boolean }) {
    return prisma.agent.findMany({
      where: {
        ...(filters.userId && { userId: filters.userId }),
        ...(filters.category && { category: filters.category }),
        ...(filters.status && { status: filters.status }),
        ...(filters.isPublic !== undefined && { isPublic: filters.isPublic }),
      },
      include: {
        analytics: true,
        user: {
          select: {
            name: true,
            avatar: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });
  }

  static async createAgent(userId: string, data: any) {
    const { 
      name, 
      slug, 
      description, 
      modelProvider, 
      modelName, 
      systemPrompt, 
      category, 
      pricingModel, 
      pricePerCall, 
      pricePerToken,
      isPublic,
      inputSchema,
      outputSchema,
      cpuRequired,
      ramRequired,
      gpuRequired,
      maxInvocationsPerMinute,
      tags
    } = data;

    validatePromptForReservedSecrets(systemPrompt);

    const baseSlug = (slug || name || "agent")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 50) || "agent";
    let uniqueSlug = baseSlug;
    let counter = 1;
    while (await prisma.agent.findUnique({ where: { slug: uniqueSlug } })) {
      uniqueSlug = `${baseSlug}-${counter}`;
      counter++;
    }

    return prisma.agent.create({
      data: {
        userId,
        name,
        slug: uniqueSlug,
        description,
        modelProvider,
        modelName,
        systemPrompt,
        category: String(category),
        pricingModel: String(pricingModel || 'FREE'),
        pricePerCall: pricePerCall || 0,
        pricePerToken: pricePerToken || 0,
        isPublic: isPublic ?? true,
        inputSchema: inputSchema || {},
        outputSchema: outputSchema || {},
        cpuRequired: cpuRequired || 1,
        ramRequired: ramRequired || 512,
        gpuRequired: gpuRequired || false,
        maxInvocationsPerMinute: maxInvocationsPerMinute || PROVIDER_DEFAULT_LIMITS[modelProvider] || 20,
        tags: serializeTags(tags),
        status: 'DRAFT', // Start as draft
        analytics: {
          create: {}
        }
      }
    });
  }

  static async getAgentById(id: string) {
    return prisma.agent.findUnique({
      where: { id },
      include: {
        analytics: true,
        versions: true,
        user: {
          select: {
            name: true,
            avatar: true
          }
        }
      }
    });
  }

  static async updateAgent(id: string, userId: string, data: any) {
    const agent = await prisma.agent.findUnique({ where: { id } });
    if (!agent || agent.userId !== userId) {
      throw Object.assign(new Error("Agent not found or unauthorized."), { status: agent ? 403 : 404 });
    }

    if (data.systemPrompt) {
      validatePromptForReservedSecrets(data.systemPrompt);
    }

    const { id: _id, userId: _userId, createdAt: _createdAt, analytics: _analytics, versions: _versions, ...safeData } = data;
    const updateData: any = {
      ...safeData,
      updatedAt: new Date(),
    };
    if (safeData.tags !== undefined) {
      updateData.tags = serializeTags(safeData.tags);
    }

    return prisma.agent.update({
      where: { id },
      data: updateData,
    });
  }

  static async deleteAgent(id: string, userId: string) {
    const agent = await prisma.agent.findUnique({ where: { id } });
    if (!agent || agent.userId !== userId) {
      throw Object.assign(new Error("Unauthorized"), { status: agent ? 403 : 404 });
    }
    return prisma.agent.delete({ where: { id } });
  }

  static async publish(id: string, userId: string) {
    const agent = await prisma.agent.findUnique({ where: { id } });
    if (!agent || agent.userId !== userId) {
      throw Object.assign(new Error("Unauthorized"), { status: agent ? 403 : 404 });
    }
    return prisma.agent.update({
      where: { id },
      data: { status: 'PUBLISHED', isPublic: true }
    });
  }

  static async getAnalytics(id: string) {
    const analytics = await prisma.agentAnalytics.findUnique({ where: { agentId: id } });
    if (!analytics) {
      throw Object.assign(new Error("Not found"), { status: 404 });
    }
    return analytics;
  }

  static async createVersion(id: string, userId: string, data: any) {
    const agent = await prisma.agent.findUnique({ where: { id } });
    if (!agent || agent.userId !== userId) {
      throw Object.assign(new Error("Unauthorized"), { status: agent ? 403 : 404 });
    }
    
    if (data.systemPrompt) {
      validatePromptForReservedSecrets(data.systemPrompt);
    }

    // Update current version string on agent
    await prisma.agent.update({ where: { id }, data: { currentVersion: data.version } });

    return prisma.agentVersion.create({
      data: {
        agentId: id,
        version: data.version,
        systemPrompt: data.systemPrompt || agent.systemPrompt,
        modelProvider: data.modelProvider || agent.modelProvider,
        modelName: data.modelName || agent.modelName,
        config: data.config || {},
        changelog: data.changelog,
        isActive: true
      }
    });
  }

  static async getVersions(id: string) {
    return prisma.agentVersion.findMany({
      where: { agentId: id },
      orderBy: { createdAt: "desc" }
    });
  }

  static async rollback(id: string, userId: string, versionId: string) {
    const agent = await prisma.agent.findUnique({ where: { id } });
    if (!agent || agent.userId !== userId) {
      throw Object.assign(new Error("Unauthorized"), { status: agent ? 403 : 404 });
    }
    
    const version = await prisma.agentVersion.findUnique({ where: { id: versionId } });
    if (!version || version.agentId !== id) {
      throw Object.assign(new Error("Version not found"), { status: 404 });
    }

    return prisma.agent.update({
      where: { id },
      data: {
        currentVersion: version.version,
        systemPrompt: version.systemPrompt,
        modelProvider: version.modelProvider,
        modelName: version.modelName
      }
    });
  }
}
