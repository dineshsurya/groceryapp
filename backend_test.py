#!/usr/bin/env python3
"""
Backend API Testing for Grocery Manager App
Tests all endpoints according to the review request
"""

import requests
import json
import os
from datetime import datetime, timedelta
import sys

# Get backend URL from frontend .env file
def get_backend_url():
    try:
        with open('/app/frontend/.env', 'r') as f:
            for line in f:
                if line.startswith('EXPO_PUBLIC_BACKEND_URL='):
                    return line.split('=', 1)[1].strip()
    except Exception as e:
        print(f"Error reading frontend .env: {e}")
        return None

BASE_URL = get_backend_url()
if not BASE_URL:
    print("ERROR: Could not get backend URL from frontend/.env")
    sys.exit(1)

API_BASE = f"{BASE_URL}/api"

print(f"Testing backend at: {API_BASE}")

# Global variables for test data
access_token = None
user_data = None
household_data = None
item_id = None

def make_request(method, endpoint, data=None, headers=None, auth_required=True):
    """Helper function to make API requests"""
    url = f"{API_BASE}{endpoint}"
    
    if headers is None:
        headers = {"Content-Type": "application/json"}
    
    if auth_required and access_token:
        headers["Authorization"] = f"Bearer {access_token}"
    
    try:
        if method.upper() == "GET":
            response = requests.get(url, headers=headers, timeout=30)
        elif method.upper() == "POST":
            response = requests.post(url, json=data, headers=headers, timeout=30)
        elif method.upper() == "PUT":
            response = requests.put(url, json=data, headers=headers, timeout=30)
        elif method.upper() == "DELETE":
            response = requests.delete(url, headers=headers, timeout=30)
        else:
            raise ValueError(f"Unsupported method: {method}")
        
        return response
    except requests.exceptions.RequestException as e:
        print(f"Request failed: {e}")
        return None

def test_auth_register():
    """Test user registration"""
    global access_token, user_data
    
    print("\n=== Testing Authentication - Register ===")
    
    test_user = {
        "email": "sarah.johnson@example.com",
        "password": "SecurePass123!",
        "name": "Sarah Johnson"
    }
    
    response = make_request("POST", "/auth/register", test_user, auth_required=False)
    
    if response is None:
        print("❌ FAILED: Could not connect to registration endpoint")
        return False
    
    if response.status_code == 200:
        data = response.json()
        if "access_token" in data and "token_type" in data:
            access_token = data["access_token"]
            print(f"✅ PASSED: User registered successfully")
            print(f"   Token type: {data['token_type']}")
            print(f"   Token received: {access_token[:20]}...")
            return True
        else:
            print(f"❌ FAILED: Missing token in response: {data}")
            return False
    else:
        print(f"❌ FAILED: Registration failed with status {response.status_code}")
        try:
            print(f"   Error: {response.json()}")
        except:
            print(f"   Raw response: {response.text}")
        return False

def test_auth_login():
    """Test user login"""
    global access_token
    
    print("\n=== Testing Authentication - Login ===")
    
    login_data = {
        "email": "sarah.johnson@example.com",
        "password": "SecurePass123!"
    }
    
    response = make_request("POST", "/auth/login", login_data, auth_required=False)
    
    if response is None:
        print("❌ FAILED: Could not connect to login endpoint")
        return False
    
    if response.status_code == 200:
        data = response.json()
        if "access_token" in data and "token_type" in data:
            access_token = data["access_token"]
            print(f"✅ PASSED: User logged in successfully")
            print(f"   Token type: {data['token_type']}")
            return True
        else:
            print(f"❌ FAILED: Missing token in response: {data}")
            return False
    else:
        print(f"❌ FAILED: Login failed with status {response.status_code}")
        try:
            print(f"   Error: {response.json()}")
        except:
            print(f"   Raw response: {response.text}")
        return False

