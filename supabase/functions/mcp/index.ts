// Supabase Edge Function "mcp": server MCP Infarm Task Manager (tahap 1, hanya membaca).
// Isi lengkapnya di server.ts (dipisah supaya bisa diuji tanpa menyalakan server). Panduan: docs/PANDUAN-MCP.md.
import { tangani } from "./server.ts";

Deno.serve(tangani);
