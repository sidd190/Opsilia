#!/bin/bash

# Auth Security Testing Script
# Tests bcrypt, JWT, role assignment, and security features

API_URL="http://localhost:3001/api"
echo "Testing Opsilia Auth Security"
echo "================================"
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test 1: Signup Developer
echo "Test 1: Signup Developer with strong password"
SIGNUP_RESPONSE=$(curl -s -X POST "$API_URL/auth/signup" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "developer@test.com",
    "password": "DevPass123!",
    "name": "Test Developer",
    "role": "DEVELOPER"
  }')

if echo "$SIGNUP_RESPONSE" | grep -q "accessToken"; then
  echo -e "${GREEN}[PASS] Developer signup successful${NC}"
  DEV_TOKEN=$(echo "$SIGNUP_RESPONSE" | grep -o '"accessToken":"[^"]*' | cut -d'"' -f4)
  DEV_USER=$(echo "$SIGNUP_RESPONSE" | grep -o '"user":{[^}]*}' | sed 's/"user"://')
  echo "  User: $DEV_USER"
  echo "  Token (first 20 chars): ${DEV_TOKEN:0:20}..."
else
  echo -e "${RED}[FAIL] Developer signup failed${NC}"
  echo "  Response: $SIGNUP_RESPONSE"
fi
echo ""

# Test 2: Signup Recruiter
echo "Test 2: Signup Recruiter with strong password"
RECRUITER_RESPONSE=$(curl -s -X POST "$API_URL/auth/signup" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "recruiter@test.com",
    "password": "RecPass123!",
    "name": "Test Recruiter",
    "role": "EMPLOYER"
  }')

if echo "$RECRUITER_RESPONSE" | grep -q "accessToken"; then
  echo -e "${GREEN}[PASS] Recruiter signup successful${NC}"
  REC_TOKEN=$(echo "$RECRUITER_RESPONSE" | grep -o '"accessToken":"[^"]*' | cut -d'"' -f4)
  REC_USER=$(echo "$RECRUITER_RESPONSE" | grep -o '"user":{[^}]*}' | sed 's/"user"://')
  echo "  User: $REC_USER"
  echo "  Token (first 20 chars): ${REC_TOKEN:0:20}..."
else
  echo -e "${RED}[FAIL] Recruiter signup failed${NC}"
  echo "  Response: $RECRUITER_RESPONSE"
fi
echo ""

# Test 3: Weak Password Rejection
echo "Test 3: Weak password should be rejected"
WEAK_RESPONSE=$(curl -s -X POST "$API_URL/auth/signup" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "weak@test.com",
    "password": "weak",
    "name": "Weak User",
    "role": "DEVELOPER"
  }')

if echo "$WEAK_RESPONSE" | grep -q "error\|message\|statusCode"; then
  echo -e "${GREEN}[PASS] Weak password correctly rejected${NC}"
  echo "  Error: $(echo "$WEAK_RESPONSE" | grep -o '"message":\[[^]]*\]' | head -1)"
else
  echo -e "${RED}[FAIL] Weak password was accepted (SECURITY ISSUE!)${NC}"
fi
echo ""

# Test 4: Duplicate Email Prevention
echo "Test 4: Duplicate email should be rejected"
DUP_RESPONSE=$(curl -s -X POST "$API_URL/auth/signup" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "developer@test.com",
    "password": "AnotherPass123!",
    "name": "Duplicate User",
    "role": "DEVELOPER"
  }')

if echo "$DUP_RESPONSE" | grep -q "already exists\|conflict"; then
  echo -e "${GREEN}[PASS] Duplicate email correctly rejected${NC}"
else
  echo -e "${RED}[FAIL] Duplicate email was accepted (SECURITY ISSUE!)${NC}"
fi
echo ""

# Test 5: Login with correct password
echo "Test 5: Login with correct password"
LOGIN_RESPONSE=$(curl -s -X POST "$API_URL/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "developer@test.com",
    "password": "DevPass123!"
  }')

