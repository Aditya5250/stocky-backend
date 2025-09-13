# 📖 Backend Assignment – Stocky

Stocky is a system that rewards users with real stock shares as incentives for onboarding, referrals, or other milestones.  
This project implements a **backend service** in Node.js with PostgreSQL for persistence.

---

## ⚙️ Setup

### 1. DATABASE

```sql
CREATE USER stocky_user WITH PASSWORD 'AdityaRaj';
CREATE DATABASE stocky_backend OWNER stocky_user;
GRANT ALL PRIVILEGES ON DATABASE stocky_backend TO stocky_user;

```
### 2. ENVIRONMENT VARIABLE

PGHOST=localhost
PGPORT=5432
PGUSER=stocky_user
PGPASSWORD=AdityaRaj
PGDATABASE=stocky_backend


### 3. RUN COMMAND

npm install
npm run init-db       # apply schema
npm run seed-prices   # insert mock stock prices
npm run dev           # start backend on http://localhost:3000


### 4. API DOCUMENTATION
```json
{
  "userId": 1,
  "stockSymbol": "RELIANCE",
  "quantity": "2.5",
  "idempotencyKey": "req-123"
}

```response
{
  "message": "Reward processed",
  "data": {
    "success": true,
    "rewardId": 10,
    "transactionId": 15
  }
}
