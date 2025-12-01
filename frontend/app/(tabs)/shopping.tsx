import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { aiAPI } from '../../services/api';

export default function ShoppingListScreen() {
  const [suggestions, setSuggestions] = useState<string>('');
  const [additionalContext, setAdditionalContext] = useState('');
  const [loading, setLoading] = useState(false);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [expiringCount, setExpiringCount] = useState(0);

  const generateSuggestions = async () => {
    setLoading(true);
    try {
      const response = await aiAPI.getShoppingSuggestions(additionalContext || undefined);
      setSuggestions(response.data.suggestions);
      setLowStockCount(response.data.low_stock_count);
      setExpiringCount(response.data.expiring_count);
    } catch (error: any) {
      console.error('Error generating suggestions:', error);
      Alert.alert('Error', error.response?.data?.detail || 'Failed to generate suggestions');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Ionicons name="cart" size={48} color="#10b981" />
          <Text style={styles.headerTitle}>AI Shopping Assistant</Text>
          <Text style={styles.headerSubtitle}>
            Get personalized shopping suggestions based on your inventory
          </Text>
        </View>

        {!suggestions ? (
          <View style={styles.inputSection}>
            <Text style={styles.label}>Additional Preferences (Optional)</Text>
            <TextInput
              style={styles.textArea}
              placeholder="e.g., I prefer organic products, need items for dinner party..."
              value={additionalContext}
              onChangeText={setAdditionalContext}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />

            <TouchableOpacity
              style={[styles.generateButton, loading && styles.buttonDisabled]}
              onPress={generateSuggestions}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="sparkles" size={24} color="#fff" />
                  <Text style={styles.generateButtonText}>Generate Shopping List</Text>
                </>
              )}
            </TouchableOpacity>

            <View style={styles.infoCards}>
              <View style={styles.infoCard}>
                <Ionicons name="information-circle" size={20} color="#10b981" />
                <Text style={styles.infoText}>
                  AI will analyze your low stock items and expiring products to create a smart shopping
                  list
                </Text>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.resultsSection}>
            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Ionicons name="warning-outline" size={24} color="#3b82f6" />
                <Text style={styles.statNumber}>{lowStockCount}</Text>
                <Text style={styles.statLabel}>Low Stock</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="calendar-outline" size={24} color="#f59e0b" />
                <Text style={styles.statNumber}>{expiringCount}</Text>
                <Text style={styles.statLabel}>Expiring Soon</Text>
              </View>
            </View>

            <View style={styles.suggestionsCard}>
              <View style={styles.suggestionsHeader}>
                <Ionicons name="list" size={24} color="#10b981" />
                <Text style={styles.suggestionsTitle}>Your Shopping List</Text>
              </View>
              <Text style={styles.suggestionsText}>{suggestions}</Text>
            </View>

            <TouchableOpacity
              style={styles.regenerateButton}
              onPress={() => {
                setSuggestions('');
                setAdditionalContext('');
              }}
            >
              <Ionicons name="refresh" size={20} color="#10b981" />
              <Text style={styles.regenerateButtonText}>Generate New List</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  scrollContent: {
    padding: 16,
  },
  header: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#fff',
    borderRadius: 16,
    marginBottom: 24,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
    marginTop: 16,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 8,
    textAlign: 'center',
  },
  inputSection: {
    width: '100%',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  textArea: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    minHeight: 120,
  },
  generateButton: {
    flexDirection: 'row',
    backgroundColor: '#10b981',
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  generateButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 8,
  },
  infoCards: {
    marginTop: 24,
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: '#d1fae5',
    padding: 16,
    borderRadius: 12,
  },
  infoText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 14,
    color: '#065f46',
    lineHeight: 20,
  },
  resultsSection: {
    width: '100%',
  },
  statsRow: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  statNumber: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#111827',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  suggestionsCard: {
    backgroundColor: '#fff',
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  suggestionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  suggestionsTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
    marginLeft: 8,
  },
  suggestionsText: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 24,
  },
  regenerateButton: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
    borderWidth: 2,
    borderColor: '#10b981',
  },
  regenerateButtonText: {
    color: '#10b981',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});
