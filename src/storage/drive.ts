import { z } from "zod";
import { type AuthorizedRequest, authorizedFetch } from "../auth/auth.ts";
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

export async function loadAppData(): Promise<AppData> {
  const fileId = await findAppDataFile();
  const data = fileId === undefined ? undefined : parseAppData(await readFile(fileId));
  if (data === undefined) {
    await saveAppData(DEFAULT_APP_DATA);
    return DEFAULT_APP_DATA;
  }
  return data;
}

export async function saveAppData(data: AppData): Promise<void> {
  const fileId = await findAppDataFile();
  if (fileId === undefined) {
    await createAppDataFile(data);
    return;
  }
  await driveFetch(`${UPLOAD_URL}/${fileId}?uploadType=media`, {
    method: "PATCH",
    contentType: "application/json",
    body: serializeAppData(data),
  });
}

/**
 * Two devices at first start can each create a file. Every device reads and writes the oldest
 * one, so the data never switches between files.
 */
async function findAppDataFile(): Promise<string | undefined> {
  const query = new URLSearchParams({
    spaces: "appDataFolder",
    q: `name = '${APP_DATA_FILE_NAME}'`,
    orderBy: "createdTime",
    fields: "files(id)",
  });
  const response = await driveFetch(`${FILES_URL}?${query.toString()}`, {});
  return fileListSchema.parse(await response.json()).files[0]?.id;
}

async function readFile(fileId: string): Promise<string> {
  const response = await driveFetch(`${FILES_URL}/${fileId}?alt=media`, {});
  return response.text();
}

async function createAppDataFile(data: AppData): Promise<void> {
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
  await driveFetch(`${UPLOAD_URL}?uploadType=multipart`, {
    method: "POST",
    contentType: `multipart/related; boundary=${MULTIPART_BOUNDARY}`,
    body,
  });
}

async function driveFetch(url: string, request: AuthorizedRequest): Promise<Response> {
  const response = await authorizedFetch(url, request);
  if (!response.ok) {
    throw new Error(`Drive API returned ${String(response.status)} for ${url}`);
  }
  return response;
}
