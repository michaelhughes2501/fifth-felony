import { query, isDatabaseConfigured } from "@/lib/db";
// Ports "audit insert authenticated": only actions by a signed-in actor are recorded, and actor_id is
// always the session user passed in by server code. Reads are admin-only (src/app/api/admin/logs).
export async function logAudit(e:{actorId?:string|null;action:string;target?:string;meta?:Record<string,unknown>;ip?:string}):Promise<void>{if(!e.actorId||!isDatabaseConfigured())return;try{await query("INSERT INTO audit_logs(actor_id,action,target,meta,ip) VALUES($1,$2,$3,$4,$5)",[e.actorId??null,e.action,e.target??null,JSON.stringify(e.meta??{}),e.ip??null]);}catch{/* audit logging is best effort */}}
