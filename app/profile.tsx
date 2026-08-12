import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

const SERVER_URL =
  'https://messaging-server-147q.onrender.com';

type User = {
  id: string;
  name: string;
  username: string;
  profilePicture?: string | null;
};

export default function ProfileScreen() {
  const [user, setUser] =
    useState<User | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const savedUser =
        await AsyncStorage.getItem(
          'currentUser'
        );

      if (!savedUser) {
        router.replace('/login');
        return;
      }

      const currentUser: User =
        JSON.parse(savedUser);

      setUser(currentUser);

      console.log(
        '👤 Profile user:',
        currentUser
      );

      // Get latest profile from server.
      const response =
        await fetch(
          `${SERVER_URL}/users/${currentUser.id}`
        );

      if (response.ok) {
        const data =
          await response.json();

        if (data.user) {
          setUser(data.user);

          await AsyncStorage.setItem(
            'currentUser',
            JSON.stringify(data.user)
          );
        }
      }
    } catch (error) {
      console.error(
        '❌ Failed to load profile:',
        error
      );
    } finally {
      setLoading(false);
    }
  };

  const chooseProfilePicture =
    async () => {
      try {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();

        if (
          !permission.granted
        ) {
          Alert.alert(
            'Permission needed',
            'Please allow photo access so you can choose a profile picture.'
          );

          return;
        }

        const result =
          await ImagePicker.launchImageLibraryAsync(
            {
              mediaTypes: [
                'images',
              ],

              allowsEditing: true,

              aspect: [1, 1],

              quality: 0.6,
            }
          );

        if (
          result.canceled ||
          !result.assets?.length
        ) {
          return;
        }

        const image =
          result.assets[0];

        console.log(
          '📸 Selected image:',
          image.uri
        );

        await saveProfilePicture(
          image.uri
        );
      } catch (error) {
        console.error(
          '❌ Image picker error:',
          error
        );

        Alert.alert(
          'Error',
          'Could not choose the picture.'
        );
      }
    };

  const saveProfilePicture =
    async (uri: string) => {
      if (!user) {
        return;
      }

      try {
        setSaving(true);

        console.log(
          '📤 Saving profile picture...'
        );

        // Read the local image and turn it
        // into a data URI.
        const response =
          await fetch(uri);

        const blob =
          await response.blob();

        const reader =
          new FileReader();

        const dataUri =
          await new Promise<string>(
            (
              resolve,
              reject
            ) => {
              reader.onloadend =
                () => {
                  if (
                    typeof reader.result ===
                    'string'
                  ) {
                    resolve(
                      reader.result
                    );
                  } else {
                    reject(
                      new Error(
                        'Could not read image'
                      )
                    );
                  }
                };

              reader.onerror =
                () => {
                  reject(
                    new Error(
                      'Could not read image'
                    )
                  );
                };

              reader.readAsDataURL(
                blob
              );
            }
          );

        const saveResponse =
          await fetch(
            `${SERVER_URL}/users/${user.id}/profile-picture`,
            {
              method: 'PUT',

              headers: {
                'Content-Type':
                  'application/json',
              },

              body: JSON.stringify({
                profilePicture:
                  dataUri,
              }),
            }
          );

        const data =
          await saveResponse.json();

        if (
          !saveResponse.ok
        ) {
          throw new Error(
            data.error ||
              'Failed to save picture'
          );
        }

        const updatedUser =
          data.user;

        setUser(
          updatedUser
        );

        await AsyncStorage.setItem(
          'currentUser',
          JSON.stringify(
            updatedUser
          )
        );

        console.log(
          '✅ Profile picture saved'
        );

        Alert.alert(
          'Success',
          'Profile picture updated!'
        );
      } catch (error) {
        console.error(
          '❌ Failed to save profile picture:',
          error
        );

        Alert.alert(
          'Error',
          'Could not save your profile picture.'
        );
      } finally {
        setSaving(false);
      }
    };

  if (loading) {
    return (
      <SafeAreaView
        style={styles.loadingContainer}
      >
        <ActivityIndicator
          size="large"
          color="#25D366"
        />

        <Text
          style={styles.loadingText}
        >
          Loading profile...
        </Text>
      </SafeAreaView>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <SafeAreaView
      style={styles.container}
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
            style={styles.backText}
          >
            ‹
          </Text>
        </Pressable>

        <Text
          style={styles.headerTitle}
        >
          Profile
        </Text>
      </View>

      {/* PROFILE */}

      <View
        style={styles.content}
      >
        <Pressable
          onPress={
            chooseProfilePicture
          }
          disabled={saving}
          style={
            styles.pictureButton
          }
        >
          {user.profilePicture ? (
            <Image
              source={{
                uri: user.profilePicture,
              }}
              style={
                styles.profileImage
              }
            />
          ) : (
            <View
              style={
                styles.profilePlaceholder
              }
            >
              <Text
                style={
                  styles.profileLetter
                }
              >
                {user.name
                  .charAt(0)
                  .toUpperCase()}
              </Text>
            </View>
          )}

          <View
            style={
              styles.cameraBadge
            }
          >
            <Text
              style={
                styles.cameraText
              }
            >
              📷
            </Text>
          </View>
        </Pressable>

        {saving && (
          <View
            style={
              styles.savingRow
            }
          >
            <ActivityIndicator
              size="small"
              color="#25D366"
            />

            <Text
              style={
                styles.savingText
              }
            >
              Saving picture...
            </Text>
          </View>
        )}

        <Text
          style={styles.name}
        >
          {user.name}
        </Text>

        <Text
          style={styles.username}
        >
          @{user.username}
        </Text>

        <Text
          style={styles.helpText}
        >
          Tap your picture to change it
        </Text>
      </View>
    </SafeAreaView>
  );
}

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
    },

    header: {
      height: 70,
      backgroundColor:
        '#202C33',
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
    },

    backButton: {
      width: 42,
      height: 50,
      alignItems: 'center',
      justifyContent:
        'center',
    },

    backText: {
      color: '#FFFFFF',
      fontSize: 40,
      fontWeight: '300',
    },

    headerTitle: {
      color: '#FFFFFF',
      fontSize: 20,
      fontWeight: '700',
      marginLeft: 8,
    },

    content: {
      alignItems: 'center',
      paddingTop: 45,
    },

    pictureButton: {
      width: 150,
      height: 150,
      borderRadius: 75,
      position: 'relative',
    },

    profileImage: {
      width: 150,
      height: 150,
      borderRadius: 75,
    },

    profilePlaceholder: {
      width: 150,
      height: 150,
      borderRadius: 75,
      backgroundColor:
        '#128C7E',
      alignItems: 'center',
      justifyContent:
        'center',
    },

    profileLetter: {
      color: '#FFFFFF',
      fontSize: 64,
      fontWeight: '700',
    },

    cameraBadge: {
      position: 'absolute',
      right: 4,
      bottom: 4,
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor:
        '#25D366',
      alignItems: 'center',
      justifyContent:
        'center',
      borderWidth: 3,
      borderColor:
        '#0B141A',
    },

    cameraText: {
      fontSize: 20,
    },

    name: {
      color: '#FFFFFF',
      fontSize: 25,
      fontWeight: '700',
      marginTop: 25,
    },

    username: {
      color: '#8696A0',
      fontSize: 16,
      marginTop: 5,
    },

    helpText: {
      color: '#8696A0',
      fontSize: 13,
      marginTop: 25,
    },

    savingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 15,
    },

    savingText: {
      color: '#8696A0',
      marginLeft: 8,
    },
  });