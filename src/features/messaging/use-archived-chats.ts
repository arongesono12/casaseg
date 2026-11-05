import { useCallback, useState } from 'react';

import { archiveChat, archivedChatsStorageKey, parseArchivedChats, unarchiveChat, type ArchivedChats } from '@/features/messaging/archived-chats';
import type { Conversation } from '@/features/messaging/messaging.api';
import { haptics } from '@/lib/haptics';
import { appStorage } from '@/lib/local-storage';

function loadArchive(userId: string) {
  return { userId, chats: parseArchivedChats(appStorage.getItem(archivedChatsStorageKey(userId))) };
}

/**
 * Archivo de conversaciones de este dispositivo. No hay columna ni RPC en el
 * backend compartido con la web, así que no se sincroniza entre dispositivos.
 */
export function useArchivedChats(userId: string) {
  const [archive, setArchive] = useState(() => loadArchive(userId));
  // La pestaña sigue montada al cambiar de cuenta: nunca se muestra el archivo de otro usuario.
  const current = archive.userId === userId ? archive : loadArchive(userId);
  if (current !== archive) setArchive(current);

  // Se parte siempre de lo guardado: dos acciones seguidas no se pisan y los
  // callbacks son estables, así las filas memorizadas no se vuelven a pintar.
  const update = useCallback((change: (chats: ArchivedChats) => ArchivedChats) => {
    const chats = change(loadArchive(userId).chats);
    appStorage.setItem(archivedChatsStorageKey(userId), JSON.stringify(chats));
    setArchive({ userId, chats });
  }, [userId]);

  const archiveConversation = useCallback((conversation: Conversation) => {
    haptics.success();
    update((chats) => archiveChat(chats, conversation));
  }, [update]);

  const unarchiveConversation = useCallback((conversation: Conversation) => {
    haptics.success();
    update((chats) => unarchiveChat(chats, conversation.id));
  }, [update]);

  return { archivedChats: current.chats, archiveConversation, unarchiveConversation };
}