if echo "$LOGIN_RESPONSE" | grep -q "accessToken"; then
  echo -e "${GREEN}[PASS] Login successful with correct password${NC}"
  LOGIN_TOKEN=$(echo "$LOGIN_RESPONSE" | grep -o '"accessToken":"[^"]*' | cut -d'"' -f4)
else
  echo -e "${RED}[FAIL] Login failed${NC}"
fi
echo ""

# Test 6: Login with wrong password
echo "Test 6: Login with wrong password should fail"
WRONG_RESPONSE=$(curl -s -X POST "$API_URL/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "developer@test.com",
    "password": "WrongPassword123!"
  }')

if echo "$WRONG_RESPONSE" | grep -q "Invalid credentials\|Unauthorized"; then
  echo -e "${GREEN}[PASS] Wrong password correctly rejected${NC}"
else
  echo -e "${RED}[FAIL] Wrong password was accepted (CRITICAL SECURITY ISSUE!)${NC}"
fi
echo ""

# Test 7: Access protected endpoint with valid token
echo "Test 7: Access /auth/me with valid token"
if [ ! -z "$DEV_TOKEN" ]; then
  ME_RESPONSE=$(curl -s -X GET "$API_URL/auth/me" \
    -H "Authorization: Bearer $DEV_TOKEN")
  
  if echo "$ME_RESPONSE" | grep -q "id.*email"; then
    echo -e "${GREEN}[PASS] Protected endpoint accessible with valid token${NC}"
    echo "  User data: $ME_RESPONSE"
  else
    echo -e "${RED}[FAIL] Protected endpoint failed${NC}"
  fi
else
  echo -e "${YELLOW}[SKIP] No token available${NC}"
fi
echo ""

# Test 8: Access protected endpoint without token
echo "Test 8: Access /auth/me without token should fail"
NO_TOKEN_RESPONSE=$(curl -s -X GET "$API_URL/auth/me")

if echo "$NO_TOKEN_RESPONSE" | grep -q "Unauthorized\|401"; then
  echo -e "${GREEN}[PASS] Protected endpoint correctly blocked without token${NC}"
else
  echo -e "${RED}[FAIL] Protected endpoint accessible without token (CRITICAL SECURITY ISSUE!)${NC}"
fi
echo ""

# Test 9: JWT Token Structure
echo "Test 9: Verify JWT token structure"
if [ ! -z "$DEV_TOKEN" ]; then
  TOKEN_PARTS=$(echo "$DEV_TOKEN" | tr '.' '\n' | wc -l)
  if [ "$TOKEN_PARTS" -eq 3 ]; then
    echo -e "${GREEN}[PASS] JWT has correct structure (3 parts: header.payload.signature)${NC}"
    echo "  Token parts: $TOKEN_PARTS"
  else
    echo -e "${RED}[FAIL] Invalid JWT structure${NC}"
  fi
else
  echo -e "${YELLOW}[SKIP] No token available${NC}"
fi
echo ""

# Test 10: Check role assignment in database
echo "Test 10: Verify roles in database"
echo -e "${YELLOW}Run this SQL query to verify roles:${NC}"
echo "  SELECT email, role FROM \"User\" WHERE email IN ('developer@test.com', 'recruiter@test.com');"
echo ""

echo "================================"
echo "Security Testing Complete!"
echo ""
echo "Summary:"
echo "- Bcrypt: Password hashing with salt rounds 12"
echo "- JWT: Access tokens (15min) + Refresh tokens (7 days)"
echo "- Redis: Refresh token storage"
echo "- Validation: Zod + class-validator"
echo "- Role-based: DEVELOPER / EMPLOYER"
echo ""
echo "To verify password hashing in DB:"
echo "  SELECT email, password FROM \"User\" LIMIT 1;"
echo "  (Password should be a bcrypt hash starting with \$2b\$)"
