import { router, useLocalSearchParams } from 'expo-router';

import { ChatConversation } from '@/components/messaging/chat-conversation';

export default function ChatScreen() {
  const { conversationId, title, intent } = useLocalSearchParams<{ conversationId: string; title?: string; intent?: string }>();
  return <ChatConversation route={conversationId} title={title} intent={intent} onClose={() => router.back()} />;
}
