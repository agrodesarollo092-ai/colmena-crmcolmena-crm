import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";

export const BRAND_COOKIE = "colmena_marca";

export type Brand = {
  id: string;
  name: string;
  slug: string;
  color: string;
  website: string;
  voice: string;
  rules: string;
  bannedWords: string;
  defaultCommission: number;
  webhookKey: string;
};

export async function listBrands(): Promise<Brand[]> {
  const sql = await db();
  return (await sql`select * from brands order by created_at`) as unknown as Brand[];
}

export async function currentBrand(): Promise<Brand> {
  const brands = await listBrands();
  if (!brands.length) redirect("/ajustes?nueva=1");
  const c = await cookies();
  const id = c.get(BRAND_COOKIE)?.value;
  return brands.find((b) => b.id === id) ?? brands[0];
}
