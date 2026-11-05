import type { Conversation } from '@/features/messaging/messaging.api';

/** chatId → fecha del último mensaje que había cuando se archivó. */
export type ArchivedChats = Readonly<Record<string, string>>;

export function archivedChatsStorageKey(userId: string) {
  return `casaseg.archivedChats.${userId}`;
}

export function parseArchivedChats(stored: string | null): ArchivedChats {
  if (!stored) return {};
  try {
    const parsed: unknown = JSON.parse(stored);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
  } catch {
    // Un valor corrupto no debe impedir abrir la bandeja: se empieza sin archivados.
    return {};
  }
}

export function archiveChat(archive: ArchivedChats, conversation: Pick<Conversation, 'id' | 'updatedAt'>): ArchivedChats {
  return { ...archive, [conversation.id]: conversation.updatedAt };
}

export function unarchiveChat(archive: ArchivedChats, chatId: string): ArchivedChats {
  return Object.fromEntries(Object.entries(archive).filter(([id]) => id !== chatId));
}

function hasNewerMessage(conversation: Conversation, archivedAt: string) {
  // Un chat archivado sin mensajes no tiene fecha: cualquier mensaje posterior es nuevo.
  const archivedTime = new Date(archivedAt).getTime() || 0;
  return new Date(conversation.updatedAt).getTime() > archivedTime;
}

/** Igual que "Eliminar chat", un mensaje nuevo devuelve la conversación a la bandeja. */
export function partitionConversations(conversations: readonly Conversation[], archive: ArchivedChats) {
  const inbox: Conversation[] = [];
  const archived: Conversation[] = [];
  for (const conversation of conversations) {
    const archivedAt = archive[conversation.id];
    const isArchived = archivedAt !== undefined && !hasNewerMessage(conversation, archivedAt);
    (isArchived ? archived : inbox).push(conversation);
  }
  return { inbox, archived };
}
