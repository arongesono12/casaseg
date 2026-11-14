import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChatHeader } from '@/components/messaging/chat-header';
import { MessageComposer } from '@/components/messaging/message-composer';
import { MessageListHeader } from '@/components/messaging/message-list-header';
import { ConversationRow, type OpenSwipeRow } from '@/components/messaging/conversation-row';
import { PremiumButton } from '@/components/ui/premium';
import type { Conversation } from '@/features/messaging/messaging.api';
import { useAppTheme } from '@/providers/theme-context';
const samples: Conversation[] = [
  { id: 'c1', title: 'Elena Martínez', lastMessage: 'Perfecto, podemos visitar la vivienda mañana.', propertyTitle: 'Apartamento moderno en Malabo', unreadCount: 3, updatedAt: new Date().toISOString(), isOwner: false },
  { id: 'c2', title: 'Equipo CasasEG', lastMessage: 'Tu solicitud está lista para revisar.', unreadCount: 102, updatedAt: new Date().toISOString(), isOwner: false },
  { id: 'c3', title: 'María', lastMessage: 'Gracias por la información.', propertyTitle: 'Villa con jardín, Sipopo', unreadCount: 0, updatedAt: '2026-10-10T10:00:00Z', isOwner: false },
  { id: 'c4', title: 'Carlos', lastMessage: '¿Sigue disponible?', propertyTitle: 'Casa familiar, Bata', unreadCount: 0, updatedAt: '2026-11-10T10:00:00Z', isOwner: true },
];
export default function MessagingPreview() {
  const { palette } = useAppTheme();
  const [archived, setArchived] = useState(['c3']);
  const [showArchive, setShowArchive] = useState(false);
  const [chat, setChat] = useState(false);
  const [content, setContent] = useState('');
  const [sent, setSent] = useState('');
  const [action, setAction] = useState('');
  const open = useRef<OpenSwipeRow | null>(null);
  return <SafeAreaView style={[styles.screen, { backgroundColor: palette.background }]}>
    {chat ? <>
      <ChatHeader name="Elena Martínez" subtitle="Apartamento moderno en Malabo" onBack={() => setChat(false)} onEncounter={() => setAction('Visita seleccionada')} encounterLabel="Solicitar visita" onDelete={() => setAction('Eliminar seleccionado')} />
      <View style={styles.body}><Text style={{ color: palette.text }}>{action || sent || 'Hola, ¿cuándo podemos visitar la vivienda?'}</Text></View>
      <MessageComposer value={content} onChange={setContent} onSend={() => { setSent(content); setContent(''); }} canSend={Boolean(content.trim())} backgroundColor={palette.background} />
    </> : <>
      <MessageListHeader unreadCount={105} archivedCount={archived.length} showingArchive={showArchive} onToggleArchive={() => setShowArchive((value) => !value)} />
      {samples.filter((item) => showArchive === archived.includes(item.id)).map((item) => <ConversationRow key={item.id} conversation={item} palette={palette} isArchived={showArchive} onDelete={() => setAction('Eliminar seleccionado')} onToggleArchive={() => setArchived((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id])} onSwipeOpen={(row) => { if (open.current?.id !== row.id) open.current?.close(); open.current = row; }} />)}
      <View style={styles.demoControl}><PremiumButton label="Ver conversación de prueba" onPress={() => setChat(true)} /></View>
    </>}
  </SafeAreaView>;
}
const styles = StyleSheet.create({ screen: { flex: 1 }, body: { flex: 1, padding: 16 }, demoControl: { padding: 16 } });
