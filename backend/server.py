from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
from datetime import datetime, timedelta
from passlib.context import CryptContext
import jwt
from bson import ObjectId
from emergentintegrations.llm.chat import LlmChat, UserMessage
import asyncio

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# JWT settings
SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 30

# Emergent LLM Key
EMERGENT_LLM_KEY = os.getenv("EMERGENT_LLM_KEY", "sk-emergent-767BbDeBa8aEdC1B15")

# Security
security = HTTPBearer()

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Helper function to convert ObjectId to string
def serialize_doc(doc):
    if doc and "_id" in doc:
        doc["id"] = str(doc["_id"])
        del doc["_id"]
    return doc

# ============= MODELS =============

class UserRegister(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    household_id: Optional[str] = None

class HouseholdCreate(BaseModel):
    name: str

class HouseholdJoin(BaseModel):
    household_id: str

class HouseholdResponse(BaseModel):
    id: str
    name: str
    created_by: str
    members: List[str]
    created_at: str

class ItemCreate(BaseModel):
    name: str
    category: str
    quantity: float
    unit: str
    expiry_date: Optional[str] = None
    photo: Optional[str] = None
    barcode: Optional[str] = None
    min_quantity_alert: float = 1.0

class ItemUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    quantity: Optional[float] = None
    unit: Optional[str] = None
    expiry_date: Optional[str] = None
    photo: Optional[str] = None
    min_quantity_alert: Optional[float] = None

class ItemResponse(BaseModel):
    id: str
    household_id: str
    name: str
    category: str
    quantity: float
    unit: str
    expiry_date: Optional[str] = None
    photo: Optional[str] = None
    barcode: Optional[str] = None
    added_by: str
    added_date: str
    last_updated: str
    min_quantity_alert: float

class CategoryResponse(BaseModel):
    name: str
    icon: str

class ShoppingSuggestionRequest(BaseModel):
    additional_context: Optional[str] = None

# ============= AUTH HELPERS =============

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def verify_token(token: str):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token has expired")
    except jwt.JWTError:
        raise HTTPException(status_code=401, detail="Could not validate token")

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    payload = verify_token(token)
    user_id = payload.get("user_id")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    
    return serialize_doc(user)

# ============= AUTH ENDPOINTS =============

@api_router.post("/auth/register", response_model=Token)
async def register(user_data: UserRegister):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Hash password
    hashed_password = pwd_context.hash(user_data.password)
    
    # Create user
    user_doc = {
        "email": user_data.email,
        "password": hashed_password,
        "name": user_data.name,
        "household_id": None,
        "created_at": datetime.utcnow().isoformat()
    }
    
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    
    # Create access token
    access_token = create_access_token({"user_id": user_id})
    
    return {"access_token": access_token, "token_type": "bearer"}

@api_router.post("/auth/login", response_model=Token)
async def login(credentials: UserLogin):
    # Find user
    user = await db.users.find_one({"email": credentials.email})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    # Verify password
    if not pwd_context.verify(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    # Create access token
    access_token = create_access_token({"user_id": str(user["_id"])})
    
    return {"access_token": access_token, "token_type": "bearer"}

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(
        id=current_user["id"],
        email=current_user["email"],
        name=current_user["name"],
        household_id=current_user.get("household_id")
    )

# ============= HOUSEHOLD ENDPOINTS =============

@api_router.post("/households/create", response_model=HouseholdResponse)
async def create_household(household_data: HouseholdCreate, current_user: dict = Depends(get_current_user)):
    # Create household
    household_doc = {
        "name": household_data.name,
        "created_by": current_user["id"],
        "members": [current_user["id"]],
        "created_at": datetime.utcnow().isoformat()
    }
    
    result = await db.households.insert_one(household_doc)
    household_id = str(result.inserted_id)
    
    # Update user with household_id
    await db.users.update_one(
        {"_id": ObjectId(current_user["id"])},
        {"$set": {"household_id": household_id}}
    )
    
    return HouseholdResponse(
        id=household_id,
        name=household_doc["name"],
        created_by=household_doc["created_by"],
        members=household_doc["members"],
        created_at=household_doc["created_at"]
    )

@api_router.post("/households/join")
async def join_household(join_data: HouseholdJoin, current_user: dict = Depends(get_current_user)):
    # Check if household exists
    household = await db.households.find_one({"_id": ObjectId(join_data.household_id)})
    if not household:
        raise HTTPException(status_code=404, detail="Household not found")
    
    # Add user to household members
    await db.households.update_one(
        {"_id": ObjectId(join_data.household_id)},
        {"$addToSet": {"members": current_user["id"]}}
    )
    
    # Update user with household_id
    await db.users.update_one(
        {"_id": ObjectId(current_user["id"])},
        {"$set": {"household_id": join_data.household_id}}
    )
    
    return {"message": "Successfully joined household"}

@api_router.get("/households/my", response_model=HouseholdResponse)
async def get_my_household(current_user: dict = Depends(get_current_user)):
    if not current_user.get("household_id"):
        raise HTTPException(status_code=404, detail="Not part of any household")
    
    household = await db.households.find_one({"_id": ObjectId(current_user["household_id"])})
    if not household:
        raise HTTPException(status_code=404, detail="Household not found")
    
    household = serialize_doc(household)
    return HouseholdResponse(
        id=household["id"],
        name=household["name"],
        created_by=household["created_by"],
        members=household["members"],
        created_at=household["created_at"]
    )

# ============= CATEGORIES ENDPOINT =============

@api_router.get("/categories", response_model=List[CategoryResponse])
async def get_categories():
    categories = [
        {"name": "Dairy", "icon": "milk-outline"},
        {"name": "Vegetables", "icon": "leaf-outline"},
        {"name": "Fruits", "icon": "nutrition-outline"},
        {"name": "Meat", "icon": "restaurant-outline"},
        {"name": "Pantry", "icon": "cube-outline"},
        {"name": "Frozen", "icon": "snow-outline"},
        {"name": "Beverages", "icon": "cafe-outline"},
        {"name": "Snacks", "icon": "fast-food-outline"},
        {"name": "Bakery", "icon": "pizza-outline"},
        {"name": "Other", "icon": "ellipsis-horizontal-outline"}
    ]
    return categories

# ============= ITEMS ENDPOINTS =============

@api_router.post("/items/add", response_model=ItemResponse)
async def add_item(item_data: ItemCreate, current_user: dict = Depends(get_current_user)):
    if not current_user.get("household_id"):
        raise HTTPException(status_code=400, detail="Must be part of a household to add items")
    
    item_doc = {
        "household_id": current_user["household_id"],
        "name": item_data.name,
        "category": item_data.category,
        "quantity": item_data.quantity,
        "unit": item_data.unit,
        "expiry_date": item_data.expiry_date,
        "photo": item_data.photo,
        "barcode": item_data.barcode,
        "added_by": current_user["id"],
        "added_date": datetime.utcnow().isoformat(),
        "last_updated": datetime.utcnow().isoformat(),
        "min_quantity_alert": item_data.min_quantity_alert
    }
    
    result = await db.items.insert_one(item_doc)
    item_doc["id"] = str(result.inserted_id)
    del item_doc["_id"]
    
    return ItemResponse(**item_doc)

@api_router.get("/items/household", response_model=List[ItemResponse])
async def get_household_items(current_user: dict = Depends(get_current_user)):
    if not current_user.get("household_id"):
        raise HTTPException(status_code=400, detail="Must be part of a household")
    
    items = await db.items.find({"household_id": current_user["household_id"]}).to_list(1000)
    return [ItemResponse(**serialize_doc(item)) for item in items]

@api_router.put("/items/{item_id}", response_model=ItemResponse)
async def update_item(item_id: str, item_data: ItemUpdate, current_user: dict = Depends(get_current_user)):
    # Check if item exists and belongs to user's household
    item = await db.items.find_one({"_id": ObjectId(item_id)})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    if item["household_id"] != current_user.get("household_id"):
        raise HTTPException(status_code=403, detail="Not authorized to update this item")
    
    # Update only provided fields
    update_data = {k: v for k, v in item_data.dict(exclude_unset=True).items() if v is not None}
    update_data["last_updated"] = datetime.utcnow().isoformat()
    
    await db.items.update_one(
        {"_id": ObjectId(item_id)},
        {"$set": update_data}
    )
    
    updated_item = await db.items.find_one({"_id": ObjectId(item_id)})
    return ItemResponse(**serialize_doc(updated_item))

@api_router.delete("/items/{item_id}")
async def delete_item(item_id: str, current_user: dict = Depends(get_current_user)):
    # Check if item exists and belongs to user's household
    item = await db.items.find_one({"_id": ObjectId(item_id)})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    if item["household_id"] != current_user.get("household_id"):
        raise HTTPException(status_code=403, detail="Not authorized to delete this item")
    
    await db.items.delete_one({"_id": ObjectId(item_id)})
    return {"message": "Item deleted successfully"}

@api_router.get("/items/expiring", response_model=List[ItemResponse])
async def get_expiring_items(current_user: dict = Depends(get_current_user)):
    if not current_user.get("household_id"):
        raise HTTPException(status_code=400, detail="Must be part of a household")
    
    # Get items expiring in next 7 days
    today = datetime.utcnow().date()
    seven_days_later = today + timedelta(days=7)
    
    items = await db.items.find({"household_id": current_user["household_id"]}).to_list(1000)
    expiring_items = []
    
    for item in items:
        if item.get("expiry_date"):
            try:
                expiry_date = datetime.fromisoformat(item["expiry_date"]).date()
                if today <= expiry_date <= seven_days_later:
                    expiring_items.append(ItemResponse(**serialize_doc(item)))
            except:
                pass
    
    return expiring_items

@api_router.get("/items/low-stock", response_model=List[ItemResponse])
async def get_low_stock_items(current_user: dict = Depends(get_current_user)):
    if not current_user.get("household_id"):
        raise HTTPException(status_code=400, detail="Must be part of a household")
    
    items = await db.items.find({"household_id": current_user["household_id"]}).to_list(1000)
    low_stock_items = []
    
    for item in items:
        if item["quantity"] <= item.get("min_quantity_alert", 1.0):
            low_stock_items.append(ItemResponse(**serialize_doc(item)))
    
    return low_stock_items

# ============= AI SHOPPING SUGGESTIONS =============

@api_router.post("/ai/shopping-suggestions")
async def get_shopping_suggestions(request: ShoppingSuggestionRequest, current_user: dict = Depends(get_current_user)):
    if not current_user.get("household_id"):
        raise HTTPException(status_code=400, detail="Must be part of a household")
    
    # Get all items
    items = await db.items.find({"household_id": current_user["household_id"]}).to_list(1000)
    
    # Get low stock items
    low_stock = [item for item in items if item["quantity"] <= item.get("min_quantity_alert", 1.0)]
    
    # Get expiring items
    today = datetime.utcnow().date()
    seven_days_later = today + timedelta(days=7)
    expiring = []
    for item in items:
        if item.get("expiry_date"):
            try:
                expiry_date = datetime.fromisoformat(item["expiry_date"]).date()
                if today <= expiry_date <= seven_days_later:
                    expiring.append(item)
            except:
                pass
    
    # Build context for AI
    context = f"""I need help generating a smart grocery shopping list for my household.

Current Inventory Overview:
- Total items: {len(items)}
- Low stock items: {len(low_stock)}
- Items expiring soon: {len(expiring)}

Low Stock Items (need to restock):
"""
    
    for item in low_stock:
        context += f"- {item['name']} ({item['category']}): Only {item['quantity']} {item['unit']} left\n"
    
    context += "\nItems Expiring Soon (may need replacement):\n"
    for item in expiring:
        context += f"- {item['name']} ({item['category']}): Expires on {item.get('expiry_date', 'N/A')}\n"
    
    if request.additional_context:
        context += f"\nAdditional preferences: {request.additional_context}\n"
    
    context += """\nPlease provide:
1. A prioritized shopping list with items to buy
2. Suggested quantities based on typical household needs
3. Any complementary items that go well with what I'm buying
4. Tips for storage or meal planning

Format as a clear, actionable shopping list."""
    
    try:
        # Use Emergent LLM for suggestions
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"shopping_{current_user['id']}_{datetime.utcnow().timestamp()}",
            system_message="You are a helpful grocery shopping assistant. Provide practical, actionable shopping advice."
        ).with_model("openai", "gpt-4o-mini")
        
        user_message = UserMessage(text=context)
        response = await chat.send_message(user_message)
        
        return {
            "suggestions": response,
            "low_stock_count": len(low_stock),
            "expiring_count": len(expiring)
        }
    except Exception as e:
        logging.error(f"AI suggestion error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to generate suggestions: {str(e)}")

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
