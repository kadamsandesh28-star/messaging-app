import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

const SERVER_URL =
  'https://messaging-server-147q.onrender.com';

type User = {
  id: string;
  name: string;
  username: string;
  createdAt: string;
};

type CurrentUser = {
  id: string;
  name: string;
  username: string;
};

export default function NewChatScreen() {
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] =
    useState<CurrentUser | null>(null);
  const [openingChatId, setOpeningChatId] =
    useState<string | null>(null);

  // =====================================================
  // LOAD CURRENT USER + USERS
  // =====================================================

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      console.log('👥 Loading registered users...');

      const savedUser =
        await AsyncStorage.getItem('currentUser');

      if (!savedUser) {
        console.log('❌ No logged-in user found');
        router.replace('/login');
        return;
      }

      const user: CurrentUser =
        JSON.parse(savedUser);

      setCurrentUser(user);

      console.log('👤 Current user:', user);

      // -------------------------------------------------
      // GET ALL USERS
      // -------------------------------------------------

      const response = await fetch(
        `${SERVER_URL}/users`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || 'Failed to load users'
        );
      }

      const loadedUsers: User[] =
        data.users || [];

      console.log(
        '👥 Registered users:',
        loadedUsers
      );

      setUsers(loadedUsers);
    } catch (error) {
      console.error(
        '❌ Failed to load users:',
        error
      );
    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // FILTER USERS
  // =====================================================

  const filteredUsers = useMemo(() => {
    const searchText =
      search.trim().toLowerCase();

    return users
      .filter(
        (user) =>
          user.id !== currentUser?.id
      )
      .filter((user) => {
        if (!searchText) {
          return true;
        }

        return (
          user.name
            .toLowerCase()
            .includes(searchText) ||
          user.username
            .toLowerCase()
            .includes(searchText)
        );
      });
  }, [
    users,
    search,
    currentUser,
  ]);

  // =====================================================
  // OPEN PERSONAL CHAT
  // =====================================================

  const openChat = async (
    user: User
  ) => {
    try {
      console.log(
        '💬 Opening personal chat with:',
        user
      );

      if (!currentUser) {
        console.log(
          '❌ No current user'
        );

        router.replace('/login');
        return;
      }

      setOpeningChatId(user.id);

      // -------------------------------------------------
      // CREATE / FIND PRIVATE CONVERSATION
      // -------------------------------------------------

      console.log(
        '💬 Creating/finding private conversation...'
      );

      const response =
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
                String(
                  currentUser.id
                ),

              user2Id:
                String(user.id),
            }),
          }
        );

      const data =
        await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
            'Failed to create conversation'
        );
      }

      console.log(
        '✅ Private conversation:',
        data.conversationId
      );

      // -------------------------------------------------
      // OPEN CHAT
      // -------------------------------------------------

      router.push({
        pathname: '/chat',
        params: {
          name: user.name,
        },
      });
    } catch (error) {
      console.error(
        '❌ Failed to open chat:',
        error
      );
    } finally {
      setOpeningChatId(null);
    }
  };

  // =====================================================
  // UI
  // =====================================================

  return (
    <SafeAreaView
      style={styles.container}
    >
      {/* =================================================
          HEADER
      ================================================= */}

      <View style={styles.header}>
        <Pressable
          onPress={() =>
            router.back()
          }
          style={styles.backButton}
        >
          <Text
            style={styles.backText}
          >
            ‹
          </Text>
        </Pressable>

        <View
          style={styles.headerInfo}
        >
          <Text
            style={styles.title}
          >
            New Chat
          </Text>

          <Text
            style={styles.subtitle}
          >
            Start a personal conversation
          </Text>
        </View>
      </View>

      {/* =================================================
          SEARCH
      ================================================= */}

      <View
        style={styles.searchContainer}
      >
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search people..."
          placeholderTextColor="#8696A0"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.searchInput}
        />
      </View>

      {/* =================================================
          PEOPLE TITLE
      ================================================= */}

      {!loading &&
        filteredUsers.length > 0 && (
          <Text
            style={styles.sectionTitle}
          >
            People
          </Text>
        )}

      {/* =================================================
          LOADING
      ================================================= */}

      {loading ? (
        <View
          style={styles.loading}
        >
          <ActivityIndicator
            size="large"
            color="#25D366"
          />

          <Text
            style={styles.loadingText}
          >
            Loading people...
          </Text>
        </View>
      ) : (
        /* =================================================
           USER LIST
        ================================================= */

        <FlatList
          data={filteredUsers}

          keyExtractor={(item) =>
            item.id
          }

          keyboardShouldPersistTaps="handled"

          ListEmptyComponent={
            <View
              style={styles.empty}
            >
              <Text
                style={
                  styles.emptyTitle
                }
              >
                {search.trim()
                  ? 'No people found'
                  : 'No other users yet'}
              </Text>

              <Text
                style={styles.emptyText}
              >
                {search.trim()
                  ? 'Try a different name or username.'
                  : 'When someone registers, they will appear here.'}
              </Text>
            </View>
          }

          renderItem={({ item }) => {
            const isOpening =
              openingChatId ===
              item.id;

            return (
              <Pressable
                style={[
                  styles.userRow,
                  isOpening &&
                    styles.userRowDisabled,
                ]}
                disabled={isOpening}
                onPress={() =>
                  openChat(item)
                }
              >
                {/* AVATAR */}

                <View
                  style={styles.avatar}
                >
                  <Text
                    style={
                      styles.avatarText
                    }
                  >
                    {item.name
                      .charAt(0)
                      .toUpperCase()}
                  </Text>
                </View>

                {/* USER INFO */}

                <View
                  style={styles.userInfo}
                >
                  <Text
                    style={styles.name}
                  >
                    {item.name}
                  </Text>

                  <Text
                    style={
                      styles.username
                    }
                  >
                    @{item.username}
                  </Text>
                </View>

                {/* OPENING INDICATOR */}

                {isOpening ? (
                  <ActivityIndicator
                    size="small"
                    color="#25D366"
                  />
                ) : (
                  <Text
                    style={
                      styles.chevron
                    }
                  >
                    ›
                  </Text>
                )}
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

// =====================================================
// STYLES
// =====================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B141A',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 18,
    paddingBottom: 16,
    backgroundColor: '#202C33',
  },

  backButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },

  backText: {
    color: '#FFFFFF',
    fontSize: 40,
    fontWeight: '300',
  },

  headerInfo: {
    flex: 1,
  },

  title: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },

  subtitle: {
    color: '#8696A0',
    fontSize: 12,
    marginTop: 2,
  },

  searchContainer: {
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: '#202C33',
  },

  searchInput: {
    backgroundColor: '#2A3942',
    color: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 11,
    fontSize: 15,
  },

  sectionTitle: {
    color: '#8696A0',
    fontSize: 13,
    fontWeight: '600',
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 6,
    textTransform: 'uppercase',
  },

  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#202C33',
  },

  userRowDisabled: {
    opacity: 0.6,
  },

  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#128C7E',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },

  avatarText: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '700',
  },

  userInfo: {
    flex: 1,
  },

  name: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
  },

  username: {
    color: '#8696A0',
    fontSize: 14,
    marginTop: 3,
  },

  chevron: {
    color: '#8696A0',
    fontSize: 28,
    fontWeight: '300',
  },

  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  loadingText: {
    color: '#8696A0',
    marginTop: 12,
  },

  empty: {
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 30,
  },

  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
  },

  emptyText: {
    color: '#8696A0',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 20,
  },
});