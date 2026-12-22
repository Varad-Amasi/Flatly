# Household data

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : owns
  PROFILES ||--o{ SPACES : creates
  PROFILES ||--o{ MEMBERSHIPS : joins
  SPACES ||--|{ MEMBERSHIPS : contains
  SPACES ||--o{ INVITATIONS : issues
  SPACES ||--o{ EXPENSES : contains
  MEMBERSHIPS ||--o{ EXPENSES : pays
  EXPENSES ||--|{ EXPENSE_SHARES : divides
  MEMBERSHIPS ||--o{ EXPENSE_SHARES : owes
  MEMBERSHIPS ||--o{ SETTLEMENTS : sends
  MEMBERSHIPS ||--o{ SETTLEMENTS : receives
  MEMBERSHIPS ||--o{ CHORES : assigned
  MEMBERSHIPS o|--o{ GROCERY_ITEMS : plans
  MEMBERSHIPS o|--o{ GROCERY_ITEMS : buys
```

Membership references include the space ID. Each financial operation is atomic. Distinct user pairs have separate balances. Grocery purchases never post financial entries. Each invitation is independent until redeemed, expired or revoked. Only its digest is stored in PostgreSQL.
