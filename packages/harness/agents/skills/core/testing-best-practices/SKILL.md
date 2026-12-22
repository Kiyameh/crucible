---
name: testing-best-practices
description: Write durable, high-signal tests at public seams. Use when writing, diagnosing, or reviewing tests, mocking dependencies, or choosing what a test should assert.
metadata:
  version: "1.0.0"
  updated: "2026-12-20"
  dependencies: ""
  category: core
---

# Testing Best Practices

Universal principles for writing durable, high-signal tests. Consult this skill while implementing (`test-driven-development`) and while diagnosing or reviewing tests.

## When to use this skill

Use this skill **continuously** when:

- **You write or change tests**
- **You choose a seam** to assert behavior
- **You introduce a mock, stub, or test double**
- **You review a test suite**

## 1. What a Good Test Is

A good test reads like a specification (`"user can checkout with valid cart"`), verifies observable behavior through public interfaces, and survives complete internal refactors without breaking.

- Tests **WHAT** the system does, never **HOW** it is wired internally.
- Exercises real collaborators inside the domain boundary rather than mocking internal parts.
- Asserts one logical behavior per test case.

## 2. Seams

A **seam** is the public boundary where you send an input and observe an outcome without reaching inside the module:

- **Good seams:** Public domain functions/use cases, HTTP/API handlers, CLI entry points, rendered UI components interacted with via user-visible roles/text.
- **Not seams:** Private helpers, internal state hooks, unexported classes, or internal database queries.

## 3. Isolation & Determinism

- Never share mutable state across test cases.
- Tests must pass in any execution order and in isolation.
- Reset clocks, network stubs, and environment overrides after every test.

## 4. When to Mock & Designing for Mockability

Mock **only at system boundaries** (non-deterministic or external I/O):

- External HTTP APIs (payment gateways, email providers, third-party SDKs)
- System clock / randomness
- File system or database (only when an in-memory/test DB is impractical)

**Never mock:** Your own domain classes, internal modules, repositories within the tested boundary, or pure helpers.

### Designing Mockable Boundaries

1. **Inject external dependencies** rather than instantiating them inside business logic:

```typescript
// GOOD: Boundary dependency is injected and trivial to substitute
function processPayment(order: Order, paymentClient: PaymentClient) {
  return paymentClient.charge(order.total);
}

// BAD: Hardcoded client forces module-level monkey-patching
function processPayment(order: Order) {
  const client = new StripeClient(process.env.STRIPE_KEY);
  return client.charge(order.total);
}
```

2. **Prefer SDK-style interfaces over generic fetchers** so each test stub returns one typed shape without conditional routing logic:

```typescript
// GOOD: Specific, type-safe boundary methods
const billingApi = {
  getInvoice: (id: string) => fetch(`/invoices/${id}`),
  createInvoice: (data: NewInvoice) =>
    fetch("/invoices", { method: "POST", body: JSON.stringify(data) }),
};

// BAD: Generic dispatcher forces conditional switch logic inside test mocks
const billingApi = {
  request: (endpoint: string, options?: RequestInit) =>
    fetch(endpoint, options),
};
```

## 5. Canonical Anti-Patterns & Examples

### Implementation-Coupled Tests (Fragile)

Breaks when refactoring internals even though external behavior is unchanged.

```typescript
// BAD: Asserts internal collaborator calls instead of observable outcome
test("checkout calls paymentService.process", async () => {
  const mockPayment = jest.spyOn(paymentService, "process");
  await checkout(cart, paymentMethod);
  expect(mockPayment).toHaveBeenCalledWith(cart.total);
});

// GOOD: Observes the public result of checkout
test("user can checkout with valid cart", async () => {
  const cart = createCart();
  cart.add(product);
  const result = await checkout(cart, paymentMethod);
  expect(result.status).toBe("confirmed");
});
```

### Bypassing the Interface (Side-Channel Verification)

Reaches behind the public API into storage internals to assert state.

```typescript
// BAD: Queries database directly instead of using the public read seam
test("createUser persists user", async () => {
  await createUser({ name: "Alice" });
  const row = await db.query("SELECT * FROM users WHERE name = ?", ["Alice"]);
  expect(row).toBeDefined();
});

// GOOD: Verifies through the public read interface
test("created user can be retrieved by id", async () => {
  const created = await createUser({ name: "Alice" });
  const retrieved = await getUser(created.id);
  expect(retrieved.name).toBe("Alice");
});
```

### Tautological Tests (False Confidence)

Recomputes expected values using the same logic as the production code, passing by construction.

```typescript
// BAD: Expected value mirrors the implementation formula
test("calculateTotal sums line items", () => {
  const items = [{ price: 10 }, { price: 5 }];
  const expected = items.reduce((sum, item) => sum + item.price, 0);
  expect(calculateTotal(items)).toBe(expected);
});

// GOOD: Expected value comes from an independent, known literal or spec example
test("calculateTotal sums line items", () => {
  expect(calculateTotal([{ price: 10 }, { price: 5 }])).toBe(15);
});
```
