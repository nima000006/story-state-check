import React from 'react'
export function OrdersTable({ state = 'default' }) {
  if (state === 'loading') return <p role="status">Loading orders…</p>
  if (state === 'empty') return <p>No orders to show.</p>
  if (state === 'error') return <p role="alert">Could not load orders.</p>
  return <table><caption>Orders</caption><thead><tr><th scope="col">Order</th><th scope="col">Status</th></tr></thead><tbody><tr><td>Sample order</td><td>Complete</td></tr></tbody></table>
}
