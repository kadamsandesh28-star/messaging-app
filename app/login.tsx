import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

const SERVER_URL = 'https://messaging-server-147q.onrender.com';

export default function LoginScreen() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const login = async () => {
    const cleanUsername = username.trim();

    if (!cleanUsername || !password) {
      Alert.alert(
        'Missing information',
        'Enter your username and password.'
      );
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(`${SERVER_URL}/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username: cleanUsername,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        Alert.alert(
          'Login failed',
          data.error || 'Unable to log in.'
        );
        return;
      }

      console.log('✅ Logged in:', data.user);

      // Save the logged-in user on the phone.
      await AsyncStorage.setItem(
        'currentUser',
        JSON.stringify(data.user)
      );

      console.log('💾 User saved locally');

      // Go to Messages.
      router.replace('/home');
    } catch (error) {
      console.error('❌ Login error:', error);

      Alert.alert(
        'Connection error',
        'Could not connect to the messaging server.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.logo}>💬</Text>

        <Text style={styles.title}>Welcome back</Text>

        <Text style={styles.subtitle}>
          Log in to continue messaging
        </Text>

        <TextInput
          value={username}
          onChangeText={setUsername}
          placeholder="Username"
          placeholderTextColor="#8696A0"
          autoCapitalize="none"
          style={styles.input}
        />

        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Password"
          placeholderTextColor="#8696A0"
          secureTextEntry
          style={styles.input}
        />

        <Pressable
          onPress={login}
          disabled={loading}
          style={styles.loginButton}
        >
          <Text style={styles.loginText}>
            {loading ? 'Logging in...' : 'Log in'}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/register')}
          style={styles.registerButton}
        >
          <Text style={styles.registerText}>
            Create a new account
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B141A',
  },

  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },

  logo: {
    fontSize: 58,
    textAlign: 'center',
    marginBottom: 20,
  },

  title: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '700',
    textAlign: 'center',
  },

  subtitle: {
    color: '#8696A0',
    fontSize: 15,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 30,
  },

  input: {
    backgroundColor: '#202C33',
    color: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    marginBottom: 12,
  },

  loginButton: {
    backgroundColor: '#25D366',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 8,
  },

  loginText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },

  registerButton: {
    alignItems: 'center',
    marginTop: 22,
  },

  registerText: {
    color: '#25D366',
    fontSize: 15,
    fontWeight: '600',
  },
});