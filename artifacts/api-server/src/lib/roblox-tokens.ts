import { eq } from "drizzle-orm";
import { db, pool, robloxConnectionsTable } from "@workspace/db";
import { decryptSecret, encryptSecret } from "./token-crypto";

type ConnectionTokens = {
  id: string;
  accessToken: string | null;
  refreshToken: string | null;
  accessTokenEncrypted: string | null;
  refreshTokenEncrypted: string | null;
};

export async function sealTokenPair(accessToken: string | null, refreshToken: string | null) {
  return {
    accessToken: null,
    refreshToken: null,
    accessTokenEncrypted: accessToken ? await encryptSecret(accessToken) : null,
    refreshTokenEncrypted: refreshToken ? await encryptSecret(refreshToken) : null,
  };
}

export async function readConnectionTokens(connection: ConnectionTokens): Promise<{
  accessToken: string | null;
  refreshToken: string | null;
}> {
  const accessToken = (await decryptSecret(connection.accessTokenEncrypted)) ?? connection.accessToken;
  const refreshToken = (await decryptSecret(connection.refreshTokenEncrypted)) ?? connection.refreshToken;
  if (connection.accessToken || connection.refreshToken) {
    const sealed = await sealTokenPair(accessToken, refreshToken);
    await db.update(robloxConnectionsTable).set(sealed).where(eq(robloxConnectionsTable.id, connection.id));
  }
  return { accessToken, refreshToken };
}

export async function sealStoredRobloxTokens(): Promise<void> {
  const rows = await pool.query<ConnectionTokens>(
    `select id, access_token as "accessToken", refresh_token as "refreshToken",
            access_token_encrypted as "accessTokenEncrypted", refresh_token_encrypted as "refreshTokenEncrypted"
     from roblox_connections
     where access_token is not null or refresh_token is not null`,
  );
  for (const row of rows.rows) {
    await readConnectionTokens(row);
  }
}
