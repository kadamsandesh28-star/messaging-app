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

export default function RegisterScreen() {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const register = async () => {
    const cleanName = name.trim();
    const cleanUsername = username.trim();

    if (!cleanName || !cleanUsername || !password) {
      Alert.alert(
        'Missing information',
        'Please fill in all fields.'
      );
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(`${SERVER_URL}/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: cleanName,
          username: cleanUsername,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        Alert.alert(
          'Registration failed',
          data.error || 'Unable to create account.'
        );
        return;
      }

      console.log('✅ Account created:', data.user);

      Alert.alert(
        'Account created',
        `Welcome, ${data.user.name}!`,
        [
          {
            text: 'Continue',
            onPress: () => router.replace('/login'),
          },
        ]
      );
    } catch (error) {
      console.error('❌ Registration error:', error);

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
        <Pressable
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>

        <Text style={styles.logo}>💬</Text>

        <Text style={styles.title}>Create account</Text>

        <Text style={styles.subtitle}>
          Join the messaging app
        </Text>

        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Your name"
          placeholderTextColor="#8696A0"
          style={styles.input}
        />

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
          onPress={register}
          disabled={loading}
          style={styles.registerButton}
        >
          <Text style={styles.registerButtonText}>
            {loading ? 'Creating account...' : 'Create account'}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/login')}
          style={styles.loginButton}
        >
          <Text style={styles.loginText}>
            Already have an account? Log in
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

  backButton: {
    position: 'absolute',
    top: 20,
    left: 20,
  },

  backText: {
    color: '#25D366',
    fontSize: 16,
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

  registerButton: {
    backgroundColor: '#25D366',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 8,
  },

  registerButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },

  loginButton: {
    alignItems: 'center',
    marginTop: 22,
  },

  loginText: {
    color: '#25D366',
    fontSize: 15,
    fontWeight: '600',
  },
});