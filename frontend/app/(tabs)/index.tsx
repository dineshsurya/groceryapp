import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Alert,
  Image,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { itemsAPI, categoriesAPI } from '../../services/api';
import { format } from 'date-fns';

interface Item {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  expiry_date?: string;
  photo?: string;
  min_quantity_alert: number;
}

interface Category {
  name: string;
  icon: string;
}

export default function InventoryScreen() {
  const [items, setItems] = useState<Item[]>([]);
  const [filteredItems, setFilteredItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [editingQuantity, setEditingQuantity] = useState<string>('');

  const loadItems = useCallback(async () => {
    try {
      const response = await itemsAPI.getAll();
      setItems(response.data);
      setFilteredItems(response.data);
    } catch (error) {
      console.error('Error loading items:', error);
      Alert.alert('Error', 'Failed to load items');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadCategories = useCallback(async () => {
    try {
      const response = await categoriesAPI.getAll();
      setCategories([{ name: 'All', icon: 'apps' }, ...response.data]);
    } catch (error) {
      console.error('Error loading categories:', error);
    }
  }, []);

  useEffect(() => {
    loadItems();
    loadCategories();
  }, []);

  useEffect(() => {
    let filtered = items;

    // Filter by category
    if (selectedCategory !== 'All') {
      filtered = filtered.filter((item) => item.category === selectedCategory);
    }

    // Filter by search query
    if (searchQuery) {
      filtered = filtered.filter((item) =>
        item.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    setFilteredItems(filtered);
  }, [items, selectedCategory, searchQuery]);

  const onRefresh = () => {
    setRefreshing(true);
    loadItems();
  };

  const handleDeleteItem = async (itemId: string) => {
    Alert.alert('Delete Item', 'Are you sure you want to delete this item?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await itemsAPI.delete(itemId);
            setShowDetailModal(false);
            loadItems();
          } catch (error) {
            Alert.alert('Error', 'Failed to delete item');
          }
        },
      },
    ]);
  };

  const handleUpdateQuantity = async () => {
    if (!selectedItem || !editingQuantity) return;

    const newQuantity = parseFloat(editingQuantity);
    if (isNaN(newQuantity) || newQuantity < 0) {
      Alert.alert('Error', 'Please enter a valid quantity');
      return;
    }

    try {
      await itemsAPI.update(selectedItem.id, { quantity: newQuantity });
      setShowDetailModal(false);
      setEditingQuantity('');
      loadItems();
    } catch (error) {
      Alert.alert('Error', 'Failed to update quantity');
    }
  };

  const getStatusColor = (item: Item) => {
    if (item.quantity <= item.min_quantity_alert) {
      return '#ef4444';
    }
    if (item.expiry_date) {
      const daysUntilExpiry = Math.ceil(
        (new Date(item.expiry_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
      );
      if (daysUntilExpiry <= 7) {
        return '#f59e0b';
      }
    }
    return '#10b981';
  };

  const renderItem = ({ item }: { item: Item }) => (
    <TouchableOpacity
      style={styles.itemCard}
      onPress={() => {
        setSelectedItem(item);
        setEditingQuantity(item.quantity.toString());
        setShowDetailModal(true);
      }}
    >
      <View style={styles.itemHeader}>
        {item.photo ? (
          <Image source={{ uri: item.photo }} style={styles.itemImage} />
        ) : (
          <View style={[styles.itemImagePlaceholder, { backgroundColor: getStatusColor(item) + '20' }]}>
            <Ionicons name="image-outline" size={32} color={getStatusColor(item)} />
          </View>
        )}
        <View style={styles.itemInfo}>
          <Text style={styles.itemName}>{item.name}</Text>
          <Text style={styles.itemCategory}>{item.category}</Text>
          <View style={styles.quantityRow}>
            <View style={[styles.statusDot, { backgroundColor: getStatusColor(item) }]} />
            <Text style={styles.itemQuantity}>
              {item.quantity} {item.unit}
            </Text>
          </View>
        </View>
      </View>
      {item.expiry_date && (
        <View style={styles.expiryBadge}>
          <Ionicons name="calendar-outline" size={12} color="#6b7280" />
          <Text style={styles.expiryText}>
            Expires: {format(new Date(item.expiry_date), 'MMM dd, yyyy')}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#9ca3af" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search items..."
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <View style={styles.categoriesContainer}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={categories}
          keyExtractor={(item) => item.name}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[
                styles.categoryChip,
                selectedCategory === item.name && styles.categoryChipActive,
              ]}
              onPress={() => setSelectedCategory(item.name)}
            >
              <Ionicons
                name={item.icon as any}
                size={20}
                color={selectedCategory === item.name ? '#fff' : '#10b981'}
              />
              <Text
                style={[
                  styles.categoryChipText,
                  selectedCategory === item.name && styles.categoryChipTextActive,
                ]}
              >
                {item.name}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#10b981" />
        </View>
      ) : filteredItems.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="basket-outline" size={64} color="#d1d5db" />
          <Text style={styles.emptyText}>No items found</Text>
          <Text style={styles.emptySubtext}>
            {searchQuery || selectedCategory !== 'All'
              ? 'Try a different search or category'
              : 'Start adding items to your inventory'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        />
      )}

      <Modal visible={showDetailModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setShowDetailModal(false)}
            >
              <Ionicons name="close" size={24} color="#6b7280" />
            </TouchableOpacity>

            {selectedItem && (
              <>
                {selectedItem.photo && (
                  <Image source={{ uri: selectedItem.photo }} style={styles.modalImage} />
                )}
                <Text style={styles.modalTitle}>{selectedItem.name}</Text>
                <Text style={styles.modalCategory}>{selectedItem.category}</Text>

                <View style={styles.modalSection}>
                  <Text style={styles.modalLabel}>Update Quantity</Text>
                  <View style={styles.quantityInputContainer}>
                    <TextInput
                      style={styles.quantityInput}
                      value={editingQuantity}
                      onChangeText={setEditingQuantity}
                      keyboardType="decimal-pad"
                    />
                    <Text style={styles.unitText}>{selectedItem.unit}</Text>
                  </View>
                  <TouchableOpacity style={styles.updateButton} onPress={handleUpdateQuantity}>
                    <Text style={styles.updateButtonText}>Update</Text>
                  </TouchableOpacity>
                </View>

                {selectedItem.expiry_date && (
                  <View style={styles.modalSection}>
                    <Text style={styles.modalLabel}>Expiry Date</Text>
                    <Text style={styles.modalValue}>
                      {format(new Date(selectedItem.expiry_date), 'MMMM dd, yyyy')}
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={() => handleDeleteItem(selectedItem.id)}
                >
                  <Ionicons name="trash-outline" size={20} color="#fff" />
                  <Text style={styles.deleteButtonText}>Delete Item</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    margin: 16,
    borderRadius: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: 48,
    fontSize: 16,
  },
  categoriesContainer: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#10b981',
  },
  categoryChipActive: {
    backgroundColor: '#10b981',
  },
  categoryChipText: {
    marginLeft: 4,
    fontSize: 14,
    fontWeight: '600',
    color: '#10b981',
  },
  categoryChipTextActive: {
    color: '#fff',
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
  emptyText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 8,
    textAlign: 'center',
  },
  listContent: {
    padding: 16,
  },
  itemCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  itemHeader: {
    flexDirection: 'row',
  },
  itemImage: {
    width: 64,
    height: 64,
    borderRadius: 8,
  },
  itemImagePlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemInfo: {
    flex: 1,
    marginLeft: 12,
  },
  itemName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  itemCategory: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
  },
  quantityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  itemQuantity: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  expiryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  expiryText: {
    fontSize: 12,
    color: '#6b7280',
    marginLeft: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '80%',
  },
  modalCloseButton: {
    alignSelf: 'flex-end',
  },
  modalImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
  },
  modalCategory: {
    fontSize: 16,
    color: '#6b7280',
    marginTop: 4,
  },
  modalSection: {
    marginTop: 24,
  },
  modalLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 8,
  },
  modalValue: {
    fontSize: 16,
    color: '#111827',
  },
  quantityInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  quantityInput: {
    flex: 1,
    height: 48,
    fontSize: 18,
    fontWeight: '600',
  },
  unitText: {
    fontSize: 16,
    color: '#6b7280',
  },
  updateButton: {
    backgroundColor: '#10b981',
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },
  updateButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteButton: {
    flexDirection: 'row',
    backgroundColor: '#ef4444',
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  deleteButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});
