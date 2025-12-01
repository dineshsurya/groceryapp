import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SectionList,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { itemsAPI } from '../../services/api';
import { format } from 'date-fns';

interface Item {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  expiry_date?: string;
  min_quantity_alert: number;
}

export default function AlertsScreen() {
  const [expiringItems, setExpiringItems] = useState<Item[]>([]);
  const [lowStockItems, setLowStockItems] = useState<Item[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadAlerts = useCallback(async () => {
    try {
      const [expiringResponse, lowStockResponse] = await Promise.all([
        itemsAPI.getExpiring(),
        itemsAPI.getLowStock(),
      ]);
      setExpiringItems(expiringResponse.data);
      setLowStockItems(lowStockResponse.data);
    } catch (error) {
      console.error('Error loading alerts:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadAlerts();
  };

  const getDaysUntilExpiry = (expiryDate: string) => {
    const days = Math.ceil(
      (new Date(expiryDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
    );
    return days;
  };

  const renderExpiringItem = ({ item }: { item: Item }) => {
    const daysLeft = item.expiry_date ? getDaysUntilExpiry(item.expiry_date) : 0;
    const isUrgent = daysLeft <= 3;

    return (
      <View style={[styles.alertCard, isUrgent && styles.urgentCard]}>
        <View style={[styles.alertIconContainer, isUrgent ? styles.urgentIcon : styles.warningIcon]}>
          <Ionicons
            name="calendar-outline"
            size={24}
            color="#fff"
          />
        </View>
        <View style={styles.alertContent}>
          <Text style={styles.alertTitle}>{item.name}</Text>
          <Text style={styles.alertSubtitle}>{item.category}</Text>
          <Text style={styles.alertDate}>
            Expires: {item.expiry_date && format(new Date(item.expiry_date), 'MMM dd, yyyy')}
          </Text>
          <Text style={[styles.alertBadge, isUrgent ? styles.urgentBadge : styles.warningBadge]}>
            {daysLeft === 0 ? 'Expires today!' : daysLeft === 1 ? 'Expires tomorrow' : `${daysLeft} days left`}
          </Text>
        </View>
      </View>
    );
  };

  const renderLowStockItem = ({ item }: { item: Item }) => (
    <View style={styles.alertCard}>
      <View style={[styles.alertIconContainer, styles.lowStockIcon]}>
        <Ionicons name="warning-outline" size={24} color="#fff" />
      </View>
      <View style={styles.alertContent}>
        <Text style={styles.alertTitle}>{item.name}</Text>
        <Text style={styles.alertSubtitle}>{item.category}</Text>
        <Text style={styles.alertQuantity}>
          Only {item.quantity} {item.unit} left
        </Text>
        <Text style={[styles.alertBadge, styles.lowStockBadge]}>Low Stock</Text>
      </View>
    </View>
  );

  const sections = [];
  if (expiringItems.length > 0) {
    sections.push({
      title: `Expiring Soon (${expiringItems.length})`,
      data: expiringItems,
      renderItem: renderExpiringItem,
    });
  }
  if (lowStockItems.length > 0) {
    sections.push({
      title: `Low Stock (${lowStockItems.length})`,
      data: lowStockItems,
      renderItem: renderLowStockItem,
    });
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#10b981" />
      </View>
    );
  }

  if (sections.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIconContainer}>
          <Ionicons name="checkmark-circle" size={64} color="#10b981" />
        </View>
        <Text style={styles.emptyTitle}>All Clear!</Text>
        <Text style={styles.emptyText}>No items expiring soon or running low</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        renderItem={({ item, section }) => section.renderItem({ item })}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
          </View>
        )}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#d1fae5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
  },
  listContent: {
    padding: 16,
  },
  sectionHeader: {
    backgroundColor: '#f9fafb',
    paddingVertical: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
  },
  alertCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  urgentCard: {
    borderColor: '#ef4444',
    borderWidth: 2,
  },
  alertIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  urgentIcon: {
    backgroundColor: '#ef4444',
  },
  warningIcon: {
    backgroundColor: '#f59e0b',
  },
  lowStockIcon: {
    backgroundColor: '#3b82f6',
  },
  alertContent: {
    flex: 1,
  },
  alertTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  alertSubtitle: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 2,
  },
  alertDate: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 8,
  },
  alertQuantity: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 8,
  },
  alertBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 8,
    fontSize: 12,
    fontWeight: '600',
  },
  urgentBadge: {
    backgroundColor: '#fee2e2',
    color: '#dc2626',
  },
  warningBadge: {
    backgroundColor: '#fef3c7',
    color: '#d97706',
  },
  lowStockBadge: {
    backgroundColor: '#dbeafe',
    color: '#2563eb',
  },
});
