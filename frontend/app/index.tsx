import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useAuthStore } from '../store/authStore';
import { authAPI } from '../services/api';

export default function Index() {
  const router = useRouter();
  const { token, setUser, user } = useAuthStore();

  useEffect(() => {
    const checkAuth = async () => {
      if (!token) {
        router.replace('/auth/login');
        return;
      }

      try {
        const response = await authAPI.getMe();
        setUser(response.data);
        
        // Check if user has household
        if (!response.data.household_id) {
          router.replace('/auth/household');
        } else {
          router.replace('/(tabs)');
        }
      } catch (error) {
        console.error('Auth check failed:', error);
        router.replace('/auth/login');
      }
    };

    checkAuth();
  }, [token]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#10b981" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
  },
});
