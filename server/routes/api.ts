import { Router, type Request, type Response } from "express";
import {
  isDemoScenarioId,
  isHookEventName,
  isRoomId,
  type ApiErrorResponse,
  type ApiHealthResponse,
  type ApiHooksResponse,
  type ApiStateResponse,
  type ApiStepResponse,
  type DemoScenarioId,
  type HookEventName,
  type RawHookPayload,
  type RoomId,
} from "../../shared/protocol";
import { DemoSimulator } from "../services/demoSimulator";
import { OfficeStore } from "../state/officeStore";

export interface ApiRouterDeps {
  store: OfficeStore;
  demoSimulator: DemoSimulator;
  getWsClientsCount: () => number;
  getUptimeSec: () => number;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateOptionalString(
  value: unknown,
  fieldName: string,
  maxLength: number,
): string | null {
  if (value === undefined) return null;
  if (typeof value !== "string") {
    return `${fieldName} must be a string`;
  }
  if (value.length > maxLength) {
    return `${fieldName} exceeds max length of ${maxLength}`;
  }
  return null;
}

function validateHookBody(body: Record<string, unknown>): string | null {
  if (!isHookEventName(body.hookEventName)) {
    return "Invalid or missing hookEventName";
  }

  const stringChecks = [
    validateOptionalString(body.conversationId, "conversationId", 128),
    validateOptionalString(
      body.parentConversationId,
      "parentConversationId",
      128,
    ),
    validateOptionalString(body.modelName, "modelName", 80),
    validateOptionalString(body.agentName, "agentName", 80),
    validateOptionalString(body.detail, "detail", 500),
    validateOptionalString(body.terminationReason, "terminationReason", 80),
  ];
  for (const err of stringChecks) {
    if (err) return err;
  }

  if (body.roomHint !== undefined && !isRoomId(body.roomHint)) {
    return "Invalid roomHint";
  }
  if (body.fromRoomHint !== undefined && !isRoomId(body.fromRoomHint)) {
    return "Invalid fromRoomHint";
  }

  if (body.toolCall !== undefined) {
    if (!isPlainObject(body.toolCall)) {
      return "toolCall must be an object";
    }
    const nameErr = validateOptionalString(
      body.toolCall.name,
      "toolCall.name",
      80,
    );
    if (nameErr) return nameErr;
    if (
      body.toolCall.args !== undefined &&
      !isPlainObject(body.toolCall.args)
    ) {
      return "toolCall.args must be an object";
    }
  }

  if (body.error !== undefined && body.error !== null) {
    if (typeof body.error === "string") {
      if (body.error.length > 500) {
        return "error exceeds max length of 500";
      }
    } else if (isPlainObject(body.error)) {
      const msgErr = validateOptionalString(
        body.error.message,
        "error.message",
        500,
      );
      if (msgErr) return msgErr;
      const codeErr = validateOptionalString(body.error.code, "error.code", 80);
      if (codeErr) return codeErr;
    } else {
      return "error must be a string, object, or null";
    }
  }

  return null;
}

function sendError(res: Response, status: number, error: string): void {
  const payload: ApiErrorResponse = { ok: false, error };
  res.status(status).json(payload);
}

export function createApiRouter(deps: ApiRouterDeps): Router {
  const router = Router();
  const { store, demoSimulator, getWsClientsCount, getUptimeSec } = deps;

  router.get("/health", (_req: Request, res: Response) => {
    const payload: ApiHealthResponse = {
      ok: true,
      service: "ai-office-3d-server",
      version: "0.1.0",
      uptimeSec: getUptimeSec(),
      wsClients: getWsClientsCount(),
    };
    res.json(payload);
  });

  router.get("/state", (_req: Request, res: Response) => {
    res.json(store.getSnapshot());
  });

  router.post("/hooks", (req: Request, res: Response) => {
    if (!isPlainObject(req.body)) {
      sendError(res, 400, "Request body must be a JSON object");
      return;
    }

    const validationError = validateHookBody(req.body);
    if (validationError) {
      sendError(res, 400, validationError);
      return;
    }

    const raw: RawHookPayload = {
      ...(req.body as unknown as RawHookPayload),
      source: "hook",
    };
    const { event } = store.ingestHook(raw);
    const payload: ApiHooksResponse = { ok: true, event };
    res.json(payload);
  });

  router.post("/demo/start", (req: Request, res: Response) => {
    const body = isPlainObject(req.body) ? req.body : {};

    let scenarioId: DemoScenarioId | undefined;
    if (body.scenarioId !== undefined) {
      if (!isDemoScenarioId(body.scenarioId)) {
        sendError(res, 400, "Invalid scenarioId");
        return;
      }
      scenarioId = body.scenarioId;
    }

    let intervalMs: number | undefined;
    if (body.intervalMs !== undefined) {
      if (
        typeof body.intervalMs !== "number" ||
        !Number.isFinite(body.intervalMs)
      ) {
        sendError(res, 400, "Invalid intervalMs");
        return;
      }
      intervalMs = body.intervalMs;
    }

    const state = demoSimulator.start(scenarioId, intervalMs);
    const payload: ApiStateResponse = { ok: true, state };
    res.json(payload);
  });

  router.post("/demo/stop", (_req: Request, res: Response) => {
    const state = demoSimulator.stop();
    const payload: ApiStateResponse = { ok: true, state };
    res.json(payload);
  });

  router.post("/demo/step", (req: Request, res: Response) => {
    const body = isPlainObject(req.body) ? req.body : {};

    let scenarioId: DemoScenarioId | undefined;
    if (body.scenarioId !== undefined) {
      if (!isDemoScenarioId(body.scenarioId)) {
        sendError(res, 400, "Invalid scenarioId");
        return;
      }
      scenarioId = body.scenarioId;
    }

    let roomId: RoomId | undefined;
    if (body.roomId !== undefined) {
      if (!isRoomId(body.roomId)) {
        sendError(res, 400, "Invalid roomId");
        return;
      }
      roomId = body.roomId;
    }

    let hookEventName: HookEventName | undefined;
    if (body.hookEventName !== undefined) {
      if (!isHookEventName(body.hookEventName)) {
        sendError(res, 400, "Invalid hookEventName");
        return;
      }
      hookEventName = body.hookEventName;
    }

    let toolName: string | undefined;
    if (body.toolName !== undefined) {
      if (typeof body.toolName !== "string") {
        sendError(res, 400, "Invalid toolName");
        return;
      }
      toolName = body.toolName.slice(0, 80);
    }

    let isError: boolean | undefined;
    if (body.isError !== undefined) {
      if (typeof body.isError !== "boolean") {
        sendError(res, 400, "Invalid isError");
        return;
      }
      isError = body.isError;
    }

    const { event, state } = demoSimulator.step({
      scenarioId,
      roomId,
      hookEventName,
      toolName,
      isError,
    });
    const payload: ApiStepResponse = { ok: true, event, state };
    res.json(payload);
  });

  router.post("/reset", (_req: Request, res: Response) => {
    demoSimulator.stop();
    const state = store.reset();
    const payload: ApiStateResponse = { ok: true, state };
    res.json(payload);
  });

  return router;
}
