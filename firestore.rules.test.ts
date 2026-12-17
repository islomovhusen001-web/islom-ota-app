/**
 * Adversarial Security Rules Specification Tests ("Dirty Dozen")
 * Verifies invariants for ISLOM OTA POS Firestore rules.
 */

export interface SecurityTestCase {
  id: string;
  title: string;
  collectionPath: string;
  operation: 'create' | 'update' | 'delete' | 'get' | 'list';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01',
    title: 'Unverified Admin Email Spoof',
    collectionPath: '/dishes/dish_spoof',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { cafeId: 'islom_ota', name: 'Osh', price: 45000 }
  },
  {
    id: 'DD-02',
    title: 'Waiter Price Tampering',
    collectionPath: '/dishes/dish_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { price: 100 }
  },
  {
    id: 'DD-03',
    title: 'Shadow Ghost Field Injection',
    collectionPath: '/dishes/dish_ghost',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'dish_ghost', cafeId: 'islom_ota', name: 'Manti', price: 35000, isVerified: true }
  },
  {
    id: 'DD-04',
    title: 'Path ID Poisoning',
    collectionPath: '/dishes/' + 'x'.repeat(200),
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { cafeId: 'islom_ota', name: 'Lagman' }
  },
  {
    id: 'DD-05',
    title: 'Client Timestamp Forgery',
    collectionPath: '/orders/order_fake_time',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { cafeId: 'islom_ota', createdAt: '2020-01-01T00:00:00Z' }
  },
  {
    id: 'DD-06',
    title: 'Self-Assigned Admin Privilege Escalation',
    collectionPath: '/admins/attacker_uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'attacker_uid', email: 'attacker@example.com', cafeId: 'islom_ota' }
  },
  {
    id: 'DD-07',
    title: 'Waiter Password Hash Overwrite',
    collectionPath: '/waiters/waiter_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { passwordSet: true, passwordHash: 'hijacked', passwordSalt: 'hijacked' }
  },
  {
    id: 'DD-08',
    title: 'Blocked Waiter Order Placement',
    collectionPath: '/orders/order_blocked',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { waiterId: 'blocked_waiter', status: 'Yangi' }
  },
  {
    id: 'DD-09',
    title: 'Order Auto-Paid Bypass',
    collectionPath: '/orders/order_autopay',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { status: "To'landi", paymentMethod: 'Click', paymentStatus: "To'landi" }
  },
  {
    id: 'DD-10',
    title: 'Terminal State Order Mutation',
    collectionPath: '/orders/order_paid',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'Yangi' }
  },
  {
    id: 'DD-11',
    title: 'Unbounded Items Array Bomb',
    collectionPath: '/orders/order_bomb',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { items: new Array(100).fill({ dishId: 'd1', quantity: 1 }) }
  },
  {
    id: 'DD-12',
    title: 'Unauthorized Expense List Scrape',
    collectionPath: '/expenses',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: {}
  }
];
