import { query, queryOne, isDatabaseConfigured } from "@/lib/db";

export type StoredMessage={id:string;conversation_id:string;role:"user"|"assistant"|"system";content:string;tokens:number|null;created_at:string};

function title(message?:string){const t=(message??"").trim().replace(/\s+/g," ");return !t?"New conversation":t.length>60?`${t.slice(0,57)}...`:t;}

// Ports "conversations select own" / "conversations insert own": a conversation id from the
// request is only reused when it belongs to the signed-in user; otherwise a new one is created.
export async function getOrCreateConversation(userId:string|null|undefined,conversationId?:string|null,firstUserMessage?:string):Promise<string|null>{
  if(!userId||!isDatabaseConfigured())return null;
  try{
    if(conversationId){const existing=await queryOne<{id:string}>("SELECT id FROM chat_conversations WHERE id=$1 AND user_id=$2",[conversationId,userId]);if(existing)return existing.id;}
    const row=await queryOne<{id:string}>("INSERT INTO chat_conversations(user_id,title) VALUES($1,$2) RETURNING id",[userId,title(firstUserMessage)]);
    return row?.id??null;
  }catch{return null;}
}

// Ports "messages insert own" and "conversations update own": the message is written, and the
// conversation touched, only when the conversation belongs to userId.
export async function saveMessage(userId:string|null|undefined,id:string|null|undefined,role:"user"|"assistant"|"system",content:string,tokens?:number):Promise<void>{
  if(!userId||!id||!isDatabaseConfigured())return;
  try{
    const saved=await queryOne<{id:string}>(
      `INSERT INTO chat_messages(conversation_id,role,content,tokens)
       SELECT c.id,$3::text,$4::text,$5::int FROM chat_conversations c WHERE c.id=$1 AND c.user_id=$2
       RETURNING id`,
      [id,userId,role,content,tokens??null],
    );
    if(saved)await query("UPDATE chat_conversations SET updated_at=now() WHERE id=$1 AND user_id=$2",[id,userId]);
  }catch{/* best effort */}
}

// Ports "messages select own": only the messages of a conversation the user owns.
export async function listMessages(userId:string|null|undefined,id:string|null|undefined):Promise<StoredMessage[]>{
  if(!userId||!id||!isDatabaseConfigured())return[];
  try{
    return await query<StoredMessage>(
      `SELECT m.* FROM chat_messages m JOIN chat_conversations c ON c.id=m.conversation_id
       WHERE m.conversation_id=$1 AND c.user_id=$2 ORDER BY m.created_at`,
      [id,userId],
    );
  }catch{return[];}
}