def test_auth_me():
    """Test get current user info"""
    global user_data
    
    print("\n=== Testing Authentication - Get Me ===")
    
    response = make_request("GET", "/auth/me")
    
    if response is None:
        print("❌ FAILED: Could not connect to /auth/me endpoint")
        return False
    
    if response.status_code == 200:
        user_data = response.json()
        print(f"✅ PASSED: User info retrieved successfully")
        print(f"   User ID: {user_data.get('id')}")
        print(f"   Email: {user_data.get('email')}")
        print(f"   Name: {user_data.get('name')}")
        print(f"   Household ID: {user_data.get('household_id')}")
        return True
    else:
        print(f"❌ FAILED: Get user info failed with status {response.status_code}")
        try:
            print(f"   Error: {response.json()}")
        except:
            print(f"   Raw response: {response.text}")
        return False

def test_household_create():
    """Test household creation"""
    global household_data
    
    print("\n=== Testing Household Management - Create ===")
    
    household_create_data = {
        "name": "Johnson Family Home"
    }
    
    response = make_request("POST", "/households/create", household_create_data)
    
    if response is None:
        print("❌ FAILED: Could not connect to household creation endpoint")
        return False
    
    if response.status_code == 200:
        household_data = response.json()
        print(f"✅ PASSED: Household created successfully")
        print(f"   Household ID: {household_data.get('id')}")
        print(f"   Name: {household_data.get('name')}")
        print(f"   Created by: {household_data.get('created_by')}")
        print(f"   Members: {household_data.get('members')}")
        return True
    else:
        print(f"❌ FAILED: Household creation failed with status {response.status_code}")
        try:
            print(f"   Error: {response.json()}")
        except:
            print(f"   Raw response: {response.text}")
        return False

def test_household_get():
    """Test get current user's household"""
    
    print("\n=== Testing Household Management - Get My Household ===")
    
    response = make_request("GET", "/households/my")
    
    if response is None:
        print("❌ FAILED: Could not connect to get household endpoint")
        return False
    
    if response.status_code == 200:
        data = response.json()
        print(f"✅ PASSED: Household info retrieved successfully")
        print(f"   Household ID: {data.get('id')}")
        print(f"   Name: {data.get('name')}")
        print(f"   Members count: {len(data.get('members', []))}")
        return True
    else:
        print(f"❌ FAILED: Get household failed with status {response.status_code}")
        try:
            print(f"   Error: {response.json()}")
        except:
            print(f"   Raw response: {response.text}")
        return False

def test_categories():
    """Test get all categories"""
    
    print("\n=== Testing Categories ===")
    
    response = make_request("GET", "/categories", auth_required=False)
    
    if response is None:
        print("❌ FAILED: Could not connect to categories endpoint")
        return False
    
    if response.status_code == 200:
        categories = response.json()
        print(f"✅ PASSED: Categories retrieved successfully")
        print(f"   Total categories: {len(categories)}")
        for cat in categories[:3]:  # Show first 3
            print(f"   - {cat.get('name')}: {cat.get('icon')}")
        if len(categories) > 3:
            print(f"   ... and {len(categories) - 3} more")
        return True
    else:
        print(f"❌ FAILED: Get categories failed with status {response.status_code}")
        try:
            print(f"   Error: {response.json()}")
        except:
            print(f"   Raw response: {response.text}")
        return False

def test_items_add():
    """Test adding a new item"""
    global item_id
    
    print("\n=== Testing Items Management - Add Item ===")
    
    # Calculate expiry date (10 days from now)
    expiry_date = (datetime.now() + timedelta(days=10)).strftime("%Y-%m-%d")
    
    item_data = {
        "name": "Organic Whole Milk",
        "category": "Dairy",
        "quantity": 2.0,
        "unit": "liters",
        "expiry_date": expiry_date,
        "min_quantity_alert": 0.5
    }
    
    response = make_request("POST", "/items/add", item_data)
    
    if response is None:
        print("❌ FAILED: Could not connect to add item endpoint")
        return False
    
    if response.status_code == 200:
        item = response.json()
        item_id = item.get('id')
        print(f"✅ PASSED: Item added successfully")
        print(f"   Item ID: {item_id}")
        print(f"   Name: {item.get('name')}")
        print(f"   Category: {item.get('category')}")
        print(f"   Quantity: {item.get('quantity')} {item.get('unit')}")
        print(f"   Expiry: {item.get('expiry_date')}")
        return True
    else:
        print(f"❌ FAILED: Add item failed with status {response.status_code}")
        try:
            print(f"   Error: {response.json()}")
        except:
            print(f"   Raw response: {response.text}")
        return False

