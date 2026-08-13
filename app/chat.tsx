import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { io, Socket } from 'socket.io-client';

type User = {
  id: string;
  name: string;
  username: string;
  profilePicture?: string | null;
};

type MessageStatus =
  | 'sent'
  | 'delivered'
  | 'read';

type Message = {
  id: string;
  text: string;
  mine: boolean;
  senderId: string;
  status: MessageStatus;
  createdAt?: string;
  attachmentData?: string | null;
  attachmentType?: string | null;
  attachmentName?: string | null;
};

const SERVER_URL =
  'https://messaging-server-147q.onrender.com';

export default function ChatScreen() {
  const insets = useSafeAreaInsets();

  const { name } = useLocalSearchParams<{
    name?: string;
  }>();

  const chatName =
    name || 'Unknown';

  const [message, setMessage] =
    useState('');

  const [selectedImage, setSelectedImage] =
    useState<{
      uri: string;
      base64: string;
      fileName?: string;
    } | null>(null);

  const [messages, setMessages] =
    useState<Message[]>([]);

  const [socket, setSocket] =
    useState<Socket | null>(null);

  const [conversationId, setConversationId] =
    useState<string | null>(null);

  const [currentUserId, setCurrentUserId] =
    useState<string | null>(null);

  const [otherUserId, setOtherUserId] =
    useState<string | null>(null);

  const [otherUserProfilePicture, setOtherUserProfilePicture] =
    useState<string | null>(null);

  const [otherUserOnline, setOtherUserOnline] =
    useState(false);
const [lastSeen, setLastSeen] =
  useState<string | null>(null);

  const conversationIdRef =
    useRef<string | null>(null);

  const currentUserIdRef =
    useRef<string | null>(null);

  const otherUserIdRef =
    useRef<string | null>(null);

  // =====================================================
  // SET UP CHAT
  // =====================================================

  useEffect(() => {
    let mounted = true;
    let newSocket: Socket | null = null;

    const setupChat = async () => {
      try {
        console.log(
          '🚀 Setting up chat with:',
          chatName
        );

        // -------------------------------------------------
        // CURRENT USER
        // -------------------------------------------------

        const storedUser =
          (await AsyncStorage.getItem(
            'currentUser'
          )) ||
          (await AsyncStorage.getItem(
            'user'
          ));

        if (!storedUser) {
          console.log(
            '❌ No logged-in user found'
          );

          router.replace('/login');
          return;
        }

        const currentUser: User =
          JSON.parse(storedUser);

        const myUserId =
          String(currentUser.id);

        currentUserIdRef.current =
          myUserId;

        if (mounted) {
          setCurrentUserId(
            myUserId
          );
        }

        console.log(
          '👤 Current user:',
          currentUser
        );

        // -------------------------------------------------
        // LOAD USERS
        // -------------------------------------------------

        console.log(
          '👥 Loading users...'
        );

        const usersResponse =
          await fetch(
            `${SERVER_URL}/users`
          );

        if (!usersResponse.ok) {
          throw new Error(
            `Users request failed: ${usersResponse.status}`
          );
        }

        const usersData =
          await usersResponse.json();

        const users: User[] =
          usersData.users || [];

        console.log(
          '👥 Users loaded:',
          users
        );

        // -------------------------------------------------
        // FIND OTHER USER
        // -------------------------------------------------

        const otherUser =
          users.find(
            (user) =>
              user.name
                .toLowerCase() ===
              chatName
                .toLowerCase()
          );

        if (!otherUser) {
          console.log(
            '❌ Could not find user:',
            chatName
          );

          return;
        }

        const otherId =
          String(otherUser.id);

        otherUserIdRef.current =
          otherId;

        if (mounted) {
          setOtherUserId(
            otherId
          );

          setOtherUserProfilePicture(
            otherUser.profilePicture || null
          );
        }

        console.log(
          '👤 Other user:',
          otherUser
        );

        // -------------------------------------------------
        // CREATE / FIND CONVERSATION
        // -------------------------------------------------

        console.log(
          '💬 Creating/finding conversation...'
        );

        const conversationResponse =
          await fetch(
            `${SERVER_URL}/conversations`,
            {
              method: 'POST',

              headers: {
                'Content-Type':
                  'application/json',
              },

              body: JSON.stringify({
                user1Id:
                  myUserId,

                user2Id:
                  otherId,
              }),
            }
          );

        if (
          !conversationResponse.ok
        ) {
          const errorText =
            await conversationResponse.text();

          throw new Error(
            `Conversation request failed: ${conversationResponse.status} ${errorText}`
          );
        }

        const conversationData =
          await conversationResponse.json();

        const realConversationId =
          String(
            conversationData.conversationId
          );

        conversationIdRef.current =
          realConversationId;

        if (mounted) {
          setConversationId(
            realConversationId
          );
        }

        console.log(
          '✅ Real conversation:',
          realConversationId
        );

        // -------------------------------------------------
        // LOAD MESSAGE HISTORY
        // -------------------------------------------------

        const historyResponse =
          await fetch(
            `${SERVER_URL}/conversations/${encodeURIComponent(
              realConversationId
            )}/messages`
          );

        if (!historyResponse.ok) {
          throw new Error(
            `Message history failed: ${historyResponse.status}`
          );
        }

        const historyData =
          await historyResponse.json();

        const history =
          historyData.messages ||
          historyData ||
          [];

        console.log(
          '📚 Message history:',
          historyData
        );

        const formattedMessages:
          Message[] =
          history.map(
            (item: any) => {
              const senderId =
                String(
                  item.senderId ??
                    item.sender_id ??
                    ''
                );

              return {
                id: String(
                  item.id
                ),

                text:
                  item.text,

                senderId,

                mine:
                  senderId ===
                  myUserId,

                // Historical messages are
                // treated as read.
                status: 'read',

                createdAt:
                  item.createdAt ??
                  item.created_at,

                attachmentData:
                  item.attachmentData ??
                  item.attachment_data ??
                  null,

                attachmentType:
                  item.attachmentType ??
                  item.attachment_type ??
                  null,

                attachmentName:
                  item.attachmentName ??
                  item.attachment_name ??
                  null,
              };
            }
          );

        if (mounted) {
          setMessages(
            formattedMessages
          );
        }

        // -------------------------------------------------
        // CONNECT SOCKET.IO
        // -------------------------------------------------

        console.log(
          '🔌 Connecting to server...'
        );

        newSocket = io(
          SERVER_URL,
          {
            transports: [
              'websocket',
            ],

            reconnection: true,
          }
        );

        if (mounted) {
          setSocket(
            newSocket
          );
        }

        // -------------------------------------------------
        // CONNECT
        // -------------------------------------------------

        newSocket.on(
          'connect',
          () => {
            console.log(
              '✅ Connected:',
              newSocket?.id
            );

            // Tell server who this socket
            // belongs to.
            newSocket?.emit(
              'identify_user',
              myUserId
            );

            // Join conversation.
            console.log(
              '🏠 Joining conversation:',
              realConversationId
            );

            newSocket?.emit(
              'join_conversation',
              realConversationId
            );

            // Mark conversation as read.
            newSocket?.emit(
              'mark_conversation_read',
              realConversationId
            );
          }
        );

        // -------------------------------------------------
        // ONLINE USERS
        // -------------------------------------------------
const userResponse = await fetch(
  `${SERVER_URL}/users/${encodeURIComponent(otherId)}`
);

if (userResponse.ok) {
  const userData = await userResponse.json();

  const serverUser =
    userData.user || userData;

  if (mounted) {
    setLastSeen(
      serverUser.lastSeen ?? null
    );
  }
}
        newSocket.on(
          'presence_state',
          ({
            onlineUserIds,
          }) => {
            const isOnline =
              Array.isArray(
                onlineUserIds
              ) &&
              onlineUserIds.some(
                (id: string) =>
                  String(id) ===
                  otherId
              );

            console.log(
              '🟢 Other user online:',
              isOnline
            );

            if (mounted) {
              setOtherUserOnline(
                isOnline
              );
            }
          }
        );

        // -------------------------------------------------
        // PRESENCE UPDATE
        // -------------------------------------------------

        newSocket.on(
  'presence_update',
  async ({
    userId,
    isOnline,
  }) => {
    if (
      String(userId) !==
      otherId
    ) {
      return;
    }

    console.log(
      '🟢 Presence update:',
      userId,
      isOnline
    );

    if (mounted) {
      setOtherUserOnline(
        Boolean(isOnline)
      );
    }

    // User just went offline.
    // The server updates last_seen during disconnect,
    // so wait briefly and retry the profile request.
    if (!isOnline) {
      try {
        await new Promise(resolve =>
          setTimeout(resolve, 500)
        );

        let latestLastSeen: string | null = null;

        for (let attempt = 0; attempt < 4; attempt++) {
          const response =
            await fetch(
              `${SERVER_URL}/users/${encodeURIComponent(
                otherId
              )}?t=${Date.now()}`
            );

          if (response.ok) {
            const data =
              await response.json();

            const serverUser =
              data.user || data;

            console.log(
              `🕘 Last seen attempt ${attempt + 1}:`,
              serverUser.lastSeen
            );

            if (serverUser.lastSeen) {
              latestLastSeen =
                serverUser.lastSeen;
              break;
            }
          } else {
            console.log(
              '❌ Failed to refresh last seen:',
              response.status
            );
          }

          await new Promise(resolve =>
            setTimeout(resolve, 500)
          );
        }

        if (mounted) {
          setLastSeen(
            latestLastSeen
          );
        }

        console.log(
          '✅ FINAL LAST SEEN:',
          latestLastSeen
        );
      } catch (error) {
        console.error(
          '❌ Last seen refresh error:',
          error
        );
      }
    }
  }
);
        // -------------------------------------------------
        // RECEIVE MESSAGE
        // -------------------------------------------------

        newSocket.on(
          'receive_message',
          (serverMessage: any) => {
            console.log(
              '📩 Message received:',
              serverMessage
            );

            const receivedConversationId =
              String(
                serverMessage.conversationId ??
                  serverMessage.conversation_id
              );

            if (
              receivedConversationId !==
              realConversationId
            ) {
              return;
            }

            const receivedSenderId =
              String(
                serverMessage.senderId ??
                  serverMessage.sender_id ??
                  ''
              );

            const messageId =
              String(
                serverMessage.id
              );

            const isMine =
              receivedSenderId ===
              myUserId;

            const newMessage:
              Message = {
                id: messageId,

                text:
                  serverMessage.text,

                senderId:
                  receivedSenderId,

                mine: isMine,

                status: isMine
                  ? 'sent'
                  : 'delivered',

                createdAt:
                  serverMessage.createdAt ??
                  serverMessage.created_at,

                attachmentData:
                  serverMessage.attachmentData ??
                  serverMessage.attachment_data ??
                  null,

                attachmentType:
                  serverMessage.attachmentType ??
                  serverMessage.attachment_type ??
                  null,

                attachmentName:
                  serverMessage.attachmentName ??
                  serverMessage.attachment_name ??
                  null,
              };

            setMessages(
              (currentMessages) => {
                const alreadyExists =
                  currentMessages.some(
                    (item) =>
                      item.id ===
                      messageId
                  );

                if (
                  alreadyExists
                ) {
                  return currentMessages;
                }

                return [
                  ...currentMessages,
                  newMessage,
                ];
              }
            );

            // Someone else sent the message.
            // Since this chat is currently open,
            // tell server it was delivered/read.
            if (!isMine) {
              newSocket?.emit(
                'message_delivered',
                messageId
              );

              newSocket?.emit(
                'message_read',
                messageId
              );
            }
          }
        );

        // -------------------------------------------------
        // MESSAGE STATUS
        // -------------------------------------------------

        newSocket.on(
          'message_status',
          ({
            messageId,
            status,
          }) => {
            console.log(
              '✓ STATUS UPDATE:',
              messageId,
              status
            );

            setMessages(
              (currentMessages) =>
                currentMessages.map(
                  (item) =>
                    item.id ===
                    String(
                      messageId
                    )
                      ? {
                          ...item,
                          status:
                            status as MessageStatus,
                        }
                      : item
                )
            );
          }
        );

        // -------------------------------------------------
        // MESSAGE ERROR
        // -------------------------------------------------

        newSocket.on(
          'message_error',
          ({
            error,
          }) => {
            console.error(
              '❌ Message error:',
              error
            );
          }
        );

        // -------------------------------------------------
        // SOCKET ERROR
        // -------------------------------------------------

        newSocket.on(
          'connect_error',
          (error) => {
            console.error(
              '❌ Socket error:',
              error.message
            );
          }
        );

        // -------------------------------------------------
        // DISCONNECT
        // -------------------------------------------------

        newSocket.on(
          'disconnect',
          (reason) => {
            console.log(
              '🔌 Disconnected:',
              reason
            );

            if (mounted) {
              setOtherUserOnline(
                false
              );
            }
          }
        );
      } catch (error) {
        console.error(
          '❌ Chat setup error:',
          error
        );
      }
    };

    setupChat();

    return () => {
      mounted = false;

      if (newSocket) {
        console.log(
          '🔌 Disconnecting from server...'
        );

        newSocket.disconnect();
      }
    };
  }, [chatName]);

  const formatLastSeen = (value: string | null) => {
  if (!value) {
    return 'last seen recently';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'last seen recently';
  }

  const now = new Date();

  const sameDay =
    date.toDateString() === now.toDateString();

  if (sameDay) {
    return `last seen today at ${date.toLocaleTimeString(
      [],
      {
        hour: 'numeric',
        minute: '2-digit',
      }
    )}`;
  }

  const yesterday = new Date(now);
  yesterday.setDate(
    now.getDate() - 1
  );

  if (
    date.toDateString() ===
    yesterday.toDateString()
  ) {
    return `last seen yesterday at ${date.toLocaleTimeString(
      [],
      {
        hour: 'numeric',
        minute: '2-digit',
      }
    )}`;
  }

  return `last seen ${date.toLocaleDateString(
    [],
    {
      day: 'numeric',
      month: 'short',
    }
  )} at ${date.toLocaleTimeString(
    [],
    {
      hour: 'numeric',
      minute: '2-digit',
    }
  )}`;
};

  // =====================================================
  // PICK IMAGE
  // =====================================================

  const pickImage = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        console.log('❌ Photo library permission denied');
        return;
      }

      const result =
        await ImagePicker.launchImageLibraryAsync({
          mediaTypes:
            ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          quality: 0.7,
          base64: true,
        });

      if (result.canceled) {
        return;
      }

      const asset = result.assets?.[0];

      if (!asset?.uri || !asset.base64) {
        console.log('❌ Image data unavailable');
        return;
      }

      setSelectedImage({
        uri: asset.uri,
        base64: asset.base64,
        fileName: asset.fileName || 'image.jpg',
      });

      console.log('🖼️ Image selected');
    } catch (error) {
      console.error('❌ Image picker error:', error);
    }
  };

  // =====================================================
  // SEND MESSAGE
  // =====================================================

  const sendMessage = () => {
    console.log(
      '🟢 BUTTON PRESSED FROM UI'
    );

    const trimmedMessage =
      message.trim();

    const hasImage =
      Boolean(selectedImage?.base64);

    if (!trimmedMessage && !hasImage) {
      console.log(
        '❌ Cannot send: empty message'
      );
      return;
    }

    if (!socket || !socket.connected) {
      console.log(
        '❌ Cannot send: socket unavailable'
      );
      return;
    }

    if (!conversationIdRef.current ||
        !currentUserIdRef.current) {
      console.log(
        '❌ Cannot send: missing IDs'
      );
      return;
    }

    const messageData = {
      conversationId:
        conversationIdRef.current,
      senderId:
        currentUserIdRef.current,
      text: trimmedMessage,
      attachmentData: hasImage
        ? `data:image/jpeg;base64,${selectedImage?.base64}`
        : null,
      attachmentType: hasImage
        ? 'image'
        : null,
      attachmentName: hasImage
        ? selectedImage?.fileName || 'image.jpg'
        : null,
    };

    console.log(
      '📨 Sending message with attachment:',
      Boolean(messageData.attachmentData)
    );

    socket.emit(
      'send_message',
      messageData
    );

    setMessage('');
    setSelectedImage(null);
  };

  // =====================================================
  // RENDER MESSAGE TICK
  // =====================================================

  const renderMessageStatus = (
    item: Message
  ) => {
    if (!item.mine) {
      return null;
    }

    if (
      item.status === 'read'
    ) {
      return (
        <Text
          style={
            styles.readStatus
          }
        >
          ✓✓
        </Text>
      );
    }

    if (
      item.status ===
      'delivered'
    ) {
      return (
        <Text
          style={
            styles.deliveredStatus
          }
        >
          ✓✓
        </Text>
      );
    }

    return (
      <Text
        style={
          styles.sentStatus
        }
      >
        ✓
      </Text>
    );
  };

  // =====================================================
  // UI
  // =====================================================

  return (
    <SafeAreaView
      style={styles.container}
    >
      <KeyboardAvoidingView
        style={styles.container}
        behavior={
          Platform.OS === 'ios'
            ? 'padding'
            : 'height'
        }
      >

        {/* HEADER */}

        <View
          style={styles.header}
        >
          <Pressable
            onPress={() =>
              router.back()
            }
            style={
              styles.backButton
            }
          >
            <Text
              style={
                styles.backText
              }
            >
              ‹
            </Text>
          </Pressable>

          {otherUserProfilePicture ? (
            <Image
              source={{
                uri: otherUserProfilePicture,
              }}
              style={
                styles.headerAvatarImage
              }
            />
          ) : (
            <View
              style={
                styles.headerAvatar
              }
            >
              <Text
                style={
                  styles.avatarText
                }
              >
                {chatName
                  .charAt(0)
                  .toUpperCase()}
              </Text>
            </View>
          )}

          <View
            style={
              styles.headerInfo
            }
          >
            <Text
              style={
                styles.headerName
              }
            >
              {chatName}
            </Text>

           <Text
  style={[
    styles.onlineText,
    !otherUserOnline &&
      styles.offlineText,
  ]}
>
  {otherUserOnline
    ? '● online'
    : `○ ${formatLastSeen(lastSeen)}`}
</Text>
          </View>
        </View>

        {/* MESSAGES */}

        <FlatList
          data={messages}
          keyExtractor={(item) =>
            item.id
          }
          contentContainerStyle={
            styles.messages
          }
          renderItem={({
            item,
          }) => (
            <View
              style={[
                styles.messageBubble,
                item.mine
                  ? styles.myMessage
                  : styles.theirMessage,
              ]}
            >
              <View
                style={
                  styles.messageRow
                }
              >
                {item.attachmentData ? (
                  <Image
                    source={{
                      uri: item.attachmentData,
                    }}
                    style={styles.attachmentImage}
                    resizeMode="cover"
                  />
                ) : null}

                {item.text ? (
                  <Text
                    style={styles.messageText}
                  >
                    {item.text}
                  </Text>
                ) : null}

                {item.mine && (
                  <View
                    style={
                      styles.statusContainer
                    }
                  >
                    {renderMessageStatus(
                      item
                    )}
                  </View>
                )}
              </View>
            </View>
          )}
        />

        {/* MESSAGE INPUT */}

        {selectedImage ? (
          <View style={styles.attachmentPreview}>
            <Image
              source={{ uri: selectedImage.uri }}
              style={styles.previewImage}
            />
            <Pressable
              onPress={() => setSelectedImage(null)}
              style={styles.removeAttachmentButton}
            >
              <Text style={styles.removeAttachmentText}>×</Text>
            </Pressable>
          </View>
        ) : null}

        <View
          style={[
            styles.inputArea,
            {
              paddingBottom: insets.bottom + 8,
            },
          ]}
        >
          <Pressable
            onPress={pickImage}
            hitSlop={10}
            style={styles.attachButton}
          >
            <Text style={styles.attachText}>📎</Text>
          </Pressable>

          <TextInput
            value={message}
            onChangeText={
              setMessage
            }
            placeholder="Type a message..."
            placeholderTextColor="#8696A0"
            style={styles.input}
            multiline
          />

          <Pressable
            onPress={sendMessage}
            hitSlop={10}
            style={
              styles.sendButton
            }
          >
            <Text
              style={
                styles.sendText
              }
            >
              ➤
            </Text>
          </Pressable>
        </View>

      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// =====================================================
// STYLES
// =====================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor:
      '#0B141A',
  },

  // ---------------------------------------------------
  // HEADER
  // ---------------------------------------------------

  header: {
    height: 70,
    backgroundColor:
      '#202C33',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },

  backButton: {
    width: 40,
    alignItems: 'center',
    justifyContent:
      'center',
  },

  backText: {
    color: '#FFFFFF',
    fontSize: 38,
    fontWeight: '300',
  },

  headerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor:
      '#128C7E',
    alignItems: 'center',
    justifyContent:
      'center',
  },

  headerAvatarImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },

  avatarText: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '700',
  },

  headerInfo: {
    marginLeft: 12,
  },

  headerName: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
  },

  onlineText: {
    color: '#25D366',
    fontSize: 12,
    marginTop: 2,
  },

  offlineText: {
    color: '#8696A0',
  },

  // ---------------------------------------------------
  // MESSAGES
  // ---------------------------------------------------

  messages: {
    padding: 16,
    flexGrow: 1,
    justifyContent:
      'flex-end',
  },

  messageBubble: {
    maxWidth: '78%',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    marginVertical: 4,
  },

  myMessage: {
    alignSelf: 'flex-end',
    backgroundColor:
      '#005C4B',
  },

  theirMessage: {
    alignSelf: 'flex-start',
    backgroundColor:
      '#202C33',
  },

  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },

  messageText: {
    color: '#FFFFFF',
    fontSize: 15,
    lineHeight: 21,
    flexShrink: 1,
  },

  // ---------------------------------------------------
  // MESSAGE STATUS
  // ---------------------------------------------------

  statusContainer: {
    marginLeft: 7,
    paddingBottom: 1,
  },

  sentStatus: {
    color: '#8696A0',
    fontSize: 14,
    fontWeight: '800',
  },

  deliveredStatus: {
    color: '#D9E1E5',
    fontSize: 14,
    fontWeight: '800',
  },

  readStatus: {
    color: '#53BDEB',
    fontSize: 14,
    fontWeight: '800',
  },

  // ---------------------------------------------------
  // INPUT
  // ---------------------------------------------------

  inputArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor:
      '#202C33',
  },

  input: {
    flex: 1,
    backgroundColor:
      '#2A3942',
    color: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 100,
  },

  attachmentImage: {
    width: 220,
    height: 220,
    borderRadius: 10,
    marginBottom: 5,
  },

  attachmentPreview: {
    height: 90,
    backgroundColor: '#202C33',
    padding: 8,
    position: 'relative',
  },

  previewImage: {
    width: 74,
    height: 74,
    borderRadius: 8,
  },

  removeAttachmentButton: {
    position: 'absolute',
    left: 72,
    top: 2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#111B21',
    alignItems: 'center',
    justifyContent: 'center',
  },

  removeAttachmentText: {
    color: '#FFFFFF',
    fontSize: 20,
    lineHeight: 22,
  },

  attachButton: {
    width: 42,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },

  attachText: {
    fontSize: 23,
  },

  sendButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor:
      '#25D366',
    alignItems: 'center',
    justifyContent:
      'center',
    marginLeft: 8,
  },

  sendText: {
    color: '#FFFFFF',
    fontSize: 24,
  },
});