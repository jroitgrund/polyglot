import { z } from "zod";
import {
  APP_DATA_FILE_NAME,
  type AppData,
  DEFAULT_APP_DATA,
  parseAppData,
  serializeAppData,
} from "./appData.ts";

const FILES_URL = "https://www.googleapis.com/drive/v3/files";
const UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files";
const MULTIPART_BOUNDARY = "polyglot-boundary";

const fileListSchema = z.object({ files: z.array(z.object({ id: z.string() })) });
const createdFileSchema = z.object({ id: z.string() });

export interface StoredAppData {
  readonly fileId: string;
  readonly data: AppData;
}

export async function loadAppData(accessToken: string): Promise<StoredAppData> {
  const fileId = await findAppDataFile(accessToken);
  if (fileId === undefined) {
    const createdId = await createAppDataFile(accessToken, DEFAULT_APP_DATA);
    return { fileId: createdId, data: DEFAULT_APP_DATA };
  }
  const data = parseAppData(await readFile(accessToken, fileId));
  if (data === undefined) {
    await saveAppData(accessToken, fileId, DEFAULT_APP_DATA);
    return { fileId, data: DEFAULT_APP_DATA };
  }
  return { fileId, data };
}

export async function saveAppData(
  accessToken: string,
  fileId: string,
  data: AppData,
): Promise<void> {
  await driveFetch(accessToken, `${UPLOAD_URL}/${fileId}?uploadType=media`, {
    method: "PATCH",
    contentType: "application/json",
    body: serializeAppData(data),
  });
}

async function findAppDataFile(accessToken: string): Promise<string | undefined> {
  const query = new URLSearchParams({
    spaces: "appDataFolder",
    q: `name = '${APP_DATA_FILE_NAME}'`,
    fields: "files(id)",
  });
  const response = await driveFetch(accessToken, `${FILES_URL}?${query.toString()}`, {});
  return fileListSchema.parse(await response.json()).files[0]?.id;
}

async function readFile(accessToken: string, fileId: string): Promise<string> {
  const response = await driveFetch(accessToken, `${FILES_URL}/${fileId}?alt=media`, {});
  return response.text();
}

async function createAppDataFile(accessToken: string, data: AppData): Promise<string> {
  const metadata = JSON.stringify({ name: APP_DATA_FILE_NAME, parents: ["appDataFolder"] });
  const body = [
    `--${MULTIPART_BOUNDARY}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    metadata,
    `--${MULTIPART_BOUNDARY}`,
    "Content-Type: application/json",
    "",
    serializeAppData(data),
    `--${MULTIPART_BOUNDARY}--`,
  ].join("\r\n");
  const response = await driveFetch(accessToken, `${UPLOAD_URL}?uploadType=multipart&fields=id`, {
    method: "POST",
    contentType: `multipart/related; boundary=${MULTIPART_BOUNDARY}`,
    body,
  });
  return createdFileSchema.parse(await response.json()).id;
}

interface DriveRequest {
  readonly method?: "PATCH" | "POST";
  readonly contentType?: string;
  readonly body?: string;
}

async function driveFetch(
  accessToken: string,
  url: string,
  request: DriveRequest,
): Promise<Response> {
  const headers = new Headers({ Authorization: `Bearer ${accessToken}` });
  if (request.contentType !== undefined) {
    headers.set("Content-Type", request.contentType);
  }
  const response = await fetch(url, {
    method: request.method ?? "GET",
    headers,
    body: request.body ?? null,
  });
  if (!response.ok) {
    throw new Error(`Drive API returned ${String(response.status)} for ${url}`);
  }
  return response;
}