def test_items_get_household():
    """Test getting all household items"""
    
    print("\n=== Testing Items Management - Get Household Items ===")
    
    response = make_request("GET", "/items/household")
    
    if response is None:
        print("❌ FAILED: Could not connect to get household items endpoint")
        return False
    
    if response.status_code == 200:
        items = response.json()
        print(f"✅ PASSED: Household items retrieved successfully")
        print(f"   Total items: {len(items)}")
        for item in items:
            print(f"   - {item.get('name')} ({item.get('category')}): {item.get('quantity')} {item.get('unit')}")
        return True
    else:
        print(f"❌ FAILED: Get household items failed with status {response.status_code}")
        try:
            print(f"   Error: {response.json()}")
        except:
            print(f"   Raw response: {response.text}")
        return False

def test_items_update():
    """Test updating item quantity"""
    
    print("\n=== Testing Items Management - Update Item ===")
    
    if not item_id:
        print("❌ FAILED: No item ID available for update test")
        return False
    
    update_data = {
        "quantity": 1.0
    }
    
    response = make_request("PUT", f"/items/{item_id}", update_data)
    
    if response is None:
        print("❌ FAILED: Could not connect to update item endpoint")
        return False
    
    if response.status_code == 200:
        item = response.json()
        print(f"✅ PASSED: Item updated successfully")
        print(f"   Item ID: {item.get('id')}")
        print(f"   New quantity: {item.get('quantity')} {item.get('unit')}")
        print(f"   Last updated: {item.get('last_updated')}")
        return True
    else:
        print(f"❌ FAILED: Update item failed with status {response.status_code}")
        try:
            print(f"   Error: {response.json()}")
        except:
            print(f"   Raw response: {response.text}")
        return False

def test_items_expiring():
    """Test getting items expiring soon"""
    
    print("\n=== Testing Items Management - Get Expiring Items ===")
    
    response = make_request("GET", "/items/expiring")
    
    if response is None:
        print("❌ FAILED: Could not connect to expiring items endpoint")
        return False
    
    if response.status_code == 200:
        items = response.json()
        print(f"✅ PASSED: Expiring items retrieved successfully")
        print(f"   Items expiring soon: {len(items)}")
        for item in items:
            print(f"   - {item.get('name')}: expires {item.get('expiry_date')}")
        return True
    else:
        print(f"❌ FAILED: Get expiring items failed with status {response.status_code}")
        try:
            print(f"   Error: {response.json()}")
        except:
            print(f"   Raw response: {response.text}")
        return False

def test_items_low_stock():
    """Test getting low stock items"""
    
    print("\n=== Testing Items Management - Get Low Stock Items ===")
    
    response = make_request("GET", "/items/low-stock")
    
    if response is None:
        print("❌ FAILED: Could not connect to low stock items endpoint")
        return False
    
    if response.status_code == 200:
        items = response.json()
        print(f"✅ PASSED: Low stock items retrieved successfully")
        print(f"   Low stock items: {len(items)}")
        for item in items:
            print(f"   - {item.get('name')}: {item.get('quantity')} {item.get('unit')} (alert at {item.get('min_quantity_alert')})")
        return True
    else:
        print(f"❌ FAILED: Get low stock items failed with status {response.status_code}")
        try:
            print(f"   Error: {response.json()}")
        except:
            print(f"   Raw response: {response.text}")
        return False

