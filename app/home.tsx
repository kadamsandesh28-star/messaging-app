import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { io, Socket } from 'socket.io-client';

type CurrentUser = {
  id: string;
  name: string;
  username: string;
  profilePicture?: string | null;
};

type Conversation = {
  conversationId: string;

  otherUser: {
    id: string;
    name: string;
    username: string;
    profilePicture?: string | null;
  };

  lastMessage: {
    id: string;
    text: string;
    senderId: string;
    createdAt: string;
  } | null;

  unreadCount?: number;
};

type ReceivedMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  sender?: string;
  text: string;
  createdAt: string;
};

const SERVER_URL = 'https://messaging-server-147q.onrender.com';

export default function HomeScreen() {
  const [currentUser, setCurrentUser] =
    useState<CurrentUser | null>(null);

  const [conversations, setConversations] =
    useState<Conversation[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const socketRef =
    useRef<Socket | null>(null);

  // =====================================================
  // SOCKET SETUP
  // =====================================================

  const setupSocket = (
    userConversations: Conversation[]
  ) => {
    if (socketRef.current) {
      return;
    }

    console.log(
      '🔌 Home: Connecting to server...'
    );

    const socket = io(SERVER_URL, {
      transports: ['websocket'],
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log(
        '✅ Home socket connected:',
        socket.id
      );

      userConversations.forEach(
        (conversation) => {
          console.log(
            '🏠 Home joining conversation:',
            conversation.conversationId
          );

          socket.emit(
            'join_conversation',
            conversation.conversationId
          );
        }
      );
    });

    socket.on(
      'receive_message',
      (message: ReceivedMessage) => {
        console.log(
          '📩 HOME MESSAGE RECEIVED:',
          message
        );

        setConversations(
          (currentConversations) => {
            const conversationIndex =
              currentConversations.findIndex(
                (conversation) =>
                  conversation.conversationId ===
                  message.conversationId
              );

            if (conversationIndex === -1) {
              console.log(
                'ℹ️ Message belongs to a conversation not currently in list'
              );

              return currentConversations;
            }

            const oldConversation =
              currentConversations[
                conversationIndex
              ];

            const isMyMessage =
              message.senderId ===
              currentUser?.id;

            const updatedConversation:
              Conversation = {
                ...oldConversation,

                lastMessage: {
                  id: message.id,
                  text: message.text,
                  senderId:
                    message.senderId,
                  createdAt:
                    message.createdAt,
                },

                unreadCount:
                  isMyMessage
                    ? oldConversation.unreadCount || 0
                    : (oldConversation.unreadCount ||
                        0) + 1,
              };

            const updatedConversations = [
              ...currentConversations,
            ];

            updatedConversations.splice(
              conversationIndex,
              1
            );

            updatedConversations.unshift(
              updatedConversation
            );

            return updatedConversations;
          }
        );
      }
    );

    socket.on(
      'disconnect',
      () => {
        console.log(
          '🔌 Home socket disconnected'
        );
      }
    );

    socket.on(
      'connect_error',
      (error) => {
        console.error(
          '❌ Home socket error:',
          error.message
        );
      }
    );
  };

  // =====================================================
  // LOAD DATA
  // =====================================================

  const loadHome = async () => {
    try {
      console.log(
        '🏠 Loading Messages screen...'
      );

      const savedUser =
        await AsyncStorage.getItem(
          'currentUser'
        );

      if (!savedUser) {
        console.log(
          '❌ No logged-in user found'
        );

        router.replace('/login');
        return;
      }

      let user: CurrentUser =
        JSON.parse(savedUser);

      // Get latest profile information.
      try {
        const profileResponse =
          await fetch(
            `${SERVER_URL}/users/${user.id}`
          );

        if (profileResponse.ok) {
          const profileData =
            await profileResponse.json();

          if (profileData.user) {
            user = {
              ...user,
              ...profileData.user,
            };

            await AsyncStorage.setItem(
              'currentUser',
              JSON.stringify(user)
            );
          }
        }
      } catch (profileError) {
        console.log(
          '⚠️ Could not refresh profile:',
          profileError
        );
      }

      setCurrentUser(user);

      console.log(
        '👤 Current user:',
        user
      );

      console.log(
        '💬 Loading conversations for:',
        user.id
      );

      const response =
        await fetch(
          `${SERVER_URL}/users/${user.id}/conversations`
        );

      if (!response.ok) {
        throw new Error(
          `Conversation request failed: ${response.status}`
        );
      }

      const data =
        await response.json();

      const loadedConversations:
        Conversation[] =
        (data.conversations || []).map(
          (conversation: Conversation) => ({
            ...conversation,
            unreadCount: 0,
          })
        );

      console.log(
        '💬 Conversations loaded:',
        loadedConversations
      );

      setConversations(
        loadedConversations
      );

      setupSocket(
        loadedConversations
      );
    } catch (error) {
      console.error(
        '❌ Failed to load Messages:',
        error
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // =====================================================
  // LOAD WHEN SCREEN OPENS
  // =====================================================

  useFocusEffect(
    useCallback(() => {
      loadHome();
    }, [])
  );

  // =====================================================
  // CLEAN UP SOCKET
  // =====================================================

  useEffect(() => {
    return () => {
      console.log(
        '🔌 Closing Home socket...'
      );

      socketRef.current?.disconnect();

      socketRef.current = null;
    };
  }, []);

  // =====================================================
  // REFRESH
  // =====================================================

  const refreshChats = () => {
    setRefreshing(true);
    loadHome();
  };

  // =====================================================
  // LOGOUT
  // =====================================================

  const logout = async () => {
    try {
      console.log(
        '🚪 Logging out...'
      );

      socketRef.current?.disconnect();
      socketRef.current = null;

      await AsyncStorage.removeItem(
        'currentUser'
      );

      await AsyncStorage.removeItem(
        'user'
      );

      setCurrentUser(null);
      setConversations([]);

      console.log(
        '✅ Logged out successfully'
      );

      router.replace('/login');
    } catch (error) {
      console.error(
        '❌ Logout failed:',
        error
      );
    }
  };

  // =====================================================
  // OPEN CONVERSATION
  // =====================================================

  const openConversation = (
    conversation: Conversation
  ) => {
    console.log(
      '💬 Opening conversation:',
      conversation.conversationId
    );

    setConversations(
      (currentConversations) =>
        currentConversations.map(
          (item) =>
            item.conversationId ===
            conversation.conversationId
              ? {
                  ...item,
                  unreadCount: 0,
                }
              : item
        )
    );

    router.push({
      pathname: '/chat',
      params: {
        name:
          conversation.otherUser.name,
      },
    });
  };

  // =====================================================
  // FORMAT TIME
  // =====================================================

  const formatTime = (
    dateString: string | null
  ) => {
    if (!dateString) {
      return '';
    }

    const date =
      new Date(dateString);

    if (
      Number.isNaN(
        date.getTime()
      )
    ) {
      return '';
    }

    return date.toLocaleTimeString(
      [],
      {
        hour: 'numeric',
        minute: '2-digit',
      }
    );
  };

  // =====================================================
  // LOADING
  // =====================================================

  if (loading) {
    return (
      <View
        style={
          styles.loadingContainer
        }
      >
        <ActivityIndicator
          size="large"
          color="#25D366"
        />

        <Text
          style={styles.loadingText}
        >
          Loading messages...
        </Text>
      </View>
    );
  }

  // =====================================================
  // SCREEN
  // =====================================================

  return (
    <View style={styles.container}>

      {/* HEADER */}

      <View style={styles.header}>
        <View
          style={styles.headerLeft}
        >
          <Text style={styles.title}>
            Messages
          </Text>

          {currentUser && (
            <Text
              style={
                styles.currentUser
              }
            >
              Logged in as{' '}
              {currentUser.name}
            </Text>
          )}
        </View>

        <View
          style={
            styles.headerButtons
          }
        >

          {/* PROFILE */}

          <Pressable
            style={
              styles.profileButton
            }
            onPress={() => {
              console.log(
                '👤 Opening Profile'
              );

              router.push(
                '/profile'
              );
            }}
          >
            {currentUser?.profilePicture ? (
              <Image
                source={{
                  uri:
                    currentUser.profilePicture,
                }}
                style={
                  styles.profileButtonImage
                }
              />
            ) : (
              <Text
                style={
                  styles.profileButtonText
                }
              >
                👤
              </Text>
            )}
          </Pressable>

          {/* LOGOUT */}

          <Pressable
            style={
              styles.logoutButton
            }
            onPress={logout}
          >
            <Text
              style={
                styles.logoutText
              }
            >
              Logout
            </Text>
          </Pressable>

          {/* NEW CHAT */}

          <Pressable
            style={styles.newButton}
            onPress={() => {
              console.log(
                '➕ Opening New Chat'
              );

              router.push(
                '/new-chat'
              );
            }}
          >
            <Text
              style={
                styles.newButtonText
              }
            >
              ＋
            </Text>
          </Pressable>

        </View>
      </View>

      {/* CHAT LIST */}

      <FlatList
        data={conversations}
        keyExtractor={(item) =>
          item.conversationId
        }
        refreshing={refreshing}
        onRefresh={refreshChats}
        ListEmptyComponent={
          <View
            style={
              styles.emptyContainer
            }
          >
            <Text
              style={
                styles.emptyTitle
              }
            >
              No conversations yet
            </Text>

            <Text
              style={
                styles.emptyText
              }
            >
              Tap ＋ to start a new
              chat.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const otherUser =
            item.otherUser;

          const lastMessage =
            item.lastMessage;

          const isMine =
            lastMessage?.senderId ===
            currentUser?.id;

          const unreadCount =
            item.unreadCount || 0;

          return (
            <Pressable
              style={[
                styles.chat,
                unreadCount > 0 &&
                  styles.unreadChat,
              ]}
              onPress={() =>
                openConversation(
                  item
                )
              }
            >

              {/* AVATAR */}

              {otherUser.profilePicture ? (
                <Image
                  source={{
                    uri:
                      otherUser.profilePicture,
                  }}
                  style={
                    styles.avatarImage
                  }
                />
              ) : (
                <View
                  style={styles.avatar}
                >
                  <Text
                    style={
                      styles.avatarText
                    }
                  >
                    {otherUser.name
                      .charAt(0)
                      .toUpperCase()}
                  </Text>
                </View>
              )}

              {/* CHAT INFORMATION */}

              <View
                style={
                  styles.chatInfo
                }
              >
                <View
                  style={
                    styles.chatTop
                  }
                >
                  <Text
                    style={[
                      styles.name,
                      unreadCount > 0 &&
                        styles.unreadName,
                    ]}
                  >
                    {otherUser.name}
                  </Text>

                  <View
                    style={
                      styles.timeArea
                    }
                  >
                    {lastMessage && (
                      <Text
                        style={[
                          styles.time,
                          unreadCount > 0 &&
                            styles.unreadTime,
                        ]}
                      >
                        {formatTime(
                          lastMessage.createdAt
                        )}
                      </Text>
                    )}
                  </View>
                </View>

                <View
                  style={
                    styles.messageRow
                  }
                >
                  <Text
                    style={[
                      styles.message,
                      unreadCount > 0 &&
                        styles.unreadMessage,
                    ]}
                    numberOfLines={1}
                  >
                    {lastMessage
                      ? `${
                          isMine
                            ? 'You: '
                            : ''
                        }${
                          lastMessage.text
                        }`
                      : 'No messages yet'}
                  </Text>

                  {/* UNREAD BADGE */}

                  {unreadCount > 0 && (
                    <View
                      style={
                        styles.unreadBadge
                      }
                    >
                      <Text
                        style={
                          styles.unreadBadgeText
                        }
                      >
                        {unreadCount >
                        99
                          ? '99+'
                          : unreadCount}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

// =====================================================
// STYLES
// =====================================================

const styles =
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor:
        '#0B141A',
    },

    loadingContainer: {
      flex: 1,
      backgroundColor:
        '#0B141A',
      alignItems: 'center',
      justifyContent:
        'center',
    },

    loadingText: {
      color: '#8696A0',
      marginTop: 12,
      fontSize: 14,
    },

    header: {
      paddingTop: 65,
      paddingHorizontal: 20,
      paddingBottom: 18,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent:
        'space-between',
    },

    headerLeft: {
      flex: 1,
    },

    headerButtons: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    title: {
      color: '#FFFFFF',
      fontSize: 30,
      fontWeight: '700',
    },

    currentUser: {
      color: '#8696A0',
      fontSize: 12,
      marginTop: 3,
    },

    profileButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor:
        '#202C33',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 8,
      overflow: 'hidden',
    },

    profileButtonImage: {
      width: 42,
      height: 42,
      borderRadius: 21,
    },

    profileButtonText: {
      fontSize: 20,
    },

    logoutButton: {
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: 18,
      backgroundColor:
        '#202C33',
      marginRight: 8,
    },

    logoutText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '600',
    },

    newButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor:
        '#25D366',
      alignItems: 'center',
      justifyContent:
        'center',
    },

    newButtonText: {
      color: '#FFFFFF',
      fontSize: 28,
      lineHeight: 30,
    },

    chat: {
      flexDirection: 'row',
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor:
        '#202C33',
    },

    unreadChat: {
      backgroundColor:
        '#101C22',
    },

    avatar: {
      width: 54,
      height: 54,
      borderRadius: 27,
      backgroundColor:
        '#128C7E',
      alignItems: 'center',
      justifyContent:
        'center',
      marginRight: 14,
    },

    avatarImage: {
      width: 54,
      height: 54,
      borderRadius: 27,
      marginRight: 14,
    },

    avatarText: {
      color: '#FFFFFF',
      fontSize: 22,
      fontWeight: '700',
    },

    chatInfo: {
      flex: 1,
      justifyContent: 'center',
    },

    chatTop: {
      flexDirection: 'row',
      justifyContent:
        'space-between',
      marginBottom: 5,
    },

    name: {
      color: '#FFFFFF',
      fontSize: 17,
      fontWeight: '600',
      flex: 1,
    },

    unreadName: {
      fontWeight: '800',
    },

    timeArea: {
      marginLeft: 8,
    },

    time: {
      color: '#8696A0',
      fontSize: 12,
    },

    unreadTime: {
      color: '#25D366',
      fontWeight: '700',
    },

    messageRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    message: {
      color: '#8696A0',
      fontSize: 14,
      flex: 1,
    },

    unreadMessage: {
      color: '#D9E1E5',
      fontWeight: '600',
    },

    unreadBadge: {
      minWidth: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor:
        '#25D366',
      alignItems: 'center',
      justifyContent:
        'center',
      paddingHorizontal: 6,
      marginLeft: 8,
    },

    unreadBadgeText: {
      color: '#0B141A',
      fontSize: 11,
      fontWeight: '800',
    },

    emptyContainer: {
      alignItems: 'center',
      paddingTop: 80,
      paddingHorizontal: 30,
    },

    emptyTitle: {
      color: '#FFFFFF',
      fontSize: 20,
      fontWeight: '600',
    },

    emptyText: {
      color: '#8696A0',
      fontSize: 14,
      marginTop: 8,
      textAlign: 'center',
    },
  });