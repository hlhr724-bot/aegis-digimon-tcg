import type { AddressInfo } from "node:net";
import express from "express";
import type { CreateCustomBuildResponse, CustomBuildSummary } from "@aegis/shared/customCards/CustomBuildContracts";
import { CustomBuildKind } from "@aegis/shared/customCards/CustomBuildKind";
import type {
  CustomImageUploadResponse,
  CustomSetCard,
  OwnCustomSet,
} from "@aegis/shared/customCards/CustomSetContracts";
import { AccountStore } from "#api/accounts/AccountStore";
import { installAccountRoutes } from "#api/accounts/routes";
import { createCardBody, type CardBody } from "#api/customCards/createCardBody.fixture";
import { createFaceImage } from "#api/customCards/createFaceImage.fixture";
import { createMemoryPool } from "#api/db/memoryPool.fixture";

export type CustomCardsUser = { id: string; cookie: string };
type UserOptions = { isAdmin?: boolean };
type CallParams = { method: string; path: string; user?: CustomCardsUser; body?: unknown };
type UploadParams = { user: CustomCardsUser; setId: string; bytes: Buffer; type?: string };
type SetParams = { user: CustomCardsUser; name?: string; setCode?: string };

export type CustomCardsServer = Awaited<ReturnType<typeof startCustomCardsServer>>;

export async function startCustomCardsServer() {
  const accounts = new AccountStore(createMemoryPool());
  const app = express();
  app.use(express.json({ limit: "1mb" }));
  installAccountRoutes(app, accounts);
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  async function createUser(name: string, { isAdmin = false }: UserOptions = {}): Promise<CustomCardsUser> {
    const account = await accounts.accountForIdentity("discord", name, name);
    if (isAdmin) {
      await accounts.pool.query("UPDATE accounts SET roles=ARRAY['admin'] WHERE id=$1", [account.id]);
    }
    return { id: account.id, cookie: `aegis_session=${(await accounts.issueSession(account)).id}` };
  }

  function call({ method, path, user, body }: CallParams): Promise<Response> {
    return fetch(`${url}${path}`, {
      method,
      headers: {
        ...(user && { Cookie: user.cookie }),
        ...(body !== undefined && { "Content-Type": "application/json" }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  }

  async function read<Body>(params: CallParams): Promise<Body> {
    const response = await call(params);
    if (!response.ok) {
      throw new Error(`${params.method} ${params.path}: ${response.status} ${await response.text()}`);
    }
    return (await response.json()) as Body;
  }

  async function getFailure(params: CallParams): Promise<{ status: number; error: unknown }> {
    const response = await call(params);
    const body = (await response.json()) as { error?: unknown };
    return { status: response.status, error: body.error };
  }

  function upload({ user, setId, bytes, type = "image/jpeg" }: UploadParams): Promise<Response> {
    return fetch(`${url}/account/custom-sets/${setId}/images`, {
      method: "POST",
      headers: { Cookie: user.cookie, "Content-Type": type },
      body: new Uint8Array(bytes),
    });
  }

  function createSet({ user, name = "Tidebreakers", setCode = "TBR" }: SetParams): Promise<OwnCustomSet> {
    return read({ method: "POST", path: "/account/custom-sets", user, body: { setCode, name, description: "" } });
  }

  async function addCard({ user, setId, cardNumber = 1, ...changes }: SetTarget & Partial<CardBody>) {
    const { hash } = (await (
      await upload({ user, setId, bytes: createFaceImage({ seed: cardNumber }) })
    ).json()) as CustomImageUploadResponse;
    return read<CustomSetCard>({
      method: "PUT",
      path: `/account/custom-sets/${setId}/cards/${cardNumber}`,
      user,
      body: createCardBody({ faceImageHash: hash, ...changes }),
    });
  }

  async function createBuild({
    user,
    setId,
    kind = CustomBuildKind.PUBLISHED.value,
    notes = "",
    expectedUpdatedAt,
  }: BuildParams): Promise<CreateCustomBuildResponse> {
    const { updatedAt } = await read<OwnCustomSet>({ method: "GET", path: `/account/custom-sets/${setId}`, user });
    return read({
      method: "POST",
      path: `/account/custom-sets/${setId}/builds`,
      user,
      body: { kind, notes, expectedUpdatedAt: expectedUpdatedAt ?? updatedAt },
    });
  }

  async function publish(params: BuildParams): Promise<CustomBuildSummary> {
    const response = await createBuild(params);
    if (!response.ok) {
      throw new Error(JSON.stringify(response.blockers));
    }
    return response.build;
  }

  async function createPublishedSet(params: SetParams): Promise<string> {
    const { setId } = await createSet(params);
    await addCard({ user: params.user, setId });
    await publish({ user: params.user, setId });
    return setId;
  }

  async function createListedSet({ staff, ...params }: SetParams & { staff: CustomCardsUser }): Promise<string> {
    const setId = await createPublishedSet(params);
    await call({ method: "PUT", path: `/account/custom-sets/${setId}/listing`, user: params.user });
    await call({
      method: "POST",
      path: `/account/admin/custom-sets/${setId}/listing`,
      user: staff,
      body: { decision: "approve", expectedBuild: 1 },
    });
    return setId;
  }

  async function close(): Promise<void> {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
    await accounts.close();
  }

  return {
    url,
    accounts,
    createUser,
    call,
    read,
    getFailure,
    upload,
    createSet,
    addCard,
    createBuild,
    publish,
    createPublishedSet,
    createListedSet,
    close,
  };
}

type SetTarget = { user: CustomCardsUser; setId: string; cardNumber?: number };
type BuildParams = SetTarget & { kind?: CustomBuildKind; notes?: string; expectedUpdatedAt?: number };