def test_ai_shopping_suggestions():
    """Test AI shopping suggestions"""
    
    print("\n=== Testing AI Shopping Suggestions ===")
    
    suggestion_data = {
        "additional_context": "I prefer organic products and am planning meals for a family of 4"
    }
    
    response = make_request("POST", "/ai/shopping-suggestions", suggestion_data)
    
    if response is None:
        print("❌ FAILED: Could not connect to AI suggestions endpoint")
        return False
    
    if response.status_code == 200:
        data = response.json()
        print(f"✅ PASSED: AI shopping suggestions generated successfully")
        print(f"   Low stock count: {data.get('low_stock_count')}")
        print(f"   Expiring count: {data.get('expiring_count')}")
        suggestions = data.get('suggestions', '')
        if suggestions:
            print(f"   Suggestions preview: {suggestions[:200]}...")
        return True
    else:
        print(f"❌ FAILED: AI suggestions failed with status {response.status_code}")
        try:
            error_data = response.json()
            print(f"   Error: {error_data}")
        except:
            print(f"   Raw response: {response.text}")
        return False

def test_items_delete():
    """Test deleting an item"""
    
    print("\n=== Testing Items Management - Delete Item ===")
    
    if not item_id:
        print("❌ FAILED: No item ID available for delete test")
        return False
    
    response = make_request("DELETE", f"/items/{item_id}")
    
    if response is None:
        print("❌ FAILED: Could not connect to delete item endpoint")
        return False
    
    if response.status_code == 200:
        data = response.json()
        print(f"✅ PASSED: Item deleted successfully")
        print(f"   Message: {data.get('message')}")
        return True
    else:
        print(f"❌ FAILED: Delete item failed with status {response.status_code}")
        try:
            print(f"   Error: {response.json()}")
        except:
            print(f"   Raw response: {response.text}")
        return False

def run_all_tests():
    """Run all backend tests in sequence"""
    
    print("🚀 Starting Grocery Manager Backend API Tests")
    print("=" * 60)
    
    test_results = []
    
    # Authentication Flow
    test_results.append(("Auth Register", test_auth_register()))
    test_results.append(("Auth Login", test_auth_login()))
    test_results.append(("Auth Get Me", test_auth_me()))
    
    # Household Management
    test_results.append(("Household Create", test_household_create()))
    test_results.append(("Household Get", test_household_get()))
    
    # Categories
    test_results.append(("Categories", test_categories()))
    
    # Items Management
    test_results.append(("Items Add", test_items_add()))
    test_results.append(("Items Get Household", test_items_get_household()))
    test_results.append(("Items Update", test_items_update()))
    test_results.append(("Items Expiring", test_items_expiring()))
    test_results.append(("Items Low Stock", test_items_low_stock()))
    
    # AI Features
    test_results.append(("AI Shopping Suggestions", test_ai_shopping_suggestions()))
    
    # Cleanup
    test_results.append(("Items Delete", test_items_delete()))
    
    # Summary
    print("\n" + "=" * 60)
    print("🏁 TEST SUMMARY")
    print("=" * 60)
    
    passed = 0
    failed = 0
    
    for test_name, result in test_results:
        status = "✅ PASSED" if result else "❌ FAILED"
        print(f"{status}: {test_name}")
        if result:
            passed += 1
        else:
            failed += 1
    
    print(f"\nTotal Tests: {len(test_results)}")
    print(f"Passed: {passed}")
    print(f"Failed: {failed}")
    print(f"Success Rate: {(passed/len(test_results)*100):.1f}%")
    
    if failed > 0:
        print(f"\n⚠️  {failed} test(s) failed. Check the detailed output above for error information.")
        return False
    else:
        print(f"\n🎉 All tests passed successfully!")
        return True

if __name__ == "__main__":
    success = run_all_tests()
    sys.exit(0 if success else 1)